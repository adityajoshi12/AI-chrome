import { prepare, probe, APIS, SessionSlot, statusBadge, type Status } from '../lib/ai';
import { $, escapeHtml, setBusy } from '../lib/dom';
import { measured } from '../lib/network';
import { codeCard, errorBox, failure, pageHeader, setStats, statsBar, wireCodeCards } from '../ui/parts';
import { mountTask, renderTask, type TaskConfig } from '../ui/task';
import type { Page } from './page';
import { DRAFT, TYPOS } from './samples';

const writer: TaskConfig<Writer> = {
  id: 'wr',
  what: 'writer',
  inputLabel: 'What should it write?',
  placeholder: 'A short brief, e.g. a thank-you note to the volunteers',
  samples: {
    'Thank-you note': 'A thank-you note to the DevFest Ahmedabad volunteers who ran registration and the speaker lounge.',
    'Product blurb': 'A two-sentence product description for a reusable steel water bottle that keeps drinks cold for 24 hours.',
  },
  selects: [
    { key: 'tone', label: 'Tone', values: ['neutral', 'formal', 'casual'], initial: 'casual' },
    { key: 'length', label: 'Length', values: ['short', 'medium', 'long'], initial: 'short' },
    { key: 'format', label: 'Format', values: ['markdown', 'plain-text'], initial: 'plain-text' },
  ],
  contextLabel: 'Context',
  contextPlaceholder: 'e.g. Posted in the community Slack channel',
  runLabel: 'Write',
  missing: () => !window.Writer,
  availability: opts => window.Writer!.availability(opts),
  create: opts => window.Writer!.create(opts),
  stream: (model, text, opts) => model.writeStreaming(text, opts),
};

const rewriter: TaskConfig<Rewriter> = {
  id: 'rw',
  what: 'rewriter',
  inputLabel: 'Text to rewrite',
  placeholder: 'Paste a draft to change its tone or length',
  samples: { 'Rushed message': DRAFT },
  selects: [
    { key: 'tone', label: 'Tone', values: ['as-is', 'more-formal', 'more-casual'], initial: 'more-formal' },
    { key: 'length', label: 'Length', values: ['as-is', 'shorter', 'longer'], initial: 'as-is' },
    { key: 'format', label: 'Format', values: ['as-is', 'plain-text', 'markdown'], initial: 'plain-text' },
  ],
  contextLabel: 'Context',
  contextPlaceholder: 'e.g. This goes to the customer, keep it reassuring',
  runLabel: 'Rewrite',
  missing: () => !window.Rewriter,
  availability: opts => window.Rewriter!.availability(opts),
  create: opts => window.Rewriter!.create(opts),
  stream: (model, text, opts) => model.rewriteStreaming(text, opts),
};

const PROOF_OPTS: ProofreaderCreateCoreOptions = { expectedInputLanguages: ['en'], includeCorrectionTypes: true, includeCorrectionExplanations: true, correctionExplanationLanguage: 'en' };

const CODE = `
const writer = await Writer.create({ tone: 'casual', length: 'short', outputLanguage: 'en' });
const draft = await writer.write('A thank-you note to our volunteers');

const rewriter = await Rewriter.create({ tone: 'more-formal', outputLanguage: 'en' });
const polite = await rewriter.rewrite(draft, { context: 'For the customer' });

const proofreader = await Proofreader.create({
  expectedInputLanguages: ['en'],
  includeCorrectionTypes: true,
  includeCorrectionExplanations: true,
});
const { correctedInput, corrections } = await proofreader.proofread(text);`;

const MODES = [
  { id: 'write', label: 'Write', key: 'Writer' },
  { id: 'rewrite', label: 'Rewrite', key: 'Rewriter' },
  { id: 'proofread', label: 'Proofread', key: 'Proofreader' },
] as const;

function highlightCorrections(input: string, corrections: ProofreadCorrection[]): string {
  let html = '';
  let cursor = 0;
  for (const c of [...corrections].sort((a, b) => a.startIndex - b.startIndex)) {
    if (c.startIndex < cursor) continue;
    const title = [c.types?.join(', '), c.explanation].filter(Boolean).join(': ');
    html += escapeHtml(input.slice(cursor, c.startIndex));
    html += `<del>${escapeHtml(input.slice(c.startIndex, c.endIndex))}</del><ins title="${escapeHtml(title)}">${escapeHtml(c.correction)}</ins>`;
    cursor = c.endIndex;
  }
  return html + escapeHtml(input.slice(cursor));
}

