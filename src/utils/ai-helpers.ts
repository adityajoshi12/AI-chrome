import type { AIAvailability } from '../types/chrome-ai';

/**
 * Check if a Chrome AI API is available
 */
export function isAPIAvailable(apiName: string): boolean {
  return typeof window !== 'undefined' && apiName in window;
}

/**
 * Get human-readable status for availability
 */
export function getAvailabilityLabel(availability: AIAvailability): string {
  const labels: Record<AIAvailability, string> = {
    available: 'Ready to use',
    downloadable: 'Download required',
    downloading: 'Downloading model...',
    unavailable: 'Not available',
  };
  return labels[availability] ?? 'Unknown';
}

/**
 * Get CSS class for availability status
 */
export function getAvailabilityClass(availability: AIAvailability): string {
  const classes: Record<AIAvailability, string> = {
    available: 'status-available',
    downloadable: 'status-downloadable',
    downloading: 'status-downloading',
    unavailable: 'status-unavailable',
  };
  return classes[availability] ?? '';
}

/**
 * Check all Chrome AI APIs and their availability
 */
export async function checkAllAPIs(): Promise<Record<string, { exists: boolean; availability?: AIAvailability }>> {
  const results: Record<string, { exists: boolean; availability?: AIAvailability }> = {};

  // Check each API individually with proper typing
  const apiChecks: Array<{ name: string; check: () => Promise<AIAvailability> | null }> = [
    {
      name: 'LanguageModel',
      check: () => window.LanguageModel?.availability() ?? null,
    },
    {
      name: 'Summarizer',
      check: () => window.Summarizer?.availability() ?? null,
    },
    {
      name: 'Translator',
      check: () => window.Translator?.availability({ sourceLanguage: 'en', targetLanguage: 'es' }) ?? null,
    },
    {
      name: 'LanguageDetector',
      check: () => window.LanguageDetector?.availability() ?? null,
    },
    {
      name: 'Writer',
      check: () => window.Writer?.availability() ?? null,
    },
    {
      name: 'Rewriter',
      check: () => window.Rewriter?.availability() ?? null,
    },
  ];

  for (const { name, check } of apiChecks) {
    try {
      const result = check();
      if (result === null) {
        results[name] = { exists: false };
      } else {
        const availability = await result;
        results[name] = { exists: true, availability };
      }
    } catch {
      results[name] = { exists: true, availability: 'unavailable' };
    }
  }

  return results;
}

/**
 * Create an abort controller with timeout
 */
export function createTimeoutController(timeoutMs: number = 30000): AbortController {
  const controller = new AbortController();
  setTimeout(() => controller.abort(), timeoutMs);
  return controller;
}

/**
 * Escape HTML to prevent XSS
 */
export function escapeHtml(text: string): string {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

/**
 * Simple markdown to HTML converter (for AI responses)
 */
export function markdownToHtml(text: string): string {
  return escapeHtml(text)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>')
    .replace(/`(.+?)`/g, '<code>$1</code>')
    .replace(/\n/g, '<br>');
}
