import type { Translator } from '../types/chrome-ai';
import { escapeHtml } from '../utils/ai-helpers';
import { createDownloadMonitor, showDownloadStarting, markDownloadComplete } from './DownloadProgress';

let translator: Translator | null = null;

const LANGUAGES = [
  { code: 'en', name: 'English' },
  { code: 'es', name: 'Spanish' },
  { code: 'ja', name: 'Japanese' },
  { code: 'fr', name: 'French' },
  { code: 'de', name: 'German' },
  { code: 'it', name: 'Italian' },
  { code: 'pt', name: 'Portuguese' },
  { code: 'zh', name: 'Chinese' },
  { code: 'ko', name: 'Korean' },
  { code: 'ar', name: 'Arabic' },
  { code: 'hi', name: 'Hindi' },
  { code: 'ru', name: 'Russian' },
];

export function TranslatorDemo(): string {
  const languageOptions = LANGUAGES.map(
    lang => `<option value="${lang.code}">${lang.name}</option>`
  ).join('');

  return `
    <div class="card">
      <div class="card-header">
        <h2 class="card-title">Translator API</h2>
        <span class="status-badge" id="translator-status">Checking...</span>
      </div>
      <p class="card-description">
        Translate text between supported languages using on-device AI.
        No data sent to external servers.
      </p>

      <div class="options-row">
        <div class="form-group">
          <label class="form-label">Source Language</label>
          <select class="form-select" id="source-lang">
            ${languageOptions}
          </select>
        </div>
        <div class="form-group" style="display: flex; align-items: flex-end; min-width: auto; flex: 0;">
          <button class="btn btn-secondary" id="swap-langs-btn" title="Swap languages">
            ⇄
          </button>
        </div>
        <div class="form-group">
          <label class="form-label">Target Language</label>
          <select class="form-select" id="target-lang">
            ${languageOptions.replace('value="es"', 'value="es" selected')}
          </select>
        </div>
      </div>

      <div class="form-group">
        <label class="form-label">Text to Translate</label>
        <textarea
          class="form-textarea"
          id="translate-input"
          placeholder="Enter text to translate..."
        ></textarea>
      </div>

      <div class="btn-row">
        <button class="btn btn-primary" id="translate-btn" disabled>
          Translate
        </button>
        <button class="btn btn-secondary" id="detect-lang-btn">
          Detect Language
        </button>
      </div>

      <div class="form-group" style="margin-top: 1rem;">
        <label class="form-label">Translation</label>
        <div class="output-area" id="translation-output">
          <span class="empty">Translation will appear here</span>
        </div>
      </div>

      <div id="language-detection-result" class="hidden" style="margin-top: 1rem;">
        <label class="form-label">Detected Languages</label>
        <div class="output-area" id="detection-output"></div>
      </div>
    </div>
  `;
}

