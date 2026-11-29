export interface BrowserGuide {
  name: string;
  requirementsUrl: string;
  internalsUrl: string;
  flags: string[];
  flagHint?: string;
}

export const BROWSERS: BrowserGuide[] = [
  {
    name: 'Chrome',
    requirementsUrl: 'https://developer.chrome.com/docs/ai/get-started',
    internalsUrl: 'chrome://on-device-internals',
    flags: ['chrome://flags/#optimization-guide-on-device-model', 'chrome://flags/#prompt-api-for-gemini-nano'],
  },
  {
    name: 'Edge',
    requirementsUrl: 'https://learn.microsoft.com/en-us/microsoft-edge/web-platform/prompt-api',
    internalsUrl: 'edge://on-device-internals',
    flags: ['edge://flags'],
    flagHint: 'search for "Prompt API" and set it to Enabled',
  },
];

export function browserLabel(userAgent: string = navigator.userAgent): string {
  const edge = /Edg\/(\d+)/.exec(userAgent);
  if (edge) return `Edge ${edge[1]}`;
  const chrome = /Chrome\/(\d+)/.exec(userAgent);
  return chrome ? `Chrome ${chrome[1]}` : 'Other browser';
}
