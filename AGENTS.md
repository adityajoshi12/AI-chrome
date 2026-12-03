# AGENTS.md

Guidance for AI agents working in this repository.

## Project

Live demo site for the browser's built-in AI APIs (on device, Chrome and Edge), used on stage in the talk
*No Cloud, No Keys, No Bills*. Deployed to GitHub Pages: https://adityajoshi12.github.io/AI-chrome/ (the repo and URL keep the `AI-chrome` name so existing links and QR codes keep working).

- Vite 6 + TypeScript (strict), vanilla DOM, no UI framework.
- Hash routing (`#/prompt`, `#/translate`, ...) so deep links work on GitHub Pages.

## Structure

```
src/
├── main.ts              # App shell, sidebar, hash router, theme, online/offline pill
├── style.css            # Tokens (light + dark), shell, hero; imports styles/*.css
├── styles/              # controls.css, features.css, pages.css
├── types/built-in-ai.d.ts # Types written from the WebML spec IDL (index.bs)
├── lib/
│   ├── ai.ts            # API registry, availability, prepare() download panel, SessionSlot, errors, detectLanguage
│   ├── browser.ts       # Per-browser details (Chrome, Edge): requirements link, on-device page, flags, label from the user agent
│   ├── dom.ts           # escapeHtml, $, toast, copyText, setBusy
│   ├── markdown.ts      # Escape-first mini Markdown for model output
│   └── network.ts       # NetworkMeter / measured(): counts requests during a run
├── ui/
│   ├── parts.ts         # pageHeader, codeCard, statsBar, samples, failure()
│   ├── task.ts          # Generic streaming task (Summarizer, Writer, Rewriter share it)
│   └── icons.ts         # Inline SVG icons
└── pages/               # One module per route, each exports a Page { path, nav, icon, group, mount }
    ├── pipeline.ts      # Home: LanguageDetector -> Translator -> Summarizer
    ├── prompt.ts        # Chat: streaming, Stop, context meter, samplingMode, image input
    ├── structured.ts    # responseConstraint + JSON Schema, runs on base.clone()
    ├── summarize.ts     # Config over ui/task.ts
    ├── translate.ts     # Auto-detect, pair availability, untrusted-HTML sample
    ├── writing.ts       # Writer + Rewriter (ui/task.ts) + Proofreader
    └── setup.ts         # Diagnostics, "Prepare everything" model pre-download
```

`mount(root)` renders the page and returns a cleanup that aborts streams and calls `destroy()` on every session.
The router runs it on every route change.

## API rules (check the specs, not memory)

Specs: https://github.com/webmachinelearning/{prompt-api,translation-api,writing-assistance-apis,proofreader-api} (`index.bs` holds the IDL).

- Prompt API uses `contextUsage`, `contextWindow`, `measureContextUsage()` and the `contextoverflow` event.
  `inputUsage` / `inputQuota` / `measureInputUsage()` on `LanguageModel` are deprecated and extension-only.
- Translator, LanguageDetector, Summarizer, Writer and Rewriter still use `inputQuota` and `measureInputUsage()`.
- `temperature`, `topK` and `LanguageModel.params()` are deprecated and ignored on web pages. Use `samplingMode`
  and check `session.samplingMode` to see whether the browser applied it.
- Always declare languages: `expectedInputs` / `expectedOutputs` for the Prompt API, `expectedInputLanguages` /
  `outputLanguage` for the task APIs.
- Check `availability()` first. A first download needs a user click, so `create()` must run from a click handler.
  Start every download inside that click without awaiting first: the activation expires during a long download.
- Language support is limited and differs per API and per browser (the Prompt API outputs only a few languages, Chrome's Translator
  has no Gujarati). Never offer a language without probing it: `markSupported()` disables unsupported options, and
  `failure(error, context)` names the language or option in "not supported" errors.
- Streaming chunks are deltas: append them.
- Download progress: `downloadprogress` reports `loaded` as a 0-1 fraction and may never fire, so `prepare()` shows the
  bar indeterminate until bytes arrive, then a percentage, then "loading into memory" after 100%. Parallel downloads
  share one bar averaged over the batch; finished ones count as 100% until the batch ends so it never moves backwards.
- Model output is untrusted: use `textContent` or `renderMarkdown()` (escapes first). Never raw `innerHTML`.

## Conventions

- Keep user-facing copy browser-neutral: say "the browser" and "the on-device model", not Chrome or Gemini Nano.
  Anything browser-specific (flags, internals pages, requirement links, version label) lives in `lib/browser.ts`.
- Keep the site free of external requests (no web fonts, CDNs or analytics). The pipeline page shows a live
  "network requests" count, and the talk relies on it being 0.
- New task-style API: add a `TaskConfig` and reuse `ui/task.ts` instead of copying a page.
- Errors go through `failure(error)`, which explains DOMException names and links to Setup when the cause is availability.
- Files stay under 600 lines. Minimal comments: only for a non-obvious why.

## Commands

- `npm install`, `npm run dev` (http://localhost:3000/AI-chrome/), `npm run build` (`tsc && vite build`), `npm run preview`
- Do not commit `package-lock.json`: local installs resolve from an internal registry that GitHub Actions cannot reach.
- If npm or the public internet is unreachable, run the `proxy` function from `~/.zshrc`.

## Browser setup

The checklist on the Setup page is generated from `lib/browser.ts`. Add a browser by adding one entry there.

- Chrome: https://developer.chrome.com/docs/ai/get-started, `chrome://on-device-internals`,
  flags `chrome://flags/#optimization-guide-on-device-model` and `chrome://flags/#prompt-api-for-gemini-nano`.
- Edge: https://learn.microsoft.com/en-us/microsoft-edge/web-platform/prompt-api (Edge 158+, 159+ on Linux),
  `edge://on-device-internals`, `edge://flags` then search "Prompt API" and set Enabled.
- Writer, Rewriter and Proofreader may need an origin trial token or a flag, depending on the browser version.
