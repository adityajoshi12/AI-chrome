import './style.css';
import { StatusChecker } from './components/StatusChecker';
import { PromptDemo } from './components/PromptDemo';
import { SummarizerDemo } from './components/SummarizerDemo';
import { TranslatorDemo } from './components/TranslatorDemo';
import { WriterDemo } from './components/WriterDemo';
import { RewriterDemo } from './components/RewriterDemo';
import { createProgressContainer, initDownloadProgress } from './components/DownloadProgress';

type TabId = 'status' | 'prompt' | 'summarizer' | 'translator' | 'writer' | 'rewriter';

interface Tab {
  id: TabId;
  label: string;
  component: () => string;
  init?: () => void;
}

const tabs: Tab[] = [
  { id: 'status', label: 'API Status', component: StatusChecker, init: initStatusChecker },
  { id: 'prompt', label: 'Prompt API', component: PromptDemo, init: initPromptDemo },
  { id: 'summarizer', label: 'Summarizer', component: SummarizerDemo, init: initSummarizerDemo },
  { id: 'translator', label: 'Translator', component: TranslatorDemo, init: initTranslatorDemo },
  { id: 'writer', label: 'Writer', component: WriterDemo, init: initWriterDemo },
  { id: 'rewriter', label: 'Rewriter', component: RewriterDemo, init: initRewriterDemo },
];

let activeTab: TabId = 'status';

function render(): void {
  const app = document.querySelector<HTMLDivElement>('#app')!;

  app.innerHTML = `
    <header class="header">
      <h1>Chrome Built-in AI Demo</h1>
      <p>Explore Chrome's on-device AI capabilities powered by Gemini Nano</p>
    </header>

    <nav class="nav-tabs">
      ${tabs.map(tab => `
        <button
          class="nav-tab ${tab.id === activeTab ? 'active' : ''}"
          data-tab="${tab.id}"
        >
          ${tab.label}
        </button>
      `).join('')}
    </nav>

    <main id="content">
      ${tabs.find(t => t.id === activeTab)?.component() ?? ''}
    </main>

    ${createProgressContainer()}
  `;

  // Attach tab click handlers
  app.querySelectorAll('.nav-tab').forEach(btn => {
    btn.addEventListener('click', () => {
      activeTab = btn.getAttribute('data-tab') as TabId;
      render();
    });
  });

  // Initialize current tab's functionality
  const currentTab = tabs.find(t => t.id === activeTab);
  currentTab?.init?.();

  // Initialize download progress component
  initDownloadProgress();
}

// Tab initializers (imported from components)
function initStatusChecker(): void {
  import('./components/StatusChecker').then(m => m.init?.());
}

function initPromptDemo(): void {
  import('./components/PromptDemo').then(m => m.init?.());
}

function initSummarizerDemo(): void {
  import('./components/SummarizerDemo').then(m => m.init?.());
}

function initTranslatorDemo(): void {
  import('./components/TranslatorDemo').then(m => m.init?.());
}

function initWriterDemo(): void {
  import('./components/WriterDemo').then(m => m.init?.());
}

function initRewriterDemo(): void {
  import('./components/RewriterDemo').then(m => m.init?.());
}

// Start the app
render();