function renderProofreader(): string {
  return `
    <div class="grid two">
      <div class="card">
        <label class="field-label" for="pr-input">Text to proofread</label>
        <textarea id="pr-input" rows="7">${escapeHtml(TYPOS)}</textarea>
        <div class="row"><button class="btn primary" id="pr-run" type="button">Proofread</button></div>
      </div>
      <div class="card">
        <h2>Corrections</h2>
        <div id="pr-out" class="output" aria-live="polite"><p class="empty">Fixes appear inline, with the reason for each one.</p></div>
        ${statsBar('pr-stats')}
      </div>
    </div>`;
}

function mountProofreader(root: HTMLElement, status: Status): () => void {
  const slot = new SessionSlot<Proofreader>();
  const run = $<HTMLButtonElement>('#pr-run', root);
  const out = $('#pr-out', root);
  run.addEventListener('click', async () => {
    const text = $<HTMLTextAreaElement>('#pr-input', root).value;
    if (!text.trim()) return;
    if (!window.Proofreader) {
      out.innerHTML = errorBox('The Proofreader API is not available in this browser. Check the Setup page.');
      return;
    }
    setBusy(run, true, 'Checking');
    try {
      const model = await slot.get('en', () => prepare('proofreader', status, monitor => window.Proofreader!.create({ ...PROOF_OPTS, monitor })));
      const t = await measured(() => model.proofread(text));
      const { corrections } = t.result;
      out.innerHTML = corrections.length
        ? `<p class="diff">${highlightCorrections(text, corrections)}</p>
           <ul class="corrections">${corrections.map(c => `<li><span class="chip">${escapeHtml(c.types?.join(', ') || 'fix')}</span> <b>${escapeHtml(c.correction)}</b>${c.explanation ? ` ${escapeHtml(c.explanation)}` : ''}</li>`).join('')}</ul>`
        : '<p class="notice">No corrections needed.</p>';
      setStats('pr-stats', { time: t.ms, requests: t.requests });
    } catch (error) {
      out.innerHTML = failure(error);
    } finally {
      setBusy(run, false);
    }
  });
  return () => slot.destroy();
}

export const writingPage: Page = {
  path: 'writing',
  nav: 'Writing tools',
  icon: 'pen',
  group: 'APIs',
  async mount(root) {
    const statuses = Object.fromEntries(await Promise.all(MODES.map(async m => [m.key, await probe(APIS.find(a => a.key === m.key)!)] as const))) as Record<(typeof MODES)[number]['key'], Status>;

    root.innerHTML = `
      ${pageHeader({ kicker: 'Writer, Rewriter and Proofreader APIs', title: 'Draft it, fix the tone, catch the typos', lede: 'Three task APIs for everyday writing. Depending on your Chrome version they may need an origin trial or a chrome://flags switch, so check the badge on each tab.', chips: ['Streaming', 'Tone and length'] })}
      <div class="tabs" role="tablist" aria-label="Writing tools">
        ${MODES.map((m, i) => `<button role="tab" type="button" id="tab-${m.id}" aria-controls="panel-${m.id}" aria-selected="${i === 0}" tabindex="${i === 0 ? 0 : -1}">${m.label} ${statusBadge(statuses[m.key])}</button>`).join('')}
      </div>
      <div role="tabpanel" id="panel-write" aria-labelledby="tab-write">${renderTask(writer)}</div>
      <div role="tabpanel" id="panel-rewrite" aria-labelledby="tab-rewrite" hidden>${renderTask(rewriter)}</div>
      <div role="tabpanel" id="panel-proofread" aria-labelledby="tab-proofread" hidden>${renderProofreader()}</div>
      ${codeCard(CODE)}`;

    wireCodeCards(root);
    const tabs = [...root.querySelectorAll<HTMLButtonElement>('[role="tab"]')];
    const select = (tab: HTMLButtonElement) => {
      tabs.forEach(t => {
        const on = t === tab;
        t.setAttribute('aria-selected', String(on));
        t.tabIndex = on ? 0 : -1;
        $(`#${t.getAttribute('aria-controls')}`, root).hidden = !on;
      });
      tab.focus();
    };
    tabs.forEach((tab, i) => {
      tab.addEventListener('click', () => select(tab));
      tab.addEventListener('keydown', e => {
        const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
        if (step) select(tabs[(i + step + tabs.length) % tabs.length]!);
      });
    });

    const cleanups = [mountTask(root, writer), mountTask(root, rewriter), mountProofreader(root, statuses.Proofreader)];
    return () => cleanups.forEach(fn => fn());
  },
};
