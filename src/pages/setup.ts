import { APIS, explainError, languageName, prepare, probe, statusBadge, type ApiInfo, type Status } from '../lib/ai';
import { $, copyText, escapeHtml, setBusy, toast } from '../lib/dom';
import { pageHeader } from '../ui/parts';
import type { Page } from './page';

const DEMO_SOURCES = ['gu', 'hi', 'fr', 'es', 'ja', 'de'];

// One create() per API with the options the demo pages use, so every model is on disk before the talk.
const WARMERS: Record<ApiInfo['key'], (monitor: CreateMonitorCallback) => Promise<DestroyableModel>> = {
  LanguageModel: monitor => window.LanguageModel!.create({ monitor, expectedInputs: [{ type: 'text', languages: ['en'] }], expectedOutputs: [{ type: 'text', languages: ['en'] }] }),
  Summarizer: monitor => window.Summarizer!.create({ monitor, expectedInputLanguages: ['en'], outputLanguage: 'en' }),
  Translator: monitor => window.Translator!.create({ monitor, sourceLanguage: 'en', targetLanguage: 'es' }),
  LanguageDetector: monitor => window.LanguageDetector!.create({ monitor }),
  Writer: monitor => window.Writer!.create({ monitor, expectedInputLanguages: ['en'], outputLanguage: 'en' }),
  Rewriter: monitor => window.Rewriter!.create({ monitor, expectedInputLanguages: ['en'], outputLanguage: 'en' }),
  Proofreader: monitor => window.Proofreader!.create({ monitor, expectedInputLanguages: ['en'] }),
};

function chromeVersion(): string {
  const match = /Chrome\/(\d+)/.exec(navigator.userAgent);
  return match ? `Chrome ${match[1]}` : 'Not Chrome';
}

function row(api: ApiInfo, status: Status): string {
  const canPrepare = status === 'downloadable' || status === 'downloading' || status === 'available';
  return `
    <tr data-api="${api.key}">
      <th scope="row"><b>${escapeHtml(api.name)}</b><code>${api.key}</code></th>
      <td>${escapeHtml(api.job)}</td>
      <td class="status-cell">${statusBadge(status)}</td>
      <td><button class="btn small" type="button" data-prepare="${api.key}" ${canPrepare ? '' : 'disabled'}>${status === 'available' ? 'Test' : 'Prepare'}</button></td>
    </tr>`;
}

