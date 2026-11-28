import { prepare, SessionSlot, type Status } from '../lib/ai';
import { $, escapeHtml, setBusy } from '../lib/dom';
import { measured } from '../lib/network';
import { codeCard, errorBox, failure, pageHeader, setStats, statsBar, wireCodeCards } from '../ui/parts';
import type { Page } from './page';
import { INVOICE } from './samples';

const TICKET = "Hi, I was charged twice for order #88213 yesterday and the app crashes every time I open the refunds page. Please fix this today, I'm travelling tomorrow and need the money back.";

const SCHEMAS: Record<string, { text: string; schema: object }> = {
  Invoice: {
    text: INVOICE,
    schema: {
      type: 'object',
      required: ['invoiceNumber', 'vendor', 'date', 'currency', 'total', 'items'],
      additionalProperties: false,
      properties: {
        invoiceNumber: { type: 'string' },
        vendor: { type: 'string' },
        date: { type: 'string', description: 'ISO 8601 date, YYYY-MM-DD' },
        currency: { type: 'string', enum: ['INR', 'USD', 'EUR'] },
        total: { type: 'number' },
        items: {
          type: 'array',
          items: {
            type: 'object',
            required: ['name', 'quantity', 'unitPrice'],
            additionalProperties: false,
            properties: { name: { type: 'string' }, quantity: { type: 'integer', minimum: 1 }, unitPrice: { type: 'number' } },
          },
        },
      },
    },
  },
  'Support ticket': {
    text: TICKET,
    schema: {
      type: 'object',
      required: ['category', 'urgency', 'sentiment', 'orderId', 'summary'],
      additionalProperties: false,
      properties: {
        category: { type: 'string', enum: ['billing', 'technical', 'delivery', 'account', 'other'] },
        urgency: { type: 'string', enum: ['low', 'medium', 'high'] },
        sentiment: { type: 'string', enum: ['negative', 'neutral', 'positive'] },
        orderId: { type: 'string' },
        summary: { type: 'string' },
      },
    },
  },
};

const CODE = `
const base = await LanguageModel.create({
  initialPrompts: [{ role: 'system', content: 'Extract data. Never invent values.' }],
  expectedInputs: [{ type: 'text', languages: ['en'] }],
  expectedOutputs: [{ type: 'text', languages: ['en'] }],
  samplingMode: 'most-predictable',
});

const run = await base.clone();   // every extraction starts clean
const json = await run.prompt(text, { responseConstraint: schema });
const data = JSON.parse(json);     // always valid against the schema
run.destroy();`;

const LANG_OPTS: LanguageModelCreateCoreOptions = {
  expectedInputs: [{ type: 'text', languages: ['en'] }],
  expectedOutputs: [{ type: 'text', languages: ['en'] }],
  samplingMode: 'most-predictable',
};

function renderValue(value: unknown): string {
  if (Array.isArray(value) && value.every(v => v && typeof v === 'object')) {
    const keys = [...new Set(value.flatMap(v => Object.keys(v as object)))];
    return `<table class="mini"><thead><tr>${keys.map(k => `<th>${escapeHtml(k)}</th>`).join('')}</tr></thead><tbody>${value
      .map(row => `<tr>${keys.map(k => `<td>${escapeHtml(String((row as Record<string, unknown>)[k] ?? ''))}</td>`).join('')}</tr>`)
      .join('')}</tbody></table>`;
  }
  return `<span>${escapeHtml(typeof value === 'object' ? JSON.stringify(value) : String(value))}</span>`;
}

