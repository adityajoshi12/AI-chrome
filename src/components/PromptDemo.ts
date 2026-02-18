import type { LanguageModelSession } from '../types/chrome-ai';
import { escapeHtml, markdownToHtml } from '../utils/ai-helpers';
import { createDownloadMonitor, showDownloadStarting, markDownloadComplete } from './DownloadProgress';

let session: LanguageModelSession | null = null;
let isStreaming = false;

export function PromptDemo(): string {
  return `
    <div class="card">
      <div class="card-header">
        <h2 class="card-title">Prompt API (Gemini Nano)</h2>
        <span class="status-badge" id="prompt-status">Checking...</span>
      </div>
      <p class="card-description">
        Chat with Chrome's built-in Gemini Nano model. Supports streaming responses,
        system prompts, and conversation context.
      </p>

      <div class="form-group">
        <label class="form-label">System Prompt (optional)</label>
        <input
          type="text"
          class="form-input"
          id="system-prompt"
          placeholder="e.g., You are a helpful coding assistant"
        />
      </div>

      <div class="chat-container">
        <div class="chat-messages" id="chat-messages">
          <div class="output-area empty">
            Start a conversation with Gemini Nano
          </div>
        </div>

        <div class="chat-input-row">
          <input
            type="text"
            class="form-input"
            id="chat-input"
            placeholder="Type your message..."
            disabled
          />
          <button class="btn btn-primary" id="send-btn" disabled>
            Send
          </button>
        </div>
      </div>

      <div class="btn-row" style="margin-top: 1rem;">
        <button class="btn btn-secondary" id="new-session-btn">
          New Session
        </button>
        <button class="btn btn-secondary" id="clear-chat-btn">
          Clear Chat
        </button>
      </div>

      <div style="margin-top: 1rem; font-size: 0.85rem; color: var(--text-muted);">
        <span id="token-usage">Tokens: --/--</span>
      </div>
    </div>
  `;
}

export async function init(): Promise<void> {
  const statusBadge = document.getElementById('prompt-status');
  const chatMessages = document.getElementById('chat-messages');
  const chatInput = document.getElementById('chat-input') as HTMLInputElement;
  const sendBtn = document.getElementById('send-btn') as HTMLButtonElement;
  const newSessionBtn = document.getElementById('new-session-btn');
  const clearChatBtn = document.getElementById('clear-chat-btn');
  const systemPromptInput = document.getElementById('system-prompt') as HTMLInputElement;
  const tokenUsage = document.getElementById('token-usage');

  // Check availability
  if (!window.LanguageModel) {
    statusBadge!.className = 'status-badge status-unavailable';
    statusBadge!.textContent = 'API Not Found';
    return;
  }

  try {
    const availability = await window.LanguageModel.availability();
    statusBadge!.className = `status-badge status-${availability === 'available' ? 'available' : availability === 'downloadable' ? 'downloadable' : 'unavailable'}`;
    statusBadge!.textContent = availability === 'available' ? 'Ready' : availability === 'downloadable' ? 'Download Required' : 'Unavailable';

    if (availability === 'available' || availability === 'downloadable') {
      chatInput.disabled = false;
      sendBtn.disabled = false;
    }
  } catch {
    statusBadge!.className = 'status-badge status-unavailable';
    statusBadge!.textContent = 'Error';
    return;
  }

  function addMessage(role: 'user' | 'assistant', content: string): HTMLElement {
    // Remove empty state if present
    const emptyState = chatMessages!.querySelector('.output-area.empty');
    if (emptyState) {
      emptyState.remove();
    }

    const messageDiv = document.createElement('div');
    messageDiv.className = `chat-message ${role}`;
    messageDiv.innerHTML = `
      <div class="role">${role}</div>
      <div class="content">${markdownToHtml(content)}</div>
    `;
    chatMessages!.appendChild(messageDiv);
    chatMessages!.scrollTop = chatMessages!.scrollHeight;
    return messageDiv;
  }

  function updateTokenUsage(): void {
    if (session && tokenUsage) {
      tokenUsage.textContent = `Tokens: ${session.inputUsage}/${session.inputQuota}`;
    }
  }

  function updateStatusBadge(status: 'available' | 'downloadable' | 'unavailable'): void {
    if (!statusBadge) return;
    statusBadge.className = `status-badge status-${status}`;
    statusBadge.textContent = status === 'available' ? 'Ready' : status === 'downloadable' ? 'Download Required' : 'Unavailable';
  }

  async function createSession(): Promise<void> {
    session?.destroy();
    session = null;

    const systemPrompt = systemPromptInput.value.trim();
    const options: Parameters<typeof LanguageModel.create>[0] = {};

    if (systemPrompt) {
      options.initialPrompts = [
        { role: 'system', content: systemPrompt }
      ];
    }

    // Add download progress monitor
    options.monitor = createDownloadMonitor('Language Model');

    try {
      showDownloadStarting('Language Model');
      session = await window.LanguageModel!.create(options);
      markDownloadComplete('Language Model');
      updateTokenUsage();
      // Update status badge to "Ready" after successful creation
      updateStatusBadge('available');
    } catch (error) {
      addMessage('assistant', `Error creating session: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  async function sendMessage(): Promise<void> {
    const userMessage = chatInput.value.trim();
    if (!userMessage || isStreaming) return;

    // Create session if not exists
    if (!session) {
      await createSession();
      if (!session) return;
    }

    // Add user message
    addMessage('user', userMessage);
    chatInput.value = '';

    // Create assistant message placeholder
    const assistantMsg = addMessage('assistant', '');
    const contentDiv = assistantMsg.querySelector('.content')!;

    isStreaming = true;
    sendBtn.disabled = true;
    sendBtn.innerHTML = '<span class="spinner"></span>';

    try {
      let fullResponse = '';
      contentDiv.innerHTML = '<span class="empty">Generating response...</span>';

      // Use non-streaming prompt (more reliable)
      fullResponse = await session.prompt(userMessage);

      if (fullResponse) {
        contentDiv.innerHTML = markdownToHtml(fullResponse);
      } else {
        contentDiv.innerHTML = '<span style="color: var(--text-muted)">No response received.</span>';
      }

      chatMessages!.scrollTop = chatMessages!.scrollHeight;
      updateTokenUsage();
    } catch (error) {
      console.error('Prompt API error:', error);
      contentDiv.innerHTML = `<span style="color: var(--error)">Error: ${escapeHtml(error instanceof Error ? error.message : 'Unknown error')}</span>`;
    } finally {
      isStreaming = false;
      sendBtn.disabled = false;
      sendBtn.innerHTML = 'Send';
    }
  }

  // Event handlers
  sendBtn?.addEventListener('click', sendMessage);

  chatInput?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  });

  newSessionBtn?.addEventListener('click', async () => {
    await createSession();
    // Clear chat UI
    chatMessages!.innerHTML = '<div class="output-area empty">New session started</div>';
  });

  clearChatBtn?.addEventListener('click', () => {
    chatMessages!.innerHTML = '<div class="output-area empty">Chat cleared</div>';
  });
}