export const setupPage: Page = {
  path: 'setup',
  nav: 'Setup',
  icon: 'gauge',
  group: 'Setup',
  async mount(root) {
    const statuses = await Promise.all(APIS.map(probe));
    const ready = statuses.filter(s => s === 'available').length;

    root.innerHTML = `
      ${pageHeader({ kicker: 'Setup and diagnostics', title: 'Is this browser ready?', lede: 'Every API reports one of four states. Prepare the models before a demo so nothing downloads on stage.', chips: [`${ready} of ${APIS.length} ready`] })}
      <div class="grid env">
        <div class="tile"><span>Browser</span><b>${escapeHtml(chromeVersion())}</b></div>
        <div class="tile"><span>Network</span><b id="env-net">${navigator.onLine ? 'Online' : 'Offline'}</b></div>
        <div class="tile"><span>CPU cores</span><b>${navigator.hardwareConcurrency || 'unknown'}</b></div>
        <div class="tile"><span>Secure context</span><b>${window.isSecureContext ? 'Yes' : 'No (APIs need HTTPS)'}</b></div>
      </div>
      <div class="card">
        <div class="card-head">
          <h2>Built-in AI APIs</h2>
          <button class="btn primary" id="prepare-all" type="button">Prepare everything for the demo</button>
        </div>
        <div class="table-wrap">
          <table class="api-table">
            <thead><tr><th scope="col">API</th><th scope="col">What it does</th><th scope="col">Status</th><th scope="col"><span class="sr-only">Action</span></th></tr></thead>
            <tbody>${APIS.map((api, i) => row(api, statuses[i]!)).join('')}</tbody>
          </table>
        </div>
        <p class="hint">"Prepare everything" also downloads the ${DEMO_SOURCES.map(languageName).join(', ')} to English language packs used by the samples.</p>
      </div>
      <div class="grid two">
        <div class="card">
          <h2>Checklist</h2>
          <ol class="checklist">
            <li>Use desktop Chrome on a device that meets <a href="https://developer.chrome.com/docs/ai/get-started" target="_blank" rel="noopener">Chrome's hardware requirements</a>.</li>
            <li>Open <code>chrome://on-device-internals</code> to see the model state. <button class="link" type="button" data-copy="chrome://on-device-internals">Copy</button></li>
            <li>If an API is missing, enable <code>chrome://flags/#optimization-guide-on-device-model</code> and <code>chrome://flags/#prompt-api-for-gemini-nano</code>, then restart Chrome.</li>
            <li>Click <b>Prepare everything</b> once. The first download needs a click, so it cannot start on its own.</li>
          </ol>
        </div>
        <div class="card">
          <h2>The four states</h2>
          <dl class="states">
            <div><dt>${statusBadge('available')}</dt><dd>On the device. Calls run instantly.</dd></div>
            <div><dt>${statusBadge('downloadable')}</dt><dd>Supported. The first create() downloads it.</dd></div>
            <div><dt>${statusBadge('downloading')}</dt><dd>A download is in progress.</dd></div>
            <div><dt>${statusBadge('unavailable')}</dt><dd>Not on this device or with these options. Hide the feature or fall back.</dd></div>
          </dl>
        </div>
      </div>`;

    const refresh = async (key: ApiInfo['key']) => {
      const api = APIS.find(a => a.key === key)!;
      $(`tr[data-api="${key}"]`, root).outerHTML = row(api, await probe(api));
      wire();
    };

    async function warm(key: ApiInfo['key']): Promise<void> {
      const api = APIS.find(a => a.key === key)!;
      const model = await prepare(api.name, await probe(api), WARMERS[key]);
      model.destroy();
    }

    async function warmLanguagePacks(): Promise<void> {
      if (!window.Translator) return;
      for (const sourceLanguage of DEMO_SOURCES) {
        const pair = { sourceLanguage, targetLanguage: 'en' };
        const status = await window.Translator.availability(pair);
        if (status === 'unavailable') continue;
        const model = await prepare(`${languageName(sourceLanguage)} translation`, status, monitor => window.Translator!.create({ ...pair, monitor }));
        model.destroy();
      }
    }

    function wire(): void {
      root.querySelectorAll<HTMLButtonElement>('[data-prepare]').forEach(btn => {
        btn.onclick = async () => {
          const key = btn.dataset.prepare as ApiInfo['key'];
          setBusy(btn, true, 'Preparing');
          try {
            await warm(key);
            toast(`${APIS.find(a => a.key === key)!.name} is ready`, 'success');
          } catch (error) {
            toast(explainError(error), 'error');
          } finally {
            await refresh(key);
          }
        };
      });
    }
    wire();

    root.querySelectorAll<HTMLButtonElement>('[data-copy]').forEach(b => b.addEventListener('click', () => void copyText(b.dataset.copy ?? '')));

    const all = $<HTMLButtonElement>('#prepare-all', root);
    all.addEventListener('click', async () => {
      setBusy(all, true, 'Preparing models');
      const failed: string[] = [];
      for (const [i, api] of APIS.entries()) {
        if (statuses[i] === 'unavailable' || statuses[i] === 'missing') continue;
        try {
          await warm(api.key);
        } catch {
          failed.push(api.name);
        }
        await refresh(api.key);
      }
      try {
        await warmLanguagePacks();
      } catch {
        failed.push('language packs');
      }
      setBusy(all, false);
      toast(failed.length ? `Ready, except: ${failed.join(', ')}` : 'Everything is ready. You can go offline now.', failed.length ? 'error' : 'success');
    });

    const net = () => ($('#env-net', root).textContent = navigator.onLine ? 'Online' : 'Offline');
    window.addEventListener('online', net);
    window.addEventListener('offline', net);
    return () => {
      window.removeEventListener('online', net);
      window.removeEventListener('offline', net);
    };
  },
};
