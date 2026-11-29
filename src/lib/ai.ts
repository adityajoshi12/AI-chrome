import { escapeHtml } from './dom';

export type ApiKey = 'LanguageModel' | 'Translator' | 'LanguageDetector' | 'Summarizer' | 'Writer' | 'Rewriter' | 'Proofreader';
export type Status = Availability | 'missing';

export interface ApiInfo {
  key: ApiKey;
  name: string;
  job: string;
  probe: () => Promise<Availability> | undefined;
}

const EN = ['en'];

export const APIS: ApiInfo[] = [
  { key: 'LanguageModel', name: 'Prompt API', job: 'Free-form prompts, chat, images and structured output',
    probe: () => window.LanguageModel?.availability({ expectedInputs: [{ type: 'text', languages: EN }], expectedOutputs: [{ type: 'text', languages: EN }] }) },
  { key: 'Summarizer', name: 'Summarizer', job: 'TL;DRs, key points, teasers and headlines',
    probe: () => window.Summarizer?.availability({ expectedInputLanguages: EN, outputLanguage: 'en' }) },
  { key: 'Translator', name: 'Translator', job: 'Translate between language pairs on the device',
    probe: () => window.Translator?.availability({ sourceLanguage: 'en', targetLanguage: 'es' }) },
  { key: 'LanguageDetector', name: 'Language Detector', job: 'Identify the language of any text',
    probe: () => window.LanguageDetector?.availability() },
  { key: 'Writer', name: 'Writer', job: 'Draft new text from a short brief',
    probe: () => window.Writer?.availability({ expectedInputLanguages: EN, outputLanguage: 'en' }) },
  { key: 'Rewriter', name: 'Rewriter', job: 'Change tone and length of existing text',
    probe: () => window.Rewriter?.availability({ expectedInputLanguages: EN, outputLanguage: 'en' }) },
  { key: 'Proofreader', name: 'Proofreader', job: 'Fix spelling and grammar with explanations',
    probe: () => window.Proofreader?.availability({ expectedInputLanguages: EN }) },
];

export const STATUS: Record<Status, { label: string; tone: string; hint: string }> = {
  available: { label: 'Ready', tone: 'ok', hint: 'The model is on this device. Calls run instantly.' },
  downloadable: { label: 'Download needed', tone: 'warn', hint: 'The first run downloads the model once. It needs a click to start.' },
  downloading: { label: 'Downloading', tone: 'info', hint: 'The browser is fetching the model in the background.' },
  unavailable: { label: 'Not supported', tone: 'bad', hint: 'This device or these options are not supported.' },
  missing: { label: 'API missing', tone: 'bad', hint: 'This browser does not expose the API. Use a desktop browser with built-in AI or enable the flag.' },
};

export async function probe(api: ApiInfo): Promise<Status> {
  try {
    return (await api.probe()) ?? 'missing';
  } catch {
    return 'unavailable';
  }
}

export function usable(status: Status | undefined): boolean {
  return status !== undefined && status !== 'unavailable' && status !== 'missing';
}

export function statusBadge(status: Status): string {
  const { label, tone, hint } = STATUS[status];
  return `<span class="badge badge-${tone}" title="${escapeHtml(hint)}"><span class="dot" aria-hidden="true"></span>${label}</span>`;
}

const ERRORS: Record<string, string> = {
  NotAllowedError: 'Blocked. The first download needs a click, and the page must be allowed to use built-in AI.',
  NotSupportedError: 'These options or languages are not supported on this device.',
  NetworkError: 'The one-time model download failed. Check the connection and try again.',
  QuotaExceededError: 'The input is longer than the model can take. Shorten it and retry.',
  AbortError: 'Stopped.',
  SyntaxError: 'The model could not produce output that matches the constraint.',
  InvalidStateError: 'The session was destroyed. Start a new one.',
  OperationError: 'The model failed to run. Try again.',
};

