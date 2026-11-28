import { detectLanguage, LANGUAGES, languageName, prepare, SessionSlot, statusBadge, streamText, type Status } from '../lib/ai';
import { $, escapeHtml, setBusy } from '../lib/dom';
import { measured } from '../lib/network';
import { ICONS } from '../ui/icons';
import { codeCard, failure, markSupported, pageHeader, samples, setStats, statsBar, wireCodeCards, wireSamples } from '../ui/parts';
import type { Page } from './page';
import { REVIEW_SAMPLES, REVIEWS } from './samples';

const UNTRUSTED = 'Merci pour votre commande ! <img src=x onerror="alert(\'piraté\')"> Votre colis arrive demain.';
const SAMPLES = { ...REVIEW_SAMPLES, 'Untrusted HTML': UNTRUSTED };
const AUTO = 'auto';

const CODE = `
const detector = await LanguageDetector.create();
const [best] = await detector.detect(text);   // { detectedLanguage, confidence }

const pair = { sourceLanguage: best.detectedLanguage, targetLanguage: 'en' };
if (await Translator.availability(pair) !== 'unavailable') {
  const translator = await Translator.create(pair);
  for await (const chunk of translator.translateStreaming(text)) {
    output.textContent += chunk;   // never innerHTML: output is untrusted
  }
}`;

function languageOptions(selected: string, withAuto: boolean): string {
  const auto = withAuto ? `<option value="${AUTO}"${selected === AUTO ? ' selected' : ''}>Detect language</option>` : '';
  return auto + LANGUAGES.map(code => `<option value="${code}"${code === selected ? ' selected' : ''}>${escapeHtml(languageName(code))}</option>`).join('');
}

export const translatePage: Page = {
  path: 'translate',
  nav: 'Translator',
  icon: 'globe',
  group: 'APIs',
  async mount(root) {
    const detector = new SessionSlot<LanguageDetector>();
    const translator = new SessionSlot<Translator>();
    const status: Status = window.Translator ? await window.Translator.availability({ sourceLanguage: 'en', targetLanguage: 'es' }).catch(() => 'unavailable' as const) : 'missing';

    root.innerHTML = `
      ${pageHeader({ kicker: 'Translator and Language Detector APIs', title: 'Translate without a translation server', lede: 'Language packs download once per pair, then every translation runs locally. Leave the source on "Detect language" to chain the Language Detector first.', status, chips: ['Streaming', 'Auto-detect'] })}
      <div class="grid two">
        <div class="card">
          <div class="lang-row">
            <label class="inline">From<select id="tr-source">${languageOptions(AUTO, true)}</select></label>
            <button class="icon-btn" id="tr-swap" type="button" aria-label="Swap languages" disabled>&#8646;</button>
            <label class="inline">To<select id="tr-target">${languageOptions('en', false)}</select></label>
            <span id="tr-pair" class="pair-status"></span>
          </div>
          <label class="field-label" for="tr-input">Text</label>
          <textarea id="tr-input" rows="8">${escapeHtml(REVIEWS.fr ?? '')}</textarea>
          ${samples(SAMPLES, 'tr-input')}
          <div class="row"><button class="btn primary" id="tr-run" type="button">${ICONS.globe}Translate</button></div>
        </div>
        <div class="card">
          <h2>Translation</h2>
          <div id="tr-detect" class="detect" hidden></div>
          <div id="tr-out" class="output translation" aria-live="polite"><p class="empty">The translation streams here.</p></div>
          <p class="hint secure-note">Rendered with <code>textContent</code>. Model output is untrusted input, so it is never parsed as HTML.</p>
          ${statsBar('tr-stats')}
        </div>
      </div>
      ${codeCard(CODE)}`;

    wireCodeCards(root);
    wireSamples(root, SAMPLES);
    const source = $<HTMLSelectElement>('#tr-source', root);
    const target = $<HTMLSelectElement>('#tr-target', root);
    const swap = $<HTMLButtonElement>('#tr-swap', root);
    const out = $('#tr-out', root);
    const detectBox = $('#tr-detect', root);
    const run = $<HTMLButtonElement>('#tr-run', root);

    const pairStatus = (from: string, to: string): Promise<Availability> =>
      from === to ? Promise.resolve('available') : window.Translator!.availability({ sourceLanguage: from, targetLanguage: to });

    async function showPair(): Promise<void> {
      swap.disabled = source.value === AUTO;
      const pairEl = $('#tr-pair', root);
      if (!window.Translator) return void (pairEl.innerHTML = '');
      await markSupported(source, from => pairStatus(from, target.value), [AUTO]);
      if (source.value === AUTO) return void (pairEl.innerHTML = '');
      await markSupported(target, to => pairStatus(source.value, to));
      pairEl.innerHTML = statusBadge(await pairStatus(source.value, target.value).catch(() => 'unavailable' as const));
    }
    source.addEventListener('change', showPair);
    target.addEventListener('change', showPair);
    swap.addEventListener('click', () => {
      [source.value, target.value] = [target.value, source.value];
      void showPair();
    });
    void showPair();

    async function detect(text: string): Promise<string | null> {
      const { results, language } = await detectLanguage(detector, text);
      detectBox.hidden = false;
      detectBox.innerHTML = `<span class="hint">Detected</span> ${results.map(r => `<span class="chip">${escapeHtml(languageName(r.detectedLanguage))} ${Math.round(r.confidence * 100)}%</span>`).join(' ')}`;
      return language;
    }

    run.addEventListener('click', async () => {
      const text = $<HTMLTextAreaElement>('#tr-input', root).value.trim();
      if (!text) return;
      setBusy(run, true, 'Translating');
      detectBox.hidden = true;
      out.innerHTML = '<span class="typing" aria-label="Working"><i></i><i></i><i></i></span>';
      let context = 'Translation';
      try {
        if (!window.Translator) throw new Error('The Translator API is not available in this browser.');
        const t = await measured(async () => {
          const from = source.value === AUTO ? await detect(text) : source.value;
          if (!from) throw new Error('Not confident about the source language. Pick it manually.');
          if (from === target.value) return text;
          context = `${languageName(from)} to ${languageName(target.value)} translation`;
          const pair = { sourceLanguage: from, targetLanguage: target.value };
          const s = await window.Translator!.availability(pair);
          if (s === 'unavailable') throw new DOMException(context, 'NotSupportedError');
          const model = await translator.get(`${from}>${target.value}`, () => prepare(`${languageName(from)} to ${languageName(target.value)}`, s, monitor => window.Translator!.create({ ...pair, monitor })));
          return streamText(model.translateStreaming(text), full => { out.textContent = full; });
        });
        out.textContent = t.result;
        setStats('tr-stats', { time: t.ms, requests: t.requests });
      } catch (error) {
        out.innerHTML = failure(error, context);
      } finally {
        setBusy(run, false);
      }
    });

    return () => {
      detector.destroy();
      translator.destroy();
    };
  },
};
