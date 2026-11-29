import { detectLanguage, languageName, prepare, SessionSlot, streamText } from '../lib/ai';
import { $, escapeHtml, options, setBusy } from '../lib/dom';
import { renderMarkdown } from '../lib/markdown';
import { measured } from '../lib/network';
import { ICONS } from '../ui/icons';
import { codeCard, failure, formatMs, samples, setStats, statsBar, wireCodeCards, wireSamples } from '../ui/parts';
import type { Page } from './page';
import { REVIEW_SAMPLES, REVIEWS } from './samples';

const TYPES: readonly SummarizerType[] = ['tldr', 'key-points', 'teaser', 'headline'];

const CODE = `
const detector = await LanguageDetector.create();
const [best] = await detector.detect(text);

const translator = await Translator.create({
  sourceLanguage: best.detectedLanguage,
  targetLanguage: 'en',
});
const english = await translator.translate(text);

const summarizer = await Summarizer.create({
  type: 'tldr', outputLanguage: 'en',
});
const summary = await summarizer.summarize(english);`;

type StepState = 'idle' | 'run' | 'done' | 'skip' | 'fail';

function step(n: number, id: string, title: string, api: string): string {
  return `
    <li class="step" id="step-${id}" data-state="idle">
      <div class="step-num" aria-hidden="true">${n}</div>
      <div class="step-body">
        <div class="step-head"><h3>${title}</h3><code class="api-name">${api}</code><span class="step-time"></span></div>
        <div class="step-out" aria-live="polite"><p class="empty">Waiting</p></div>
      </div>
    </li>`;
}

function setStep(id: string, state: StepState, html?: string, ms?: number): void {
  const el = $(`#step-${id}`);
  el.dataset.state = state;
  if (html !== undefined) $('.step-out', el).innerHTML = html;
  $('.step-time', el).textContent = ms === undefined ? '' : formatMs(ms);
}

function confidenceBars(results: LanguageDetectionResult[]): string {
  return `<ul class="bars">${results.slice(0, 3).map(r => `
    <li><span>${escapeHtml(languageName(r.detectedLanguage))} <code>${escapeHtml(r.detectedLanguage)}</code></span>
      <span class="bar"><span style="width:${Math.round(r.confidence * 100)}%"></span></span>
      <b>${Math.round(r.confidence * 100)}%</b></li>`).join('')}</ul>`;
}

