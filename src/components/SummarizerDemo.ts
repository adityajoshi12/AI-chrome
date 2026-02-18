import type { Summarizer, SummarizerType, SummarizerLength, SummarizerFormat } from '../types/chrome-ai';
import { escapeHtml } from '../utils/ai-helpers';
import { createDownloadMonitor, showDownloadStarting, markDownloadComplete } from './DownloadProgress';

let summarizer: Summarizer | null = null;

export function SummarizerDemo(): string {
  return `
    <div class="card">
      <div class="card-header">
        <h2 class="card-title">Summarizer API</h2>
        <span class="status-badge" id="summarizer-status">Checking...</span>
      </div>
      <p class="card-description">
        Condense long-form content into shorter summaries. Great for articles,
        meeting notes, support conversations, and more.
      </p>

      <div class="options-row">
        <div class="form-group">
          <label class="form-label">Type</label>
          <select class="form-select" id="summary-type">
            <option value="key-points">Key Points</option>
            <option value="tl;dr">TL;DR</option>
            <option value="teaser">Teaser</option>
            <option value="headline">Headline</option>
          </select>
        </div>
        <div class="form-group">
          <label class="form-label">Length</label>
          <select class="form-select" id="summary-length">
            <option value="short">Short</option>
            <option value="medium" selected>Medium</option>
            <option value="long">Long</option>
          </select>
        </div>
        <div class="form-group">
          <label class="form-label">Format</label>
          <select class="form-select" id="summary-format">
            <option value="markdown">Markdown</option>
            <option value="plain-text">Plain Text</option>
          </select>
        </div>
      </div>

      <div class="form-group">
        <label class="form-label">Text to Summarize</label>
        <textarea
          class="form-textarea"
          id="summarize-input"
          placeholder="Paste your text here..."
          style="min-height: 180px;"
        ></textarea>
      </div>

      <div class="btn-row">
        <button class="btn btn-primary" id="summarize-btn" disabled>
          Summarize
        </button>
        <button class="btn btn-secondary" id="load-sample-btn">
          Load Sample Text
        </button>
      </div>

      <div class="form-group" style="margin-top: 1rem;">
        <label class="form-label">Summary</label>
        <div class="output-area" id="summary-output">
          <span class="empty">Summary will appear here</span>
        </div>
      </div>
    </div>
  `;
}

const SAMPLE_TEXT = `The development of artificial intelligence has undergone remarkable transformation over the past decade. What began as narrow, task-specific systems has evolved into increasingly capable general-purpose models. Large language models, trained on vast corpora of text data, have demonstrated surprising emergent abilities including reasoning, coding, and creative writing.

However, this progress has not been without challenges. Researchers continue to grapple with issues of hallucination, where models generate plausible but factually incorrect information. Alignment remains a critical concern—ensuring AI systems behave in accordance with human values and intentions. The computational requirements for training state-of-the-art models have grown exponentially, raising questions about environmental sustainability and accessibility.

Looking forward, several promising directions are being explored. Smaller, more efficient models are being developed that can run locally on consumer hardware. Techniques like retrieval-augmented generation help ground model outputs in factual sources. And new architectures promise better reasoning capabilities while reducing the tendency toward confident errors.

The integration of AI into everyday applications continues to accelerate. From writing assistants to code completion tools, from customer service chatbots to medical diagnosis support, these systems are becoming ubiquitous. This proliferation brings both opportunities and responsibilities—opportunities to enhance human capabilities, and responsibilities to ensure these tools are deployed safely, fairly, and transparently.`;

export async function init(): Promise<void> {
  const statusBadge = document.getElementById('summarizer-status');
  const input = document.getElementById('summarize-input') as HTMLTextAreaElement;
  const output = document.getElementById('summary-output');
  const summarizeBtn = document.getElementById('summarize-btn') as HTMLButtonElement;
  const loadSampleBtn = document.getElementById('load-sample-btn');
  const typeSelect = document.getElementById('summary-type') as HTMLSelectElement;
  const lengthSelect = document.getElementById('summary-length') as HTMLSelectElement;
  const formatSelect = document.getElementById('summary-format') as HTMLSelectElement;

  // Check availability
  if (!window.Summarizer) {
    statusBadge!.className = 'status-badge status-unavailable';
    statusBadge!.textContent = 'API Not Found';
    return;
  }

  try {
    const availability = await window.Summarizer.availability();
    statusBadge!.className = `status-badge status-${availability === 'available' ? 'available' : availability === 'downloadable' ? 'downloadable' : 'unavailable'}`;
    statusBadge!.textContent = availability === 'available' ? 'Ready' : availability === 'downloadable' ? 'Download Required' : 'Unavailable';

    if (availability === 'available' || availability === 'downloadable') {
      summarizeBtn.disabled = false;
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

  async function createSummarizer(): Promise<Summarizer | null> {
    summarizer?.destroy();

    try {
      showDownloadStarting('Summarizer');
      const result = await window.Summarizer!.create({
        type: typeSelect.value as SummarizerType,
        length: lengthSelect.value as SummarizerLength,
        format: formatSelect.value as SummarizerFormat,
        monitor: createDownloadMonitor('Summarizer'),
      });
      markDownloadComplete('Summarizer');
      // Update status badge to "Ready" after successful creation
      updateStatusBadge('available');
      return result;
    } catch (error) {
      output!.innerHTML = `<span style="color: var(--error)">Error creating summarizer: ${escapeHtml(error instanceof Error ? error.message : 'Unknown error')}</span>`;
      return null;
    }
  }

  async function summarize(): Promise<void> {
    const text = input.value.trim();
    if (!text) {
      output!.innerHTML = '<span style="color: var(--warning)">Please enter text to summarize</span>';
      return;
    }

    summarizeBtn.disabled = true;
    summarizeBtn.innerHTML = '<span class="spinner"></span> Summarizing...';
    output!.innerHTML = '<span class="empty">Generating summary...</span>';

    try {
      summarizer = await createSummarizer();
      if (!summarizer) return;

      const stream = summarizer.summarizeStreaming(text);
      let fullSummary = '';

      for await (const chunk of stream) {
        fullSummary = chunk;
        output!.innerHTML = `<pre>${escapeHtml(fullSummary)}</pre>`;
      }
    } catch (error) {
      output!.innerHTML = `<span style="color: var(--error)">Error: ${escapeHtml(error instanceof Error ? error.message : 'Unknown error')}</span>`;
    } finally {
      summarizeBtn.disabled = false;
      summarizeBtn.innerHTML = 'Summarize';
    }
  }

  summarizeBtn?.addEventListener('click', summarize);

  loadSampleBtn?.addEventListener('click', () => {
    input.value = SAMPLE_TEXT;
  });

  // Recreate summarizer when options change
  [typeSelect, lengthSelect, formatSelect].forEach(select => {
    select?.addEventListener('change', () => {
      summarizer?.destroy();
      summarizer = null;
    });
  });
}
