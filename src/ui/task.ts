import { isAbort, prepare, SessionSlot, streamText } from '../lib/ai';
import { $, copyText, escapeHtml, options } from '../lib/dom';
import { renderMarkdown } from '../lib/markdown';
import { measured } from '../lib/network';
import { ICONS } from './icons';
import { errorBox, failure, samples, setStats, statsBar, wireSamples } from './parts';

export interface TaskSelect {
  key: string;
  label: string;
  values: readonly string[];
  initial: string;
  labels?: Record<string, string>;
}

export interface TaskConfig<M extends WritingModel> {
  id: string;
  what: string;
  inputLabel: string;
  placeholder: string;
  samples: Record<string, string>;
  selects: TaskSelect[];
  contextLabel: string;
  contextPlaceholder: string;
  runLabel: string;
  missing: () => boolean;
  availability: (opts: Record<string, unknown>) => Promise<Availability>;
  create: (opts: Record<string, unknown>) => Promise<M>;
  stream: (model: M, text: string, opts: TaskOptions) => ReadableStream<string>;
}

const LANGS = { expectedInputLanguages: ['en'], expectedContextLanguages: ['en'], outputLanguage: 'en' };

export function renderTask<M extends WritingModel>(cfg: TaskConfig<M>): string {
  const id = (s: string) => `${cfg.id}-${s}`;
  const first = Object.values(cfg.samples)[0] ?? '';
  return `
    <div class="grid two task" id="${id('task')}">
      <div class="card">
        <label class="field-label" for="${id('input')}">${escapeHtml(cfg.inputLabel)}</label>
        <textarea id="${id('input')}" rows="9" placeholder="${escapeHtml(cfg.placeholder)}">${escapeHtml(first)}</textarea>
        ${Object.keys(cfg.samples).length > 1 ? samples(cfg.samples, id('input')) : ''}
        <div class="meter-block compact">
          <div class="meter-head"><span>Input quota</span><b id="${id('quota')}">measured after the first run</b></div>
          <div class="meter"><span id="${id('quota-bar')}"></span></div>
        </div>
        <div class="selects">
          ${cfg.selects.map(s => `<label class="inline">${escapeHtml(s.label)}<select data-opt="${s.key}">${options(s.values, s.initial, s.labels)}</select></label>`).join('')}
        </div>
        <label class="field-label" for="${id('context')}">${escapeHtml(cfg.contextLabel)} <span class="optional">optional</span></label>
        <input id="${id('context')}" type="text" placeholder="${escapeHtml(cfg.contextPlaceholder)}">
        <div class="row">
          <button class="btn ghost" id="${id('stop')}" type="button" hidden>${ICONS.stop}Stop</button>
          <button class="btn primary" id="${id('run')}" type="button">${escapeHtml(cfg.runLabel)}</button>
        </div>
      </div>
      <div class="card">
        <div class="card-head"><h2>Output</h2><button class="icon-btn" id="${id('copy')}" type="button" aria-label="Copy output">${ICONS.copy}</button></div>
        <div class="output prose" id="${id('out')}" aria-live="polite"><p class="empty">Output streams here as Gemini Nano writes it.</p></div>
        ${statsBar(id('stats'))}
      </div>
    </div>`;
}

export function mountTask<M extends WritingModel>(root: HTMLElement, cfg: TaskConfig<M>): () => void {
  const id = (s: string) => `#${cfg.id}-${s}`;
  const scope = $(id('task'), root);
  const slot = new SessionSlot<M>();
  const input = $<HTMLTextAreaElement>(id('input'), scope);
  const context = $<HTMLInputElement>(id('context'), scope);
  const out = $(id('out'), scope);
  const run = $<HTMLButtonElement>(id('run'), scope);
  const stop = $<HTMLButtonElement>(id('stop'), scope);
  let controller: AbortController | null = null;

  const chosen = (): Record<string, string> =>
    Object.fromEntries([...scope.querySelectorAll<HTMLSelectElement>('[data-opt]')].map(s => [s.dataset.opt!, s.value]));

  async function updateQuota(): Promise<void> {
    const model = slot.current;
    if (!model || !Number.isFinite(model.inputQuota)) return;
    try {
      const used = await model.measureInputUsage(input.value);
      const pct = Math.min(100, (used / model.inputQuota) * 100);
      $(id('quota'), scope).textContent = `${Math.round(used).toLocaleString()} / ${model.inputQuota.toLocaleString()} tokens`;
      const bar = $(id('quota-bar'), scope);
      bar.style.width = `${pct}%`;
      bar.dataset.level = pct > 85 ? 'high' : pct > 60 ? 'mid' : 'low';
    } catch {
      /* measuring is best effort */
    }
  }

  wireSamples(scope, cfg.samples, () => void updateQuota());
  let timer = 0;
  input.addEventListener('input', () => {
    clearTimeout(timer);
    timer = window.setTimeout(() => void updateQuota(), 400);
  });
  $(id('copy'), scope).addEventListener('click', () => void copyText(out.innerText));
  stop.addEventListener('click', () => controller?.abort());

  run.addEventListener('click', async () => {
    const text = input.value.trim();
    if (!text) return input.focus();
    if (cfg.missing()) {
      out.innerHTML = errorBox(`The ${cfg.what} API is not available in this browser. Check the Setup page.`);
      return;
    }
    const values = chosen();
    const opts = { ...values, ...LANGS };
    const plain = values.format === 'plain-text';
    controller = new AbortController();
    run.hidden = true;
    stop.hidden = false;
    out.innerHTML = '<span class="typing" aria-label="Working"><i></i><i></i><i></i></span>';
    try {
      const status = await cfg.availability(opts);
      if (status === 'unavailable') throw new DOMException('Unsupported options', 'NotSupportedError');
      const model = await slot.get(JSON.stringify(values), () => prepare(cfg.what, status, monitor => cfg.create({ ...opts, monitor })));
      const ctx = context.value.trim();
      const t = await measured(() => streamText(cfg.stream(model, text, { context: ctx || undefined, signal: controller!.signal }), full => {
        if (plain) out.textContent = full;
        else out.innerHTML = renderMarkdown(full);
      }));
      setStats(`${cfg.id}-stats`, { time: t.ms, requests: t.requests });
      void updateQuota();
    } catch (error) {
      out.insertAdjacentHTML('beforeend', isAbort(error) ? `<p class="notice">Stopped.</p>` : failure(error, `The ${cfg.what} with ${Object.values(values).join(', ')}`));
      out.querySelector('.typing')?.remove();
    } finally {
      controller = null;
      run.hidden = false;
      stop.hidden = true;
    }
  });

  return () => {
    controller?.abort();
    slot.destroy();
  };
}
