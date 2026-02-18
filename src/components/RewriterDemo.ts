import type { Rewriter, RewriterTone, RewriterLength, RewriterFormat } from '../types/chrome-ai';
import { escapeHtml } from '../utils/ai-helpers';
import { createDownloadMonitor, showDownloadStarting, markDownloadComplete } from './DownloadProgress';

let rewriter: Rewriter | null = null;

export function RewriterDemo(): string {
  return `
    <div class="card">
      <div class="card-header">
        <h2 class="card-title">Rewriter API</h2>
        <span class="status-badge" id="rewriter-status">Checking...</span>
      </div>
      <p class="card-description">
        Revise and restructure existing text. Adjust tone, length, or format
        while preserving the original meaning.
      </p>

      <div class="options-row">
        <div class="form-group">
          <label class="form-label">Tone</label>
          <select class="form-select" id="rewriter-tone">
            <option value="as-is" selected>Keep Original</option>
            <option value="more-formal">More Formal</option>
            <option value="more-casual">More Casual</option>
          </select>
        </div>
        <div class="form-group">
          <label class="form-label">Length</label>
          <select class="form-select" id="rewriter-length">
            <option value="as-is" selected>Keep Original</option>
            <option value="shorter">Shorter</option>
            <option value="longer">Longer</option>
          </select>
        </div>
        <div class="form-group">
          <label class="form-label">Format</label>
          <select class="form-select" id="rewriter-format">
            <option value="as-is" selected>Keep Original</option>
            <option value="markdown">Markdown</option>
            <option value="plain-text">Plain Text</option>
          </select>
        </div>
      </div>

      <div class="form-group">
        <label class="form-label">Context (optional)</label>
        <input
          type="text"
          class="form-input"
          id="rewriter-context"
          placeholder="e.g., This is for a professional LinkedIn post"
        />
      </div>

      <div class="form-group">
        <label class="form-label">Text to Rewrite</label>
        <textarea
          class="form-textarea"
          id="rewriter-input"
          placeholder="Enter text you want to rewrite..."
        ></textarea>
      </div>

      <div class="btn-row">
        <button class="btn btn-primary" id="rewrite-btn" disabled>
          Rewrite
        </button>
        <button class="btn btn-secondary" id="rewriter-sample-btn">
          Load Sample Text
        </button>
      </div>

      <div class="form-group" style="margin-top: 1rem;">
        <label class="form-label">Rewritten Text</label>
        <div class="output-area" id="rewriter-output">
          <span class="empty">Rewritten text will appear here</span>
        </div>
      </div>
    </div>
  `;
}

const SAMPLE_TEXTS = [
  "Hey! So I was thinking we could maybe meet up sometime next week if you're free? I've got some stuff I wanna chat about regarding the project. Let me know what works for you!",
  "The implementation of the new feature has been completed. Testing has been performed and no issues were found. The feature is ready for deployment to the production environment.",
  "This product is really good. I bought it last month and it works great. Would definitely recommend to anyone looking for something like this.",
  "We need to have a meeting to discuss the quarterly results and plan for the next quarter. Please let me know your availability.",
];

export async function init(): Promise<void> {
  const statusBadge = document.getElementById('rewriter-status');
  const input = document.getElementById('rewriter-input') as HTMLTextAreaElement;
  const contextInput = document.getElementById('rewriter-context') as HTMLInputElement;
  const output = document.getElementById('rewriter-output');
  const rewriteBtn = document.getElementById('rewrite-btn') as HTMLButtonElement;
  const sampleBtn = document.getElementById('rewriter-sample-btn');
  const toneSelect = document.getElementById('rewriter-tone') as HTMLSelectElement;
  const lengthSelect = document.getElementById('rewriter-length') as HTMLSelectElement;
  const formatSelect = document.getElementById('rewriter-format') as HTMLSelectElement;

  // Check availability
  if (!window.Rewriter) {
    statusBadge!.className = 'status-badge status-unavailable';
    statusBadge!.textContent = 'API Not Found';
    return;
  }

  try {
    const availability = await window.Rewriter.availability();
    statusBadge!.className = `status-badge status-${availability === 'available' ? 'available' : availability === 'downloadable' ? 'downloadable' : 'unavailable'}`;
    statusBadge!.textContent = availability === 'available' ? 'Ready' : availability === 'downloadable' ? 'Download Required' : 'Unavailable';

    if (availability === 'available' || availability === 'downloadable') {
      rewriteBtn.disabled = false;
    }
  } catch {
    statusBadge!.className = 'status-badge status-unavailable';
    statusBadge!.textContent = 'Error';
    return;
  }

  function updateStatusBadge(status: 'available' | 'downloadable' | 'unavailable'): void {
    if (!statusBadge) return;
    statusBadge.className = `status-badge status-${status}`;
    statusBadge.textContent = status === 'available' ? 'Ready' : status === 'downloadable' ? 'Download Required' : 'Unavailable';
  }

  async function createRewriter(): Promise<Rewriter | null> {
    rewriter?.destroy();

    const sharedContext = contextInput.value.trim() || undefined;

    try {
      showDownloadStarting('Rewriter');
      const result = await window.Rewriter!.create({
        tone: toneSelect.value as RewriterTone,
        length: lengthSelect.value as RewriterLength,
        format: formatSelect.value as RewriterFormat,
        sharedContext,
        monitor: createDownloadMonitor('Rewriter'),
      });
      markDownloadComplete('Rewriter');
      // Update status badge to "Ready" after successful creation
      updateStatusBadge('available');
      return result;
    } catch (error) {
      output!.innerHTML = `<span style="color: var(--error)">Error creating rewriter: ${escapeHtml(error instanceof Error ? error.message : 'Unknown error')}</span>`;
      return null;
    }
  }

  async function rewrite(): Promise<void> {
    const text = input.value.trim();
    if (!text) {
      output!.innerHTML = '<span style="color: var(--warning)">Please enter text to rewrite</span>';
      return;
    }

    rewriteBtn.disabled = true;
    rewriteBtn.innerHTML = '<span class="spinner"></span> Rewriting...';
    output!.innerHTML = '<span class="empty">Rewriting...</span>';

    try {
      rewriter = await createRewriter();
      if (!rewriter) return;

      const stream = rewriter.rewriteStreaming(text);
      let fullContent = '';

      for await (const chunk of stream) {
        fullContent = chunk;
        output!.innerHTML = `<pre>${escapeHtml(fullContent)}</pre>`;
      }
    } catch (error) {
      output!.innerHTML = `<span style="color: var(--error)">Error: ${escapeHtml(error instanceof Error ? error.message : 'Unknown error')}</span>`;
    } finally {
      rewriteBtn.disabled = false;
      rewriteBtn.innerHTML = 'Rewrite';
    }
  }

  rewriteBtn?.addEventListener('click', rewrite);

  let sampleIndex = 0;
  sampleBtn?.addEventListener('click', () => {
    input.value = SAMPLE_TEXTS[sampleIndex]!;
    sampleIndex = (sampleIndex + 1) % SAMPLE_TEXTS.length;
  });

  // Recreate rewriter when options change
  [toneSelect, lengthSelect, formatSelect].forEach(select => {
    select?.addEventListener('change', () => {
      rewriter?.destroy();
      rewriter = null;
    });
  });
}