export const structuredPage: Page = {
  path: 'structured',
  nav: 'Structured output',
  icon: 'braces',
  group: 'APIs',
  async mount(root) {
    const base = new SessionSlot<LanguageModel>();
    const status: Status = window.LanguageModel ? await window.LanguageModel.availability(LANG_OPTS) : 'missing';
    const first = SCHEMAS.Invoice!;

    root.innerHTML = `
      ${pageHeader({ kicker: 'Prompt API - responseConstraint', title: 'Prose in, typed JSON out', lede: 'Pass a JSON Schema and the model can only produce output that matches it. No regex parsing, no "please reply in JSON" and pray.', status, chips: ['JSON Schema', 'clone()'] })}
      <div class="grid two">
        <div class="card">
          <div class="samples" role="group" aria-label="Examples"><span class="samples-label">Example</span>
            ${Object.keys(SCHEMAS).map((k, i) => `<button type="button" class="pill${i === 0 ? ' active' : ''}" data-example="${escapeHtml(k)}">${escapeHtml(k)}</button>`).join('')}
          </div>
          <label class="field-label" for="st-text">Unstructured text</label>
          <textarea id="st-text" rows="6">${escapeHtml(first.text)}</textarea>
          <label class="field-label" for="st-schema">JSON Schema</label>
          <textarea id="st-schema" class="mono" rows="12" spellcheck="false">${escapeHtml(JSON.stringify(first.schema, null, 2))}</textarea>
          <div class="row"><span class="hint" id="st-cost"></span><button class="btn primary" id="st-run" type="button">Extract JSON</button></div>
        </div>
        <div class="card">
          <h2>Result</h2>
          <div id="st-out" aria-live="polite"><p class="empty">The parsed object appears here, field by field.</p></div>
          <details class="raw"><summary>Raw model output</summary><pre id="st-raw" class="mono-block"></pre></details>
          ${statsBar('st-stats')}
        </div>
      </div>
      ${codeCard(CODE)}`;

    wireCodeCards(root);
    const text = $<HTMLTextAreaElement>('#st-text', root);
    const schemaBox = $<HTMLTextAreaElement>('#st-schema', root);
    const out = $('#st-out', root);
    const raw = $('#st-raw', root);
    const runBtn = $<HTMLButtonElement>('#st-run', root);

    root.querySelectorAll<HTMLButtonElement>('[data-example]').forEach(btn => btn.addEventListener('click', () => {
      const ex = SCHEMAS[btn.dataset.example ?? ''];
      if (!ex) return;
      text.value = ex.text;
      schemaBox.value = JSON.stringify(ex.schema, null, 2);
      root.querySelectorAll('[data-example]').forEach(b => b.classList.toggle('active', b === btn));
    }));

    runBtn.addEventListener('click', async () => {
      let schema: object;
      try {
        schema = JSON.parse(schemaBox.value);
      } catch {
        out.innerHTML = errorBox('The schema is not valid JSON.');
        return schemaBox.focus();
      }
      setBusy(runBtn, true, 'Extracting');
      out.innerHTML = '<p class="empty">Extracting...</p>';
      raw.textContent = '';
      let run: LanguageModel | undefined;
      try {
        if (!window.LanguageModel) throw new Error('The Prompt API is not available in this browser.');
        const ready = await base.get('base', () => prepare('Gemini Nano', status, monitor => window.LanguageModel!.create({
          ...LANG_OPTS, monitor,
          initialPrompts: [{ role: 'system', content: 'You extract data from text. Use only values present in the text. Never invent values.' }],
        })));
        run = await ready.clone();
        const tokens = await run.measureContextUsage(text.value, { responseConstraint: schema });
        $('#st-cost', root).textContent = `Prompt + schema: about ${Math.round(tokens)} tokens`;
        const t = await measured(() => run!.prompt(text.value, { responseConstraint: schema }));
        raw.textContent = t.result;
        const data = JSON.parse(t.result) as Record<string, unknown>;
        out.innerHTML = `<dl class="fields">${Object.entries(data).map(([k, v]) => `<div><dt>${escapeHtml(k)}</dt><dd>${renderValue(v)}</dd></div>`).join('')}</dl>`;
        setStats('st-stats', { time: t.ms, requests: t.requests });
      } catch (error) {
        out.innerHTML = failure(error);
      } finally {
        run?.destroy();
        setBusy(runBtn, false);
      }
    });

    return () => base.destroy();
  },
};
