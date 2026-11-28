# Chrome Built-in AI Playground

Live demos of Chrome's built-in AI APIs, running Gemini Nano on your own device. No API keys, no server, no bill.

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

1. Open the site in desktop Chrome on a device that meets [Chrome's hardware requirements](https://developer.chrome.com/docs/ai/get-started).
2. Go to **Setup** and click **Prepare everything**. Models download once per device.
3. Run the **Pipeline**, then turn off Wi-Fi and run it again.

If an API shows as missing, enable `chrome://flags/#optimization-guide-on-device-model` and
`chrome://flags/#prompt-api-for-gemini-nano`, restart Chrome, and check `chrome://on-device-internals`.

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
