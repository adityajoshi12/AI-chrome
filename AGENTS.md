# AGENTS.md

This file provides guidance to AI agents when working with code in this repository.

## Project Overview

- **Name**: build-in-chrome
- **Type**: Web Application (Demo/Showcase)
- **Primary Language**: TypeScript
- **Framework**: Vite (Vanilla TypeScript, no UI framework)
- **Description**: Demo application showcasing Chrome's built-in AI APIs (Gemini Nano) including Prompt, Summarizer, Translator, Writer, Rewriter, and Language Detector APIs.

## Architecture & Structure

```
build-in-chrome/
├── index.html              # Entry HTML
├── package.json            # Dependencies and scripts
├── tsconfig.json           # TypeScript configuration
├── vite.config.ts          # Vite build configuration
├── public/
│   └── chrome-ai.svg       # Favicon
└── src/
    ├── main.ts             # App entry point, tab navigation
    ├── style.css           # Global styles (dark theme)
    ├── components/         # UI components (one per API demo)
    │   ├── StatusChecker.ts
    │   ├── PromptDemo.ts
    │   ├── SummarizerDemo.ts
    │   ├── TranslatorDemo.ts
    │   ├── WriterDemo.ts
    │   └── RewriterDemo.ts
    ├── utils/
    │   └── ai-helpers.ts   # Shared utility functions
    └── types/
        └── chrome-ai.d.ts  # TypeScript definitions for Chrome AI APIs
```

**Pattern**: Each component exports a render function (returns HTML string) and an `init` function for event handlers.

## Technology Stack

### Frontend
- Vite 6.x for dev server and bundling
- TypeScript 5.x (strict mode)
- Vanilla DOM manipulation (no framework)
- CSS custom properties for theming

### Chrome AI APIs Used
- `LanguageModel` (Prompt API) - Chat with Gemini Nano
- `Summarizer` - Text summarization
- `Translator` - Language translation
- `LanguageDetector` - Language detection
- `Writer` - Content generation
- `Rewriter` - Text rewriting

## Development Guidelines

### Code Style & Conventions
- Use TypeScript strict mode
- Prefer `const` over `let`, avoid `var`
- Use async/await for all async operations
- Escape user input before rendering (use `escapeHtml` utility)
- Destroy AI sessions when done to free resources

### Component Pattern
```typescript
// Each component follows this pattern:
export function ComponentName(): string {
  return `<div>...</div>`;  // HTML template
}

export async function init(): Promise<void> {
  // DOM queries and event listeners
}
```

### Error Handling
- Always wrap AI API calls in try/catch
- Show user-friendly error messages
- Check API availability before use

## Quick Reference

### Common Commands
- **Install**: `npm install`
- **Dev**: `npm run dev` (starts on http://localhost:3000)
- **Build**: `npm run build`
- **Preview**: `npm run preview`

### Browser Requirements
- Chrome 138+ (or Chrome Canary/Dev for testing)
- Enable flags:
  - `chrome://flags/#optimization-guide-on-device-model`
  - `chrome://flags/#prompt-api-for-gemini-nano`
- 22GB+ free storage, 4GB+ VRAM (or 16GB RAM)

### Adding a New API Demo
1. Create `src/components/NewDemo.ts` following the component pattern
2. Add tab entry in `src/main.ts` (tabs array)
3. Add TypeScript definitions in `src/types/chrome-ai.d.ts` if needed

## Notes & Context

- Chrome AI APIs run **on-device** using Gemini Nano - no data sent to external servers
- Model downloads automatically on first use (~22GB storage required)
- Streaming responses are used throughout for better UX
- The app uses a dark theme matching Chrome DevTools aesthetic
- please note one thing if you fail to connect to npm registry or public internet call the function `proxy` present in the zshrc file.
