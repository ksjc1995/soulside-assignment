import { AudioRecorder } from './recorder.js';
import { ChunkStore } from './chunkStore.js';
import { NetworkMonitor } from './networkMonitor.js';
import { init as initQueue, setOnline, notifyNewChunk } from './uploadQueue.js';

// ── UI elements ───────────────────────────────────────────────────────────────

const btnStart       = document.getElementById('btn-start');
const btnStop        = document.getElementById('btn-stop');
const elRecStatus    = document.getElementById('rec-status');
const elNetBadge     = document.getElementById('net-badge');
const elPendingCount = document.getElementById('pending-count');
const elUploadStatus = document.getElementById('upload-status');

// ── App init ──────────────────────────────────────────────────────────────────

function initApp() {
  initQueue({
    onUpdate: ({ pendingCount, currentChunkId }) => {
      updatePendingBadge(pendingCount);
      updateUploadStatus(currentChunkId);
    },
  });

  initNetworkMonitor();
  initRecorder();
  initButtons();

  console.log('App ready');
}

function initNetworkMonitor() {
  const netMonitor = new NetworkMonitor({
    onOnline:  () => { setNetBadge(true);  setOnline(true);  console.log('Network: online'); },
    onOffline: () => { setNetBadge(false); setOnline(false); console.log('Network: offline'); },
  });

  netMonitor.start();

  // Set initial state immediately — don't wait for an event
  const startingOnline = netMonitor.isOnline;
  setNetBadge(startingOnline);
  setOnline(startingOnline);
  console.log(`Initial network state: ${startingOnline ? 'online' : 'offline'}`);
}

function initRecorder() {
  const recorder = new AudioRecorder({
    onChunk: async (blob) => {
      const chunkId = crypto.randomUUID();
      const timestamp = Date.now();

      console.log('Chunk recorded', { chunkId, size: blob.size });

      try {
        await ChunkStore.addChunk({ chunkId, blob, timestamp });
        console.log('Chunk stored', { chunkId });
      } catch (err) {
        if (err.name === 'ConstraintError') {
          console.warn('Duplicate chunk ignored', chunkId);
          return;
        }
        console.error('Failed to store chunk', err.message);
        return;
      }

      notifyNewChunk();
    },
  });

  btnStart.addEventListener('click', async () => {
    try {
      await recorder.start();
      btnStart.disabled = true;
      btnStop.disabled = false;
      elRecStatus.textContent = 'Recording\u2026';
      elRecStatus.className = 'status-badge recording';
      console.log('Recording started');
    } catch (err) {
      console.error('Failed to start recording', err.message);
      elRecStatus.textContent = `Error: ${err.message}`;
      elRecStatus.className = 'status-badge error';
    }
  });

  btnStop.addEventListener('click', () => {
    recorder.stop();
    btnStart.disabled = false;
    btnStop.disabled = true;
    elRecStatus.textContent = 'Idle';
    elRecStatus.className = 'status-badge idle';
    console.log('Recording stopped');
  });
}

function initButtons() {
  // Buttons are wired inside initRecorder since they directly control it.
  // This function is a placeholder for any future non-recorder button setup.
}

initApp();

// ── UI helpers ────────────────────────────────────────────────────────────────

function setNetBadge(online) {
  elNetBadge.textContent = online ? 'Online' : 'Offline';
  elNetBadge.className = `status-badge ${online ? 'online' : 'offline'}`;
}

function updatePendingBadge(count) {
  elPendingCount.textContent = count;
  elPendingCount.className = `pending-count ${count > 0 ? 'has-pending' : ''}`;
}

function updateUploadStatus(currentChunkId) {
  elUploadStatus.textContent = currentChunkId ? 'Uploading chunk\u2026' : 'Idle';
  elUploadStatus.className = `upload-status ${currentChunkId ? 'uploading' : 'idle'}`;
}
