import { explainError, statusBadge, type Status } from '../lib/ai';
import { $, copyText, escapeHtml } from '../lib/dom';
import { ICONS } from './icons';

export interface HeaderSpec {
  kicker: string;
  title: string;
  lede: string;
  status?: Status;
  chips?: string[];
}

export function pageHeader({ kicker, title, lede, status, chips = [] }: HeaderSpec): string {
  return `
    <header class="page-head">
      <p class="kicker">${escapeHtml(kicker)}</p>
      <h1 tabindex="-1">${escapeHtml(title)}</h1>
      <p class="lede">${escapeHtml(lede)}</p>
      <div class="page-meta">
        ${status ? statusBadge(status) : ''}
        ${chips.map(c => `<span class="chip">${escapeHtml(c)}</span>`).join('')}
      </div>
    </header>`;
}

const TOKEN = /(\/\/[^\n]*)|('(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"|`(?:\\.|[^`\\])*`)|\b(const|let|await|async|function|return|if|else|for|of|new|try|catch|finally|true|false|null)\b|\b(\d+(?:\.\d+)?)\b|\b([A-Z][A-Za-z]+)(?=\.)/g;

function highlight(code: string): string {
  let html = '';
  let last = 0;
  for (const m of code.matchAll(TOKEN)) {
    html += escapeHtml(code.slice(last, m.index));
    const cls = m[1] ? 'c' : m[2] ? 's' : m[3] ? 'k' : m[4] ? 'n' : 't';
    html += `<span class="tok-${cls}">${escapeHtml(m[0])}</span>`;
    last = m.index + m[0].length;
  }
  return html + escapeHtml(code.slice(last));
}

export function codeCard(code: string, title = 'The code'): string {
  return `
    <details class="code-card">
      <summary><span>${escapeHtml(title)}</span><span class="hint">show</span></summary>
      <div class="code-body">
        <button class="icon-btn copy-code" type="button" aria-label="Copy code">${ICONS.copy}</button>
        <pre><code>${highlight(code.trim())}</code></pre>
      </div>
    </details>`;
}

export function wireCodeCards(root: HTMLElement): void {
  root.querySelectorAll<HTMLButtonElement>('.copy-code').forEach(btn => {
    btn.addEventListener('click', () => {
      const code = btn.parentElement?.querySelector('code')?.textContent ?? '';
      void copyText(code);
    });
  });
}

export function statsBar(id: string, extra = ''): string {
  return `
    <dl class="stats" id="${id}">
      <div><dt>Time</dt><dd data-stat="time">-</dd></div>
      <div><dt>Network requests</dt><dd data-stat="requests">-</dd></div>
      ${extra}
      <div><dt>API bill</dt><dd>$0</dd></div>
    </dl>`;
}

export function formatMs(ms: number): string {
  return ms < 1000 ? `${Math.round(ms)} ms` : `${(ms / 1000).toFixed(1)} s`;
}

export function setStats(id: string, values: Record<string, number | string | undefined>): void {
  const bar = document.getElementById(id);
  if (!bar) return;
  for (const [key, value] of Object.entries(values)) {
    const cell = bar.querySelector<HTMLElement>(`[data-stat="${key}"]`);
    if (!cell || value === undefined) continue;
    cell.textContent = key === 'time' && typeof value === 'number' ? formatMs(value) : String(value);
    if (key === 'requests') cell.classList.toggle('zero', value === 0);
  }
}

export function samples(entries: Record<string, string>, target: string): string {
  return `
    <div class="samples" role="group" aria-label="Sample texts" data-target="${target}">
      <span class="samples-label">Try</span>
      ${Object.keys(entries).map(name => `<button type="button" class="pill" data-sample="${escapeHtml(name)}">${escapeHtml(name)}</button>`).join('')}
    </div>`;
}

export function wireSamples(root: HTMLElement, entries: Record<string, string>, onPick?: () => void): void {
  root.querySelectorAll<HTMLElement>('.samples').forEach(group => {
    const target = $<HTMLTextAreaElement>(`#${group.dataset.target}`, root);
    group.querySelectorAll<HTMLButtonElement>('[data-sample]').forEach(btn => {
      btn.addEventListener('click', () => {
        target.value = entries[btn.dataset.sample ?? ''] ?? '';
        target.dispatchEvent(new Event('input'));
        onPick?.();
      });
    });
  });
}

export function errorBox(message: string): string {
  return `<div class="notice notice-error" role="alert">${escapeHtml(message)}</div>`;
}

function isSetupProblem(error: unknown): boolean {
  if (error instanceof DOMException) return error.name === 'NotSupportedError' || error.name === 'NotAllowedError';
  return error instanceof Error && /not (available|supported)/i.test(error.message);
}

// Availability failures get a way forward, not just a dead end.
export function failure(error: unknown, context?: string): string {
  const link = isSetupProblem(error) ? ' <a href="#/setup">Open setup</a>' : '';
  return `<div class="notice notice-error" role="alert">${escapeHtml(explainError(error, context))}${link}</div>`;
}

// Disables the options this device cannot run, so nobody can pick a language that is going to fail.
export async function markSupported(select: HTMLSelectElement, check: (value: string) => Promise<Availability>, skip: string[] = []): Promise<void> {
  await Promise.all([...select.options].map(async option => {
    if (skip.includes(option.value)) return;
    option.textContent = option.textContent!.replace(/ \(not supported\)$/, '');
    const status = await check(option.value).catch(() => 'unavailable' as const);
    option.disabled = status === 'unavailable';
    if (option.disabled) option.textContent += ' (not supported)';
  }));
  if (select.selectedOptions[0]?.disabled) {
    const firstOk = [...select.options].find(o => !o.disabled);
    if (firstOk) select.value = firstOk.value;
  }
}

export function emptyState(message: string): string {
  return `<p class="empty">${escapeHtml(message)}</p>`;
}
