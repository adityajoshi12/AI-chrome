import type { Writer, WriterTone, WriterLength, WriterFormat } from '../types/chrome-ai';
import { escapeHtml } from '../utils/ai-helpers';
import { createDownloadMonitor, showDownloadStarting, markDownloadComplete } from './DownloadProgress';

let writer: Writer | null = null;

export function WriterDemo(): string {
  return `
    <div class="card">
      <div class="card-header">
        <h2 class="card-title">Writer API</h2>
        <span class="status-badge" id="writer-status">Checking...</span>
      </div>
      <p class="card-description">
        Generate new content for specified writing tasks. Great for drafting emails,
        creating descriptions, or generating content based on context.
      </p>

      <div class="options-row">
        <div class="form-group">
          <label class="form-label">Tone</label>
          <select class="form-select" id="writer-tone">
            <option value="neutral" selected>Neutral</option>
            <option value="formal">Formal</option>
            <option value="casual">Casual</option>
          </select>
        </div>
        <div class="form-group">
          <label class="form-label">Length</label>
          <select class="form-select" id="writer-length">
            <option value="short">Short</option>
            <option value="medium" selected>Medium</option>
            <option value="long">Long</option>
          </select>
        </div>
        <div class="form-group">
          <label class="form-label">Format</label>
          <select class="form-select" id="writer-format">
            <option value="markdown">Markdown</option>
            <option value="plain-text">Plain Text</option>
          </select>
        </div>
      </div>

      <div class="form-group">
        <label class="form-label">Shared Context (optional)</label>
        <input
          type="text"
          class="form-input"
          id="writer-context"
          placeholder="e.g., I'm a software engineer at a tech company"
        />
      </div>

      <div class="form-group">
        <label class="form-label">Writing Task</label>
        <textarea
          class="form-textarea"
          id="writer-input"
          placeholder="Describe what you want to write, e.g., 'Write a professional email declining a meeting invitation'"
        ></textarea>
      </div>

      <div class="btn-row">
        <button class="btn btn-primary" id="write-btn" disabled>
          Generate
        </button>
        <button class="btn btn-secondary" id="writer-sample-btn">
          Load Sample Task
        </button>
      </div>

      <div class="form-group" style="margin-top: 1rem;">
        <label class="form-label">Generated Content</label>
        <div class="output-area" id="writer-output">
          <span class="empty">Generated content will appear here</span>
        </div>
      </div>
    </div>
  `;
}

const SAMPLE_TASKS = [
  'Write a professional email declining a meeting invitation due to a scheduling conflict',
  'Write a product description for a smart water bottle that tracks hydration',
  'Write a brief bio for a software engineer with 5 years of experience',
  'Write a cover letter opening paragraph for a UX designer position',
];

export async function init(): Promise<void> {
  const statusBadge = document.getElementById('writer-status');
  const input = document.getElementById('writer-input') as HTMLTextAreaElement;
  const contextInput = document.getElementById('writer-context') as HTMLInputElement;
  const output = document.getElementById('writer-output');
  const writeBtn = document.getElementById('write-btn') as HTMLButtonElement;
  const sampleBtn = document.getElementById('writer-sample-btn');
  const toneSelect = document.getElementById('writer-tone') as HTMLSelectElement;
  const lengthSelect = document.getElementById('writer-length') as HTMLSelectElement;
  const formatSelect = document.getElementById('writer-format') as HTMLSelectElement;

  // Check availability
  if (!window.Writer) {
    statusBadge!.className = 'status-badge status-unavailable';
    statusBadge!.textContent = 'API Not Found';
    return;
  }

  try {
    const availability = await window.Writer.availability();
    statusBadge!.className = `status-badge status-${availability === 'available' ? 'available' : availability === 'downloadable' ? 'downloadable' : 'unavailable'}`;
    statusBadge!.textContent = availability === 'available' ? 'Ready' : availability === 'downloadable' ? 'Download Required' : 'Unavailable';

    if (availability === 'available' || availability === 'downloadable') {
      writeBtn.disabled = false;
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

  async function createWriter(): Promise<Writer | null> {
    writer?.destroy();

    const sharedContext = contextInput.value.trim() || undefined;

    try {
      showDownloadStarting('Writer');
      const result = await window.Writer!.create({
        tone: toneSelect.value as WriterTone,
        length: lengthSelect.value as WriterLength,
        format: formatSelect.value as WriterFormat,
        sharedContext,
        monitor: createDownloadMonitor('Writer'),
      });
      markDownloadComplete('Writer');
      // Update status badge to "Ready" after successful creation
      updateStatusBadge('available');
      return result;
    } catch (error) {
      output!.innerHTML = `<span style="color: var(--error)">Error creating writer: ${escapeHtml(error instanceof Error ? error.message : 'Unknown error')}</span>`;
      return null;
    }
  }

  async function write(): Promise<void> {
    const task = input.value.trim();
    if (!task) {
      output!.innerHTML = '<span style="color: var(--warning)">Please enter a writing task</span>';
      return;
    }

    writeBtn.disabled = true;
    writeBtn.innerHTML = '<span class="spinner"></span> Generating...';
    output!.innerHTML = '<span class="empty">Generating content...</span>';

    try {
      writer = await createWriter();
      if (!writer) return;

      const stream = writer.writeStreaming(task);
      let fullContent = '';

      for await (const chunk of stream) {
        fullContent = chunk;
        output!.innerHTML = `<pre>${escapeHtml(fullContent)}</pre>`;
      }
    } catch (error) {
      output!.innerHTML = `<span style="color: var(--error)">Error: ${escapeHtml(error instanceof Error ? error.message : 'Unknown error')}</span>`;
    } finally {
      writeBtn.disabled = false;
      writeBtn.innerHTML = 'Generate';
    }
  }

  writeBtn?.addEventListener('click', write);

  let sampleIndex = 0;
  sampleBtn?.addEventListener('click', () => {
    input.value = SAMPLE_TASKS[sampleIndex]!;
    sampleIndex = (sampleIndex + 1) % SAMPLE_TASKS.length;
  });

  // Recreate writer when options change
  [toneSelect, lengthSelect, formatSelect].forEach(select => {
    select?.addEventListener('change', () => {
      writer?.destroy();
      writer = null;
    });
  });
}
