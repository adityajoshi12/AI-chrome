import { checkAllAPIs, getAvailabilityLabel, getAvailabilityClass } from '../utils/ai-helpers';

interface BrowserInfo {
  name: string;
  version: string;
  majorVersion: number;
  isChrome: boolean;
  isCompatible: boolean;
  platform: string;
}

/**
 * Parse browser information from user agent
 */
function getBrowserInfo(): BrowserInfo {
  const ua = navigator.userAgent;
  let name = 'Unknown';
  let version = 'Unknown';
  let majorVersion = 0;
  let isChrome = false;

  // Detect Chrome/Chromium-based browsers
  const chromeMatch = ua.match(/Chrome\/(\d+)\.(\d+)\.(\d+)\.(\d+)/);
  const edgeMatch = ua.match(/Edg\/(\d+)/);
  const operaMatch = ua.match(/OPR\/(\d+)/);
  const braveMatch = ua.match(/Brave/);

  if (edgeMatch) {
    name = 'Microsoft Edge';
    version = edgeMatch[1] ?? 'Unknown';
    majorVersion = parseInt(edgeMatch[1] ?? '0', 10);
  } else if (operaMatch) {
    name = 'Opera';
    version = operaMatch[1] ?? 'Unknown';
    majorVersion = parseInt(operaMatch[1] ?? '0', 10);
  } else if (braveMatch && chromeMatch) {
    name = 'Brave';
    version = chromeMatch[1] ?? 'Unknown';
    majorVersion = parseInt(chromeMatch[1] ?? '0', 10);
  } else if (chromeMatch) {
    // Check for Chrome Canary/Dev/Beta
    const fullVersion = `${chromeMatch[1]}.${chromeMatch[2]}.${chromeMatch[3]}.${chromeMatch[4]}`;
    majorVersion = parseInt(chromeMatch[1] ?? '0', 10);

    if (majorVersion >= 140) {
      name = 'Chrome Canary/Dev';
    } else {
      name = 'Google Chrome';
    }
    version = fullVersion;
    isChrome = true;
  } else if (ua.includes('Safari') && !ua.includes('Chrome')) {
    const safariMatch = ua.match(/Version\/(\d+)/);
    name = 'Safari';
    version = safariMatch?.[1] ?? 'Unknown';
    majorVersion = parseInt(safariMatch?.[1] ?? '0', 10);
  } else if (ua.includes('Firefox')) {
    const firefoxMatch = ua.match(/Firefox\/(\d+)/);
    name = 'Firefox';
    version = firefoxMatch?.[1] ?? 'Unknown';
    majorVersion = parseInt(firefoxMatch?.[1] ?? '0', 10);
  }

  // Detect platform
  let platform = 'Unknown';
  if (ua.includes('Mac OS X')) {
    platform = 'macOS';
  } else if (ua.includes('Windows')) {
    platform = 'Windows';
  } else if (ua.includes('Linux')) {
    platform = 'Linux';
  } else if (ua.includes('CrOS')) {
    platform = 'ChromeOS';
  } else if (ua.includes('Android')) {
    platform = 'Android';
  } else if (ua.includes('iOS') || ua.includes('iPhone') || ua.includes('iPad')) {
    platform = 'iOS';
  }

  // Chrome 138+ is required for stable APIs
  const isCompatible = isChrome && majorVersion >= 138;

  return {
    name,
    version,
    majorVersion,
    isChrome,
    isCompatible,
    platform,
  };
}

const API_DESCRIPTIONS: Record<string, string> = {
  LanguageModel: 'Chat with Gemini Nano using natural language prompts',
  Summarizer: 'Condense long-form content into shorter summaries',
  Translator: 'Translate text between supported languages',
  LanguageDetector: 'Identify the language of input text',
  Writer: 'Generate new content for specified writing tasks',
  Rewriter: 'Revise and restructure existing text',
};