export async function init(): Promise<void> {
  const statusBadge = document.getElementById('translator-status');
  const input = document.getElementById('translate-input') as HTMLTextAreaElement;
  const output = document.getElementById('translation-output');
  const translateBtn = document.getElementById('translate-btn') as HTMLButtonElement;
  const detectBtn = document.getElementById('detect-lang-btn') as HTMLButtonElement;
  const sourceLang = document.getElementById('source-lang') as HTMLSelectElement;
  const targetLang = document.getElementById('target-lang') as HTMLSelectElement;
  const swapBtn = document.getElementById('swap-langs-btn');
  const detectionResult = document.getElementById('language-detection-result');
  const detectionOutput = document.getElementById('detection-output');

  // Check translator availability
  if (!window.Translator) {
    statusBadge!.className = 'status-badge status-unavailable';
    statusBadge!.textContent = 'API Not Found';
    return;
  }

  async function checkAvailability(): Promise<void> {
    try {
      const availability = await window.Translator!.availability({
        sourceLanguage: sourceLang.value,
        targetLanguage: targetLang.value,
      });

      statusBadge!.className = `status-badge status-${availability === 'available' ? 'available' : availability === 'downloadable' ? 'downloadable' : 'unavailable'}`;
      statusBadge!.textContent = availability === 'available' ? 'Ready' : availability === 'downloadable' ? 'Download Required' : 'Unavailable';

      translateBtn.disabled = availability === 'unavailable';
    } catch {
      statusBadge!.className = 'status-badge status-unavailable';
      statusBadge!.textContent = 'Error';
      translateBtn.disabled = true;
    }
  }

  await checkAvailability();

  function updateStatusBadge(status: 'available' | 'downloadable' | 'unavailable'): void {
    if (!statusBadge) return;
    statusBadge.className = `status-badge status-${status}`;
    statusBadge.textContent = status === 'available' ? 'Ready' : status === 'downloadable' ? 'Download Required' : 'Unavailable';
  }

  async function createTranslator(): Promise<Translator | null> {
    translator?.destroy();

    try {
      showDownloadStarting('Translator');
      const result = await window.Translator!.create({
        sourceLanguage: sourceLang.value,
        targetLanguage: targetLang.value,
        monitor: createDownloadMonitor('Translator'),
      });
      markDownloadComplete('Translator');
      // Update status badge to "Ready" after successful creation
      updateStatusBadge('available');
      return result;
    } catch (error) {
      output!.innerHTML = `<span style="color: var(--error)">Error creating translator: ${escapeHtml(error instanceof Error ? error.message : 'Unknown error')}</span>`;
      return null;
    }
  }

  async function translate(): Promise<void> {
    const text = input.value.trim();
    if (!text) {
      output!.innerHTML = '<span style="color: var(--warning)">Please enter text to translate</span>';
      return;
    }

    translateBtn.disabled = true;
    translateBtn.innerHTML = '<span class="spinner"></span> Translating...';
    output!.innerHTML = '<span class="empty">Translating...</span>';

    try {
      translator = await createTranslator();
      if (!translator) return;

      const stream = translator.translateStreaming(text);
      let fullTranslation = '';

      for await (const chunk of stream) {
        fullTranslation = chunk;
        output!.innerHTML = `<pre>${escapeHtml(fullTranslation)}</pre>`;
      }
    } catch (error) {
      output!.innerHTML = `<span style="color: var(--error)">Error: ${escapeHtml(error instanceof Error ? error.message : 'Unknown error')}</span>`;
    } finally {
      translateBtn.disabled = false;
      translateBtn.innerHTML = 'Translate';
    }
  }

  async function detectLanguage(): Promise<void> {
    const text = input.value.trim();
    if (!text) {
      return;
    }

    if (!window.LanguageDetector) {
      detectionResult!.classList.remove('hidden');
      detectionOutput!.innerHTML = '<span style="color: var(--error)">Language Detector API not available</span>';
      return;
    }

    detectBtn.disabled = true;
    detectBtn.innerHTML = '<span class="spinner"></span> Detecting...';

    try {
      const detector = await window.LanguageDetector.create();
      const results = await detector.detect(text);
      detector.destroy();

      detectionResult!.classList.remove('hidden');

      if (results.length === 0) {
        detectionOutput!.innerHTML = '<span class="empty">Could not detect language</span>';
        return;
      }

      detectionOutput!.innerHTML = results
        .slice(0, 5)
        .map(r => {
          const lang = LANGUAGES.find(l => l.code === r.detectedLanguage);
          const langName = lang?.name ?? r.detectedLanguage;
          const confidence = (r.confidence * 100).toFixed(1);
          return `<div style="margin-bottom: 0.5rem;">
            <strong>${langName}</strong> (${r.detectedLanguage}): ${confidence}%
          </div>`;
        })
        .join('');
    } catch (error) {
      detectionResult!.classList.remove('hidden');
      detectionOutput!.innerHTML = `<span style="color: var(--error)">Error: ${escapeHtml(error instanceof Error ? error.message : 'Unknown error')}</span>`;
    } finally {
      detectBtn.disabled = false;
      detectBtn.innerHTML = 'Detect Language';
    }
  }

  translateBtn?.addEventListener('click', translate);
  detectBtn?.addEventListener('click', detectLanguage);

  swapBtn?.addEventListener('click', () => {
    const temp = sourceLang.value;
    sourceLang.value = targetLang.value;
    targetLang.value = temp;
    checkAvailability();
  });

  // Recheck availability when languages change
  sourceLang?.addEventListener('change', () => {
    translator?.destroy();
    translator = null;
    checkAvailability();
  });

  targetLang?.addEventListener('change', () => {
    translator?.destroy();
    translator = null;
    checkAvailability();
  });
}
