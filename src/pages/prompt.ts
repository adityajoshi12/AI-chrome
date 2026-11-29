import { isAbort, languageName, prepare, SessionSlot, streamText, usable, type Status } from '../lib/ai';
import { $, escapeHtml, options, toast } from '../lib/dom';
import { renderMarkdown } from '../lib/markdown';
import { measured } from '../lib/network';
import { ICONS } from '../ui/icons';
import { codeCard, failure, markSupported, pageHeader, setStats, statsBar, wireCodeCards } from '../ui/parts';
import type { Page } from './page';

const MODES: readonly LanguageModelSamplingMode[] = ['most-predictable', 'predictable', 'balanced', 'creative', 'most-creative'];
const OUTPUT_LANGS = ['en', 'es', 'ja', 'de', 'fr', 'hi'] as const;
const SYSTEM = 'You are a friendly assistant for a DevFest audience. Answer in short paragraphs or bullet points.';
const STARTERS = [
  'Explain on-device AI to a 10 year old in three sentences.',
  'Give me three talk titles about built-in browser AI.',
  'Write a haiku about web apps that work offline.',
];

const CODE = `
const session = await LanguageModel.create({
  initialPrompts: [{ role: 'system', content: systemPrompt }],
  expectedInputs: [{ type: 'text', languages: ['en'] }],
  expectedOutputs: [{ type: 'text', languages: ['en'] }],
  samplingMode: 'balanced',
});

const stream = session.promptStreaming(question, { signal });
for await (const chunk of stream) output.textContent += chunk;

console.log(\`\${session.contextUsage} / \${session.contextWindow} tokens\`);
session.destroy();`;

interface Settings {
  system: string;
  lang: string;
  mode: LanguageModelSamplingMode;
  image: boolean;
}

function createOptions(s: Settings): LanguageModelCreateCoreOptions {
  return {
    expectedInputs: [{ type: 'text', languages: ['en', s.lang] }, ...(s.image ? [{ type: 'image' as const }] : [])],
    expectedOutputs: [{ type: 'text', languages: [s.lang] }],
    samplingMode: s.mode,
  };
}