export function StatusChecker(): string {
  const browserInfo = getBrowserInfo();

  return `
    <div class="card">
      <div class="card-header">
        <h2 class="card-title">Browser Information</h2>
      </div>
      <div class="browser-info-grid">
        <div class="browser-info-item">
          <span class="browser-info-label">Browser</span>
          <span class="browser-info-value">${browserInfo.name}</span>
        </div>
        <div class="browser-info-item">
          <span class="browser-info-label">Version</span>
          <span class="browser-info-value ${browserInfo.isCompatible ? 'compatible' : 'incompatible'}">${browserInfo.version}</span>
        </div>
        <div class="browser-info-item">
          <span class="browser-info-label">Status</span>
          <span class="browser-info-value">
            ${browserInfo.isChrome
              ? (browserInfo.isCompatible
                ? '<span class="status-badge status-available"><span class="status-dot"></span>Compatible</span>'
                : '<span class="status-badge status-downloadable"><span class="status-dot"></span>Update Required (138+)</span>')
              : '<span class="status-badge status-unavailable"><span class="status-dot"></span>Chrome Required</span>'
            }
          </span>
        </div>
        <div class="browser-info-item">
          <span class="browser-info-label">Platform</span>
          <span class="browser-info-value">${browserInfo.platform}</span>
        </div>
      </div>
    </div>

    <div class="card">
      <div class="card-header">
        <h2 class="card-title">Chrome AI APIs Status</h2>
        <button class="btn btn-secondary" id="refresh-status">
          Refresh
        </button>
      </div>
      <p class="card-description">
        Check which Chrome Built-in AI APIs are available on your browser.
        APIs marked as "Download required" will automatically download the model on first use.
      </p>

      <div class="notice">
        <div class="notice-title">Requirements</div>
        <div class="notice-content">
          <ul style="margin-left: 1.5rem; margin-top: 0.5rem;">
            <li>Chrome 138+ (or Chrome Canary/Dev for testing)</li>
            <li>Enable <code>chrome://flags/#optimization-guide-on-device-model</code></li>
            <li>Enable <code>chrome://flags/#prompt-api-for-gemini-nano</code></li>
            <li>22GB+ free storage, 4GB+ VRAM (or 16GB RAM)</li>
          </ul>
          <p style="margin-top: 0.5rem;">
            <a href="https://developer.chrome.com/docs/ai/get-started" target="_blank">
              View full documentation →
            </a>
          </p>
        </div>
      </div>

      <div class="api-grid" id="api-status-grid">
        <div class="output-area empty">Loading API status...</div>
      </div>
    </div>

    <div class="card">
      <div class="card-header">
        <h2 class="card-title">Manage Downloaded Models</h2>
      </div>
      <p class="card-description">
        Chrome AI models are stored locally on your device (~22GB). You can delete them to free up storage space.
      </p>

      <div class="model-management">
        <div class="model-info">
          <div class="model-info-row">
            <span class="model-info-label">Storage Location:</span>
            <code class="model-info-value">Chrome Profile → Optimization Guide</code>
          </div>
          <div class="model-info-row">
            <span class="model-info-label">Estimated Size:</span>
            <span class="model-info-value">~22 GB</span>
          </div>
        </div>

        <div class="delete-instructions">
          <h4>How to Delete Downloaded Models:</h4>
          <ol>
            <li>Open Chrome and go to <code>chrome://on-device-internals</code></li>
            <li>Find the model you want to delete in the list</li>
            <li>Click the <strong>Delete</strong> button next to the model</li>
            <li>Alternatively, disable the flag <code>chrome://flags/#optimization-guide-on-device-model</code> and restart Chrome</li>
          </ol>
        </div>

        <div class="btn-row" style="margin-top: 1rem;">
          <button class="btn btn-secondary" id="open-internals-btn">
            Open chrome://on-device-internals
          </button>
          <button class="btn btn-secondary" id="open-flags-btn">
            Open chrome://flags
          </button>
        </div>

        <div class="notice warning" style="margin-top: 1rem;">
          <div class="notice-title">Note</div>
          <div class="notice-content">
            After deleting models, they will be re-downloaded automatically when you use an AI feature again.
            The download progress bar will appear showing the download status.
          </div>
        </div>
      </div>
    </div>
  `;
}

