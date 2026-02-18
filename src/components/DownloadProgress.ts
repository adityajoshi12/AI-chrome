/**
 * Download Progress Component
 * Shows a progress bar when Chrome AI models are being downloaded
 */

interface DownloadState {
  loaded: number;
  total: number;
  percent: number;
}

const activeDownloads: Map<string, DownloadState> = new Map();

/**
 * Create the progress bar container HTML
 */
export function createProgressContainer(): string {
  return `
    <div id="download-progress-container" class="download-progress-container hidden">
      <div class="download-progress-header">
        <span class="download-icon">⬇️</span>
        <span class="download-title">Downloading AI Model</span>
        <button class="download-minimize-btn" id="minimize-download" title="Minimize">−</button>
      </div>
      <div class="download-progress-content" id="download-content">
        <div class="download-progress-bar-container">
          <div class="download-progress-bar" id="download-bar"></div>
        </div>
        <div class="download-progress-info">
          <span id="download-percent">0%</span>
          <span id="download-size">0 MB / 0 MB</span>
        </div>
        <div class="download-progress-details" id="download-details">
          Preparing download...
        </div>
      </div>
    </div>
  `;
}

/**
 * Format bytes to human readable size
 */
function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
}

/**
 * Update the progress UI
 */
function updateProgressUI(apiName: string, state: DownloadState): void {
  const container = document.getElementById('download-progress-container');
  const bar = document.getElementById('download-bar');
  const percent = document.getElementById('download-percent');
  const size = document.getElementById('download-size');
  const details = document.getElementById('download-details');

  if (!container || !bar || !percent || !size || !details) return;

  container.classList.remove('hidden');

  bar.style.width = `${state.percent}%`;
  percent.textContent = `${Math.round(state.percent)}%`;
  size.textContent = `${formatBytes(state.loaded)} / ${formatBytes(state.total)}`;
  details.textContent = `Downloading model for ${apiName}...`;

  // Add animation class when actively downloading
  if (state.percent > 0 && state.percent < 100) {
    bar.classList.add('downloading');
  } else {
    bar.classList.remove('downloading');
  }
}

/**
 * Hide the progress bar
 */
function hideProgress(): void {
  const container = document.getElementById('download-progress-container');
  if (container) {
    container.classList.add('fade-out');
    setTimeout(() => {
      container.classList.add('hidden');
      container.classList.remove('fade-out');
    }, 300);
  }
}

/**
 * Create a monitor callback for AI session creation
 */
export function createDownloadMonitor(apiName: string): (monitor: EventTarget) => void {
  return (monitor: EventTarget) => {
    const handleProgress = (event: Event) => {
      const progressEvent = event as CustomEvent & { loaded: number; total: number };
      const loaded = progressEvent.loaded || 0;
      const total = progressEvent.total || 1;
      const percent = total > 0 ? (loaded / total) * 100 : 0;

      const state: DownloadState = { loaded, total, percent };
      activeDownloads.set(apiName, state);
      updateProgressUI(apiName, state);

      // Hide when complete
      if (percent >= 100) {
        setTimeout(() => {
          activeDownloads.delete(apiName);
          if (activeDownloads.size === 0) {
            hideProgress();
          }
        }, 1500);
      }
    };

    monitor.addEventListener('downloadprogress', handleProgress);
  };
}

/**
 * Initialize the download progress component
 */
export function initDownloadProgress(): void {
  const minimizeBtn = document.getElementById('minimize-download');
  const content = document.getElementById('download-content');

  minimizeBtn?.addEventListener('click', () => {
    content?.classList.toggle('minimized');
    if (minimizeBtn) {
      minimizeBtn.textContent = content?.classList.contains('minimized') ? '+' : '−';
    }
  });
}

/**
 * Show download starting (for APIs that might need download)
 */
export function showDownloadStarting(apiName: string): void {
  const container = document.getElementById('download-progress-container');
  const details = document.getElementById('download-details');
  const bar = document.getElementById('download-bar');
  const percent = document.getElementById('download-percent');
  const size = document.getElementById('download-size');

  if (!container) return;

  container.classList.remove('hidden');
  if (bar) bar.style.width = '0%';
  if (percent) percent.textContent = '0%';
  if (size) size.textContent = 'Checking...';
  if (details) details.textContent = `Initializing ${apiName}...`;
}

/**
 * Mark download as complete
 */
export function markDownloadComplete(apiName: string): void {
  const bar = document.getElementById('download-bar');
  const percent = document.getElementById('download-percent');
  const details = document.getElementById('download-details');

  if (bar) {
    bar.style.width = '100%';
    bar.classList.remove('downloading');
  }
  if (percent) percent.textContent = '100%';
  if (details) details.textContent = `${apiName} ready!`;

  activeDownloads.delete(apiName);

  setTimeout(() => {
    if (activeDownloads.size === 0) {
      hideProgress();
    }
  }, 1500);
}
