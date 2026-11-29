# Built-in AI Playground

Live demos of the browser's built-in AI APIs, running a small model on your own device. Works in Chrome and Edge. No API keys, no server, no bill.

**Live site:** https://adityajoshi12.github.io/AI-chrome/

| Page | APIs | What it shows |
|---|---|---|
| Pipeline | `LanguageDetector`, `Translator`, `Summarizer` | Detect, translate and summarize any review, with a live network-request counter |
| Prompt API | `LanguageModel` | Streaming chat, Stop button, context window meter, `samplingMode`, image input |
| Structured output | `LanguageModel` + `responseConstraint` | Prose to typed JSON with a JSON Schema, each run on a `clone()` |
| Summarizer | `Summarizer` | Types, lengths, formats, `preference`, input quota meter |
| Translator | `Translator`, `LanguageDetector` | Auto-detect, pair availability, why output must stay untrusted |
| Writing tools | `Writer`, `Rewriter`, `Proofreader` | Drafting, tone changes and inline corrections |
| Setup | all | Availability of every API and one-click model pre-download |

## Try it

1. Open the site in a desktop browser with built-in AI, on a device that meets its hardware requirements (see the table below).
2. Go to **Setup** and click **Prepare everything**. Models download once per device.
3. Run the **Pipeline**, then turn off Wi-Fi and run it again.

| | Chrome | Edge |
|---|---|---|
| Requirements | [developer.chrome.com/docs/ai/get-started](https://developer.chrome.com/docs/ai/get-started) | [Prompt API docs](https://learn.microsoft.com/en-us/microsoft-edge/web-platform/prompt-api): Edge 158 or later (159 on Linux), 20 GB free disk, 3 GB VRAM |
| Model state | `chrome://on-device-internals` | `edge://on-device-internals` (device performance class Medium or greater) |
| If an API is missing | enable `chrome://flags/#optimization-guide-on-device-model` and `chrome://flags/#prompt-api-for-gemini-nano`, restart | open `edge://flags`, search for "Prompt API", set it to Enabled, restart |

The on-device model is the browser's own: Chrome runs Gemini Nano, Edge runs a Microsoft model. The site does not depend on which one. It only checks `availability()`, so any API a browser does not ship shows as missing on **Setup**. I have not tested every page on Edge.

## Run locally

```bash
npm install
npm run dev      # http://localhost:3000/AI-chrome/
npm run build    # type-check and build to dist/
```

Pushing to `main` deploys to GitHub Pages through `.github/workflows/deploy.yml`.

## Current API shape

The code follows the WebML community group specs. Recent changes it already handles:

| Old | Now |
|---|---|
| `session.inputUsage` / `inputQuota` (Prompt API) | `session.contextUsage` / `contextWindow` |
| `session.measureInputUsage()` (Prompt API) | `session.measureContextUsage()` |
| `quotaoverflow` event | `contextoverflow` event |
| `temperature` / `topK` on web pages | `samplingMode` (`most-predictable` ... `most-creative`) |
| No language hints | `expectedInputs` / `expectedOutputs`, `expectedInputLanguages` / `outputLanguage` |