export async function init(): Promise<void> {
  const grid = document.getElementById('api-status-grid');
  const refreshBtn = document.getElementById('refresh-status');

  async function updateStatus(): Promise<void> {
    if (!grid) return;
    grid.innerHTML = '<div class="output-area empty">Checking APIs...</div>';

    try {
      const results = await checkAllAPIs();

      grid.innerHTML = Object.entries(results)
        .map(([name, { exists, availability }]) => {
          if (!exists) {
            return `
              <div class="api-card">
                <div>
                  <div class="api-name">${name}</div>
                  <div class="api-desc">${API_DESCRIPTIONS[name] ?? ''}</div>
                </div>
                <span class="status-badge status-unavailable">
                  <span class="status-dot"></span>
                  Not Found
                </span>
              </div>
            `;
          }

          const statusClass = getAvailabilityClass(availability!);
          const statusLabel = getAvailabilityLabel(availability!);

          return `
            <div class="api-card">
              <div>
                <div class="api-name">${name}</div>
                <div class="api-desc">${API_DESCRIPTIONS[name] ?? ''}</div>
              </div>
              <span class="status-badge ${statusClass}">
                <span class="status-dot"></span>
                ${statusLabel}
              </span>
            </div>
          `;
        })
        .join('');
    } catch (error) {
      grid.innerHTML = `
        <div class="notice error">
          <div class="notice-title">Error checking APIs</div>
          <div class="notice-content">${error instanceof Error ? error.message : 'Unknown error'}</div>
        </div>
      `;
    }
  }

  refreshBtn?.addEventListener('click', updateStatus);
  await updateStatus();

  // Model management buttons
  const openInternalsBtn = document.getElementById('open-internals-btn');
  const openFlagsBtn = document.getElementById('open-flags-btn');

  openInternalsBtn?.addEventListener('click', () => {
    // Can't directly open chrome:// URLs from web pages for security reasons
    // Show a modal with instructions instead
    showChromeUrlModal('chrome://on-device-internals', 'On-Device Internals');
  });

  openFlagsBtn?.addEventListener('click', () => {
    showChromeUrlModal('chrome://flags/#optimization-guide-on-device-model', 'Chrome Flags');
  });
}

/**
 * Show a modal with instructions to open chrome:// URLs
 */
function showChromeUrlModal(url: string, title: string): void {
  // Remove existing modal if any
  const existingModal = document.getElementById('chrome-url-modal');
  existingModal?.remove();

  const modal = document.createElement('div');
  modal.id = 'chrome-url-modal';
  modal.className = 'modal-overlay';
  modal.innerHTML = `
    <div class="modal-content">
      <div class="modal-header">
        <h3>Open ${title}</h3>
        <button class="modal-close" id="close-modal">&times;</button>
      </div>
      <div class="modal-body">
        <p>For security reasons, web pages cannot directly open <code>chrome://</code> URLs.</p>
        <p style="margin-top: 0.75rem;">Please copy the URL below and paste it in a new browser tab:</p>
        <div class="url-copy-container">
          <code class="url-display">${url}</code>
          <button class="btn btn-primary btn-sm" id="copy-url-btn">Copy</button>
        </div>
        <p class="copy-success hidden" id="copy-success">✓ Copied to clipboard!</p>
      </div>
    </div>
  `;

  document.body.appendChild(modal);

  // Close modal handlers
  const closeBtn = document.getElementById('close-modal');
  const copyBtn = document.getElementById('copy-url-btn');
  const copySuccess = document.getElementById('copy-success');

  closeBtn?.addEventListener('click', () => modal.remove());
  modal.addEventListener('click', (e) => {
    if (e.target === modal) modal.remove();
  });

  copyBtn?.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(url);
      copySuccess?.classList.remove('hidden');
      setTimeout(() => copySuccess?.classList.add('hidden'), 2000);
    } catch {
      // Fallback for older browsers
      const textArea = document.createElement('textarea');
      textArea.value = url;
      document.body.appendChild(textArea);
      textArea.select();
      document.execCommand('copy');
      document.body.removeChild(textArea);
      copySuccess?.classList.remove('hidden');
      setTimeout(() => copySuccess?.classList.add('hidden'), 2000);
    }
  });
}