// `context` names what was requested, so "not supported" says which language or option failed.
export function explainError(error: unknown, context?: string): string {
  if (error instanceof DOMException && error.name === 'NotSupportedError' && context) return `${context} is not supported on this device.`;
  if (error instanceof DOMException) return ERRORS[error.name] ?? `${error.name}: ${error.message}`;
  return error instanceof Error ? error.message : String(error);
}

export function isAbort(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError';
}

// ---------------------------------------------------------------- download / preparation panel
function panel(): { root: HTMLElement; label: HTMLElement; bar: HTMLElement } | null {
  const root = document.getElementById('prepare');
  if (!root) return null;
  return { root, label: root.querySelector<HTMLElement>('.prepare-label')!, bar: root.querySelector<HTMLElement>('.prepare-bar span')! };
}

// Byte-level progress events may never fire, so the panel starts indeterminate and becomes a bar if they do.
// Several downloads can run at once (Setup starts them all inside one click), so the panel counts them.
let activeDownloads = 0;

export async function prepare<T>(what: string, status: Status, create: (monitor: CreateMonitorCallback) => Promise<T>): Promise<T> {
  const ui = panel();
  const visible = status === 'downloadable' || status === 'downloading';
  if (ui && visible) {
    activeDownloads++;
    ui.label.textContent = `Downloading the ${what} model. This happens once per device.`;
    ui.root.classList.add('show', 'indeterminate');
    ui.bar.style.width = '0%';
  }
  const monitor: CreateMonitorCallback = m => {
    m.addEventListener('downloadprogress', event => {
      if (!ui || !visible) return;
      ui.root.classList.remove('indeterminate');
      ui.bar.style.width = `${Math.round(event.loaded * 100)}%`;
      if (event.loaded >= 1) ui.label.textContent = `Loading the ${what} model into memory...`;
    });
  };
  try {
    return await create(monitor);
  } finally {
    if (ui && visible && --activeDownloads === 0) ui.root.classList.remove('show', 'indeterminate');
  }
}

// Reuses one model per option set and destroys the old one when the options change.
export class SessionSlot<T extends DestroyableModel> {
  private key = '';
  private model: T | undefined;

  get current(): T | undefined {
    return this.model;
  }

  async get(key: string, create: () => Promise<T>): Promise<T> {
    if (this.model && key === this.key) return this.model;
    this.destroy();
    this.model = await create();
    this.key = key;
    return this.model;
  }

  replace(model: T): void {
    this.destroy();
    this.model = model;
    this.key = 'replaced';
  }

  destroy(): void {
    this.model?.destroy();
    this.model = undefined;
    this.key = '';
  }
}

export async function streamText(stream: ReadableStream<string>, onText: (full: string) => void): Promise<string> {
  let full = '';
  for await (const chunk of stream) {
    full += chunk;
    onText(full);
  }
  return full;
}

// ---------------------------------------------------------------- languages
export const MIN_CONFIDENCE = 0.4;

// Low-confidence or "und" results mean: ask the user instead of guessing (pattern from the translation-api explainer).
export async function detectLanguage(slot: SessionSlot<LanguageDetector>, text: string): Promise<{ results: LanguageDetectionResult[]; language: string | null }> {
  if (!window.LanguageDetector) throw new Error('LanguageDetector is not available in this browser.');
  const status = await window.LanguageDetector.availability();
  const model = await slot.get('default', () => prepare('language detection', status, monitor => window.LanguageDetector!.create({ monitor })));
  const results = (await model.detect(text)).slice(0, 3);
  const [best] = results;
  const confident = best !== undefined && best.detectedLanguage !== 'und' && best.confidence >= MIN_CONFIDENCE;
  return { results, language: confident ? best.detectedLanguage : null };
}
export const LANGUAGES = ['en', 'es', 'fr', 'de', 'it', 'pt', 'hi', 'gu', 'mr', 'bn', 'ta', 'te', 'ja', 'ko', 'zh', 'ar', 'ru', 'tr', 'nl', 'pl'] as const;

const names = new Intl.DisplayNames(['en'], { type: 'language' });
export function languageName(code: string): string {
  if (code === 'und') return 'Unknown';
  try {
    return names.of(code) ?? code;
  } catch {
    return code;
  }
}
