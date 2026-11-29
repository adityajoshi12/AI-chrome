import { APIS, explainError, languageName, prepare, probe, statusBadge, usable, type ApiInfo, type Status } from '../lib/ai';
import { BROWSERS, browserLabel } from '../lib/browser';
import { $, copyText, escapeHtml, setBusy, toast } from '../lib/dom';
import { pageHeader } from '../ui/parts';
import type { Page } from './page';
import { REVIEWS } from './samples';

const DEMO_SOURCES = Object.keys(REVIEWS);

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

const code = (text: string) => `<code>${escapeHtml(text)}</code>`;
const copyButton = (text: string) => `<button class="link" type="button" data-copy="${escapeHtml(text)}">Copy</button>`;

function checklistItems(): string[] {
  return [
    `Use a desktop browser with built-in AI on a device that meets the hardware requirements: ${BROWSERS.map(b => `<a href="${b.requirementsUrl}" target="_blank" rel="noopener">${b.name}</a>`).join(' or ')}.`,
    `Open the on-device page to see the model state. ${BROWSERS.map(b => `${b.name}: ${code(b.internalsUrl)} ${copyButton(b.internalsUrl)}`).join(' &middot; ')}`,
    `If an API is missing, enable the flags and restart. ${BROWSERS.map(b => `${b.name}: ${b.flags.map(code).join(' and ')}${b.flagHint ? ` (${escapeHtml(b.flagHint)})` : ''}`).join(' &middot; ')}`,
    'Click <b>Prepare everything</b> once. The first download needs a click, so it cannot start on its own.',
  ];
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
    const current = new Map<ApiInfo['key'], Status>(APIS.map((api, i) => [api.key, statuses[i]!]));
    const packs = window.Translator
      ? (await Promise.all(DEMO_SOURCES.map(async lang => [lang, await window.Translator!.availability({ sourceLanguage: lang, targetLanguage: 'en' }).catch(() => 'unavailable' as const)] as const)))
          .filter(([, status]) => usable(status))
      : [];

    root.innerHTML = `
      ${pageHeader({ kicker: 'Setup and diagnostics', title: 'Is this browser ready?', lede: 'Every API reports one of four states. Prepare the models before a demo so nothing downloads on stage.', chips: [`${ready} of ${APIS.length} ready`] })}
      <div class="grid env">
        <div class="tile"><span>Browser</span><b>${escapeHtml(browserLabel())}</b></div>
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
        <p class="hint">${packs.length ? `"Prepare everything" also downloads the ${packs.map(([lang]) => languageName(lang)).join(', ')} to English language packs used by the samples.` : 'Language packs for the samples appear here when the Translator API is available.'}</p>
      </div>
      <div class="grid two">
        <div class="card">
          <h2>Checklist</h2>
          <ol class="checklist">
            ${checklistItems().map(item => `<li>${item}</li>`).join('')}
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
      const status = await probe(api);
      current.set(key, status);
      $(`tr[data-api="${key}"]`, root).outerHTML = row(api, status);
      wire();
    };

    // No await before create(): a first download needs the click's user activation, which expires
    // during a long download, so every download has to start inside the same click.
    function warm(key: ApiInfo['key']): Promise<void> {
      const api = APIS.find(a => a.key === key)!;
      return prepare(api.name, current.get(key) ?? 'downloadable', WARMERS[key]).then(model => model.destroy());
    }

    function warmPack(sourceLanguage: string, status: Status): Promise<void> {
      return prepare(`${languageName(sourceLanguage)} translation`, status, monitor => window.Translator!.create({ sourceLanguage, targetLanguage: 'en', monitor }))
        .then(model => model.destroy());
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
      const jobs = [
        ...APIS.filter(api => usable(current.get(api.key))).map(api => ({ name: api.name, run: warm(api.key) })),
        ...packs.map(([lang, status]) => ({ name: `${languageName(lang)} pack`, run: warmPack(lang, status) })),
      ];
      const results = await Promise.allSettled(jobs.map(job => job.run));
      const failed = jobs.filter((_, i) => results[i]!.status === 'rejected').map(job => job.name);
      await Promise.all(APIS.map(api => refresh(api.key)));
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
