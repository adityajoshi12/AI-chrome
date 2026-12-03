import './style.css';
import { APIS, probe, STATUS, type ApiKey, type Status } from './lib/ai';
import { $, escapeHtml } from './lib/dom';
import type { Cleanup, Page } from './pages/page';
import { pipelinePage } from './pages/pipeline';
import { promptPage } from './pages/prompt';
import { setupPage } from './pages/setup';
import { structuredPage } from './pages/structured';
import { summarizePage } from './pages/summarize';
import { translatePage } from './pages/translate';
import { writingPage } from './pages/writing';
import { ICONS } from './ui/icons';

const PAGES: Page[] = [pipelinePage, promptPage, structuredPage, summarizePage, translatePage, writingPage, setupPage];
const PAGE_API: Partial<Record<string, ApiKey>> = { prompt: 'LanguageModel', structured: 'LanguageModel', summarize: 'Summarizer', translate: 'Translator', writing: 'Writer' };
const REPO = 'https://github.com/adityajoshi12/AI-chrome';

let cleanup: Cleanup | void;

function shell(): string {
  const groups = [...new Set(PAGES.map(p => p.group))];
  return `
    <a class="skip" href="#main">Skip to content</a>
    <div class="app">
      <aside class="sidebar" id="sidebar">
        <a class="brand" href="#/">
          <span class="brand-mark" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
          <span><b>Built-in AI</b><small>Browser playground</small></span>
        </a>
        <nav aria-label="Demos">
          ${groups.map(g => `
            <p class="nav-group">${g}</p>
            <ul>${PAGES.filter(p => p.group === g).map(p => `
              <li><a href="#/${p.path}" data-path="${p.path}">${ICONS[p.icon]}<span>${escapeHtml(p.nav)}</span>${PAGE_API[p.path] ? `<i class="nav-dot" data-api="${PAGE_API[p.path]}" aria-hidden="true"></i>` : ''}</a></li>`).join('')}
            </ul>`).join('')}
        </nav>
        <div class="sidebar-foot">
          <p>Runs on this device. No API keys, no server.</p>
          <a href="${REPO}" target="_blank" rel="noopener">${ICONS.github}Source on GitHub</a>
        </div>
      </aside>
      <div class="main-col">
        <header class="topbar">
          <button class="icon-btn menu-btn" id="menu" type="button" aria-label="Open navigation" aria-expanded="false" aria-controls="sidebar">${ICONS.menu}</button>
          <span class="net" id="net" role="status"></span>
          <button class="icon-btn" id="theme" type="button" aria-label="Toggle dark mode"></button>
        </header>
        <main id="main" tabindex="-1"></main>
        <footer class="foot">Built for the talk <i>No Cloud, No Keys, No Bills</i>. Demo code, not production code.</footer>
      </div>
    </div>
    <div class="prepare" id="prepare">
      <span class="spinner" aria-hidden="true"></span>
      <div>
        <div class="prepare-head"><p class="prepare-label" role="status" aria-live="polite"></p><span class="prepare-pct" aria-hidden="true"></span></div>
        <div class="prepare-bar" role="progressbar" aria-label="Model download" aria-valuemin="0" aria-valuemax="100"><span></span></div>
      </div>
    </div>
    <div class="toasts" id="toasts"></div>`;
}

function currentPath(): string {
  return location.hash.replace(/^#\/?/, '').split('?')[0] ?? '';
}

async function route(): Promise<void> {
  const page = PAGES.find(p => p.path === currentPath()) ?? pipelinePage;
  const main = $('#main');
  cleanup?.();
  cleanup = undefined;
  document.querySelectorAll<HTMLAnchorElement>('nav a').forEach(a => {
    if (a.dataset.path === page.path) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
  document.title = `${page.nav} - Built-in AI`;
  closeMenu();
  main.innerHTML = '<div class="loading"><span class="spinner"></span>Checking availability</div>';
  try {
    cleanup = await page.mount(main);
  } catch (error) {
    main.innerHTML = `<div class="notice notice-error" role="alert">This page failed to load: ${escapeHtml(error instanceof Error ? error.message : String(error))}</div>`;
  }
  main.querySelector<HTMLElement>('h1')?.focus({ preventScroll: true });
  window.scrollTo({ top: 0 });
}

function closeMenu(): void {
  document.body.classList.remove('menu-open');
  document.getElementById('menu')?.setAttribute('aria-expanded', 'false');
}

function setupMenu(): void {
  const btn = $<HTMLButtonElement>('#menu');
  btn.addEventListener('click', () => {
    const open = document.body.classList.toggle('menu-open');
    btn.setAttribute('aria-expanded', String(open));
  });
  document.addEventListener('keydown', e => e.key === 'Escape' && closeMenu());
}

function setupTheme(): void {
  const btn = $<HTMLButtonElement>('#theme');
  const apply = (theme: string) => {
    document.documentElement.dataset.theme = theme;
    btn.innerHTML = theme === 'dark' ? ICONS.sun : ICONS.moon;
    btn.setAttribute('aria-label', theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode');
  };
  const saved = localStorage.getItem('theme');
  apply(saved ?? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));
  btn.addEventListener('click', () => {
    const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    localStorage.setItem('theme', next);
    apply(next);
  });
}

function setupNetwork(): void {
  const pill = $('#net');
  const update = () => {
    const online = navigator.onLine;
    pill.className = `net ${online ? 'online' : 'offline'}`;
    pill.innerHTML = online ? `${ICONS.wifi}<span>Online</span>` : `${ICONS.wifiOff}<span>Offline, still running</span>`;
  };
  window.addEventListener('online', update);
  window.addEventListener('offline', update);
  update();
}

async function paintNavStatus(): Promise<void> {
  const results = await Promise.all(APIS.map(async api => [api.key, await probe(api)] as const));
  const byKey = new Map<ApiKey, Status>(results);
  document.querySelectorAll<HTMLElement>('.nav-dot').forEach(dot => {
    const status = byKey.get(dot.dataset.api as ApiKey) ?? 'missing';
    dot.dataset.tone = STATUS[status].tone;
    dot.parentElement?.setAttribute('title', STATUS[status].label);
  });
}

$('#app').innerHTML = shell();
setupTheme();
setupMenu();
setupNetwork();
window.addEventListener('hashchange', () => void route());
void route();
void paintNavStatus();