export const pipelinePage: Page = {
  path: '',
  nav: 'Pipeline',
  icon: 'spark',
  group: 'Start',
  async mount(root) {
    const detector = new SessionSlot<LanguageDetector>();
    const translator = new SessionSlot<Translator>();
    const summarizer = new SessionSlot<Summarizer>();

    root.innerHTML = `
      <section class="hero">
        <div class="hero-copy">
          <p class="kicker">Detect &rarr; Translate &rarr; Summarize</p>
          <h1 tabindex="-1">Three AI calls. <span class="grad">Zero network requests.</span></h1>
          <p class="lede">Paste a review in any language. The browser detects it, translates it to English and summarizes it with its built-in model, all on this device. Then turn off Wi&#8209;Fi and run it again.</p>
          <ul class="facts" aria-label="What this costs">
            <li><b>0</b><span>API keys</span></li>
            <li><b>0</b><span>servers</span></li>
            <li><b>$0</b><span>per request</span></li>
            <li><b>3</b><span>built-in APIs</span></li>
          </ul>
        </div>
        <div class="hero-art" aria-hidden="true">
          <div class="device">
            <div class="device-bar"><i></i><i></i><i></i><span>your-web-app</span></div>
            <div class="flow">
              <span class="node" style="--c: var(--g-blue)">LanguageDetector</span>
              <span class="node" style="--c: var(--g-red)">Translator</span>
              <span class="node" style="--c: var(--g-green)">Summarizer</span>
            </div>
            <div class="model-badge">${ICONS.spark}Built-in model, on this device</div>
          </div>
          <div class="cloud">${ICONS.cloudOff}<s>Cloud API</s><b>0 calls</b></div>
        </div>
      </section>
      <div class="grid two">
        <div class="card">
          <label class="field-label" for="pipe-input">Text in any language</label>
          <textarea id="pipe-input" rows="5" placeholder="Paste a review, a message or a news paragraph"></textarea>
          ${samples(REVIEW_SAMPLES, 'pipe-input')}
          <div class="row">
            <label class="inline">Summary
              <select id="pipe-type">${options(TYPES, 'tldr', { tldr: 'TL;DR', 'key-points': 'Key points', teaser: 'Teaser', headline: 'Headline' })}</select>
            </label>
            <button class="btn primary" id="pipe-run" type="button">Run pipeline</button>
          </div>
          ${statsBar('pipe-stats')}
        </div>
        <ol class="steps card" aria-label="Pipeline steps">
          ${step(1, 'detect', 'Detect the language', 'LanguageDetector')}
          ${step(2, 'translate', 'Translate to English', 'Translator')}
          ${step(3, 'summarize', 'Summarize', 'Summarizer')}
        </ol>
      </div>
      ${codeCard(CODE, 'The whole pipeline, three create() calls')}`;

    wireCodeCards(root);
    const input = $<HTMLTextAreaElement>('#pipe-input', root);
    const typeSel = $<HTMLSelectElement>('#pipe-type', root);
    const run = $<HTMLButtonElement>('#pipe-run', root);
    input.value = REVIEWS.hi ?? '';
    wireSamples(root, REVIEW_SAMPLES);

    async function detect(text: string): Promise<string | null> {
      setStep('detect', 'run', '<p class="empty">Detecting...</p>');
      const t = await measured(() => detectLanguage(detector, text));
      const { results, language } = t.result;
      if (!language) {
        setStep('detect', 'fail', `${confidenceBars(results)}<p class="notice">Not confident enough to translate. Try a longer text.</p>`, t.ms);
        return null;
      }
      setStep('detect', 'done', confidenceBars(results), t.ms);
      return language;
    }

    async function translate(text: string, source: string): Promise<string | null> {
      if (source === 'en') {
        setStep('translate', 'skip', '<p class="empty">Already English, skipped.</p>');
        return text;
      }
      setStep('translate', 'run', '<p class="empty">Translating...</p>');
      if (!window.Translator) throw new Error('Translator is not available in this browser.');
      const pair = { sourceLanguage: source, targetLanguage: 'en' };
      const status = await window.Translator.availability(pair);
      if (status === 'unavailable') {
        setStep('translate', 'fail', `<p class="notice">${escapeHtml(languageName(source))} to English is not supported on this device.</p>`);
        return null;
      }
      const out = $('#step-translate .step-out', root);
      const t = await measured(async () => {
        const model = await translator.get(source, () => prepare(`${languageName(source)} translation`, status, monitor => window.Translator!.create({ ...pair, monitor })));
        return streamText(model.translateStreaming(text), full => { out.textContent = full; });
      });
      setStep('translate', 'done', undefined, t.ms);
      return t.result;
    }

    async function summarize(text: string): Promise<void> {
      setStep('summarize', 'run', '<p class="empty">Summarizing...</p>');
      if (!window.Summarizer) throw new Error('Summarizer is not available in this browser.');
      const type = typeSel.value as SummarizerType;
      const opts: SummarizerCreateCoreOptions = { type, length: 'short', format: 'markdown', expectedInputLanguages: ['en'], outputLanguage: 'en' };
      const status = await window.Summarizer.availability(opts);
      const out = $('#step-summarize .step-out', root);
      out.classList.add('prose');
      const t = await measured(async () => {
        const model = await summarizer.get(type, () => prepare('summarizer', status, monitor => window.Summarizer!.create({ ...opts, sharedContext: 'A customer review or short message', monitor })));
        return streamText(model.summarizeStreaming(text), full => { out.innerHTML = renderMarkdown(full); });
      });
      setStep('summarize', 'done', undefined, t.ms);
    }

    run.addEventListener('click', async () => {
      const text = input.value.trim();
      if (!text) return input.focus();
      setBusy(run, true, 'Running');
      ['detect', 'translate', 'summarize'].forEach(id => setStep(id, 'idle', '<p class="empty">Waiting</p>'));
      let current = 'detect';
      let context = 'Language detection';
      try {
        const total = await measured(async () => {
          const lang = await detect(text);
          if (!lang) return;
          current = 'translate';
          context = `${languageName(lang)} to English translation`;
          const english = await translate(text, lang);
          if (!english) return;
          current = 'summarize';
          context = 'Summarizing English text';
          await summarize(english);
        });
        setStats('pipe-stats', { time: total.ms, requests: total.requests });
      } catch (error) {
        setStep(current, 'fail', failure(error, context));
      } finally {
        setBusy(run, false);
      }
    });

    return () => {
      detector.destroy();
      translator.destroy();
      summarizer.destroy();
    };
  },
};