export const promptPage: Page = {
  path: 'prompt',
  nav: 'Prompt API',
  icon: 'chat',
  group: 'APIs',
  async mount(root) {
    const slot = new SessionSlot<LanguageModel>();
    const status: Status = window.LanguageModel ? await window.LanguageModel.availability(createOptions({ system: '', lang: 'en', mode: 'balanced', image: false })) : 'missing';
    const imageStatus: Status = window.LanguageModel ? await window.LanguageModel.availability({ expectedInputs: [{ type: 'image' }] }).catch(() => 'unavailable' as const) : 'missing';
    let controller: AbortController | null = null;
    let image: File | null = null;

    root.innerHTML = `
      ${pageHeader({ kicker: 'Prompt API - LanguageModel', title: 'Chat with the on-device model', lede: 'A full chat session that streams tokens, tracks its context window and can be stopped mid-answer. Everything runs in this tab.', status, chips: ['Streaming', 'Context window', usable(imageStatus) ? 'Image input' : 'Text only here'] })}
      <div class="grid chat-layout">
        <div class="card chat">
          <div class="messages" id="messages" aria-live="polite" aria-busy="false">
            <div class="starter">
              <p>Ask anything. Try one of these:</p>
              ${STARTERS.map(s => `<button type="button" class="pill" data-starter="${escapeHtml(s)}">${escapeHtml(s)}</button>`).join('')}
            </div>
          </div>
          <div class="composer">
            <div class="attachment" id="attachment" hidden></div>
            <label class="sr-only" for="prompt-input">Message</label>
            <textarea id="prompt-input" rows="2" placeholder="Message the on-device model. Enter to send, Shift+Enter for a new line"></textarea>
            <div class="composer-bar">
              <label class="icon-btn" id="image-label" title="Attach an image" ${usable(imageStatus) ? '' : 'hidden'}>
                ${ICONS.image}<span class="sr-only">Attach an image</span>
                <input type="file" id="image-input" accept="image/*" class="sr-only">
              </label>
              <span class="hint" id="draft-cost"></span>
              <button class="btn ghost" id="stop" type="button" hidden>${ICONS.stop}Stop</button>
              <button class="btn primary" id="send" type="button">${ICONS.send}Send</button>
            </div>
          </div>
        </div>
        <aside class="card settings" aria-label="Session settings">
          <h2>Session</h2>
          <div class="meter-block">
            <div class="meter-head"><span>Context window</span><b id="ctx-label">no session</b></div>
            <div class="meter"><span id="ctx-bar"></span></div>
          </div>
          <label class="field-label" for="system">System prompt</label>
          <textarea id="system" rows="4">${escapeHtml(SYSTEM)}</textarea>
          <label class="field-label" for="lang">Output language</label>
          <select id="lang">${OUTPUT_LANGS.map(l => `<option value="${l}">${escapeHtml(languageName(l))}</option>`).join('')}</select>
          <p class="hint">The on-device model supports a few output languages. Ones this device cannot do are disabled.</p>
          <label class="field-label" for="mode">Sampling mode</label>
          <select id="mode">${options(MODES, 'balanced')}</select>
          <p class="hint" id="mode-note">Replaces the deprecated temperature and topK options.</p>
          <div class="row">
            <button class="btn" id="new-session" type="button">New session</button>
            <button class="btn ghost" id="destroy" type="button">destroy()</button>
          </div>
          ${statsBar('prompt-stats', '<div><dt>Context used</dt><dd data-stat="tokens">-</dd></div>')}
        </aside>
      </div>
      ${codeCard(CODE)}`;

    wireCodeCards(root);
    const messages = $('#messages', root);
    const input = $<HTMLTextAreaElement>('#prompt-input', root);
    const send = $<HTMLButtonElement>('#send', root);
    const stop = $<HTMLButtonElement>('#stop', root);
    const attachment = $('#attachment', root);
    const draftCost = $('#draft-cost', root);

    const imageReady = imageStatus === 'available';
    const imagePossible = usable(imageStatus);
    const settings = (): Settings => ({
      system: $<HTMLTextAreaElement>('#system', root).value.trim(),
      lang: $<HTMLSelectElement>('#lang', root).value,
      mode: $<HTMLSelectElement>('#mode', root).value as LanguageModelSamplingMode,
      image: imageReady || (imagePossible && image !== null),
    });

    function updateMeter(): void {
      const s = slot.current;
      const label = $('#ctx-label', root);
      const bar = $('#ctx-bar', root);
      if (!s) {
        label.textContent = 'no session';
        bar.style.width = '0%';
        return;
      }
      const pct = s.contextWindow ? Math.min(100, (s.contextUsage / s.contextWindow) * 100) : 0;
      label.textContent = `${s.contextUsage.toLocaleString()} / ${s.contextWindow.toLocaleString()} tokens`;
      bar.style.width = `${pct}%`;
      bar.dataset.level = pct > 85 ? 'high' : pct > 60 ? 'mid' : 'low';
      setStats('prompt-stats', { tokens: s.contextUsage });
    }

    function context(): string {
      const s = settings();
      return `${languageName(s.lang)} output${s.image ? ' with image input' : ''} from the Prompt API`;
    }

    async function session(): Promise<LanguageModel> {
      const s = settings();
      if (!window.LanguageModel) throw new Error('The Prompt API is not available in this browser.');
      const opts = createOptions(s);
      const fresh = await window.LanguageModel.availability(opts);
      if (fresh === 'unavailable') throw new DOMException(context(), 'NotSupportedError');
      return slot.get(JSON.stringify(s), async () => {
        const created = await prepare('on-device', fresh, monitor => window.LanguageModel!.create({
          ...opts, monitor, initialPrompts: s.system ? [{ role: 'system', content: s.system }] : [],
        }));
        created.addEventListener('contextoverflow', () => toast('Context window full: the oldest messages were dropped.', 'info'));
        const note = $('#mode-note', root);
        note.textContent = created.samplingMode === s.mode
          ? `Applied: samplingMode is "${created.samplingMode}".`
          : 'This browser ignored samplingMode, so the default sampling is used.';
        return created;
      });
    }

    function bubble(role: 'user' | 'assistant', html: string): HTMLElement {
      messages.querySelector('.starter')?.remove();
      const el = document.createElement('div');
      el.className = `msg msg-${role}`;
      el.innerHTML = `<div class="msg-role">${role === 'user' ? 'You' : 'Model'}</div><div class="msg-body prose">${html}</div>`;
      messages.append(el);
      messages.scrollTop = messages.scrollHeight;
      return $('.msg-body', el);
    }

    async function ask(text: string): Promise<void> {
      const prompt: LanguageModelPrompt = image
        ? [{ role: 'user', content: [{ type: 'text', value: text }, { type: 'image', value: image }] }]
        : text;
      bubble('user', `${image ? '<span class="chip">image attached</span> ' : ''}${escapeHtml(text)}`);
      const body = bubble('assistant', '<span class="typing" aria-label="Thinking"><i></i><i></i><i></i></span>');
      controller = new AbortController();
      send.hidden = true;
      stop.hidden = false;
      messages.setAttribute('aria-busy', 'true');
      try {
        const s = await session();
        updateMeter();
        const t = await measured(() => streamText(s.promptStreaming(prompt, { signal: controller!.signal }), full => {
          body.innerHTML = renderMarkdown(full);
          messages.scrollTop = messages.scrollHeight;
        }));
        setStats('prompt-stats', { time: t.ms, requests: t.requests });
        clearImage();
      } catch (error) {
        body.innerHTML += isAbort(error) ? '<p class="notice">Stopped.</p>' : failure(error, context());
      } finally {
        controller = null;
        send.hidden = false;
        stop.hidden = true;
        messages.setAttribute('aria-busy', 'false');
        updateMeter();
        input.focus();
      }
    }

    function submit(): void {
      const text = input.value.trim();
      if (!text || controller) return;
      input.value = '';
      draftCost.textContent = '';
      void ask(text);
    }

    function clearImage(): void {
      image = null;
      attachment.hidden = true;
      attachment.innerHTML = '';
    }

    let costTimer = 0;
    input.addEventListener('input', () => {
      clearTimeout(costTimer);
      costTimer = window.setTimeout(async () => {
        const s = slot.current;
        const text = input.value.trim();
        if (!s || !text) return void (draftCost.textContent = '');
        try {
          draftCost.textContent = `about ${Math.round(await s.measureContextUsage(text))} tokens`;
        } catch {
          draftCost.textContent = '';
        }
      }, 350);
    });
    input.addEventListener('keydown', e => {
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
        e.preventDefault();
        submit();
      }
    });
    send.addEventListener('click', submit);
    stop.addEventListener('click', () => controller?.abort());
    root.querySelectorAll<HTMLButtonElement>('[data-starter]').forEach(b => b.addEventListener('click', () => {
      input.value = b.dataset.starter ?? '';
      submit();
    }));

    $<HTMLInputElement>('#image-input', root).addEventListener('change', e => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (!file) return;
      if (!imageReady && slot.current) toast('Image input needs a new session, so the chat history will reset.', 'info');
      image = file;
      attachment.hidden = false;
      attachment.innerHTML = `<img alt="Attached image preview"><span>${escapeHtml(file.name)}</span><button type="button" class="icon-btn" aria-label="Remove image">&times;</button>`;
      const url = URL.createObjectURL(file);
      const img = $<HTMLImageElement>('img', attachment);
      img.onload = () => URL.revokeObjectURL(url);
      img.src = url;
      $('button', attachment).addEventListener('click', clearImage);
      input.focus();
    });

    if (usable(status)) {
      void markSupported($<HTMLSelectElement>('#lang', root), lang =>
        window.LanguageModel!.availability(createOptions({ system: '', lang, mode: 'balanced', image: false })));
    }

    const reset = (note: string) => {
      controller?.abort();
      slot.destroy();
      messages.innerHTML = `<p class="empty">${escapeHtml(note)}</p>`;
      updateMeter();
    };
    $('#new-session', root).addEventListener('click', () => reset('New session. Your settings apply to the next message.'));
    $('#destroy', root).addEventListener('click', () => reset('Session destroyed. Its memory is freed and the context is gone.'));

    return () => {
      controller?.abort();
      slot.destroy();
    };
  },
};
