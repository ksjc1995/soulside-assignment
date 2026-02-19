import { ChunkStore } from './chunkStore.js';
import { uploadChunk } from './uploadApi.js';

// ── State ─────────────────────────────────────────────────────────────────────

let online = false;   // is the network currently up?
let busy = false;     // are we already processing the queue?
let retryTimer = null;
let onStatusChange = () => {};  // callback → main.js updates the UI

// ── Public API ────────────────────────────────────────────────────────────────

/**
 * Call once on page load.
 * Resets any chunks that were mid-upload when the page last closed,
 * then kicks off the queue if we're online.
 */
export async function init({ onUpdate }) {
  onStatusChange = onUpdate;

  const count = await ChunkStore.resetStuckUploading();
  if (count > 0) console.warn(`Reset ${count} stuck chunk(s) → pending`);

  await notifyStatus();
  processQueue();
}

/**
 * Call when the network comes online or goes offline.
 * Starts the queue on reconnect; cancels the retry timer on disconnect.
 */
export function setOnline(value) {
  online = value;

  if (online) {
    processQueue();
  } else {
    clearTimeout(retryTimer);
    retryTimer = null;
    notifyStatus();
  }
}

/**
 * Call after a new chunk is saved to IndexedDB.
 * Starts the queue if we're online and not already running.
 */
export function notifyNewChunk() {
  processQueue();
}

// ── Queue processor ───────────────────────────────────────────────────────────

/**
 * Uploads all pending chunks one by one.
 * Stops early if the network drops mid-loop.
 * Schedules a retry pass if any chunks failed with backoff.
 */
async function processQueue() {
  if (!online || busy) return;

  busy = true;
  clearTimeout(retryTimer);
  retryTimer = null;

  const chunks = await ChunkStore.getPendingChunks();
  console.log(`Queue: ${chunks.length} chunk(s) to upload`);

  for (const chunk of chunks) {
    if (!online) {
      console.log('Went offline — stopping queue');
      break;
    }
    await uploadOneChunk(chunk);
  }

  busy = false;
  await notifyStatus();

  if (online) scheduleRetry();
}

/**
 * Tries to upload a single chunk.
 * On success: marks it uploaded and deletes it from IndexedDB.
 * On failure: increments retry count and sets a backoff timestamp.
 */
async function uploadOneChunk(chunk) {
  await ChunkStore.markUploading(chunk.id);
  await notifyStatus(chunk.chunkId);

  try {
    await uploadChunk({
      chunkId: chunk.chunkId,
      audioBlob: chunk.blob,
      timestamp: chunk.timestamp,
    });

    await ChunkStore.markUploaded(chunk.id);
    await ChunkStore.deleteUploaded();
    console.log(`Uploaded ${chunk.chunkId} ✓`);

  } catch (err) {
    const retries = (chunk.retries ?? 0) + 1;
    const backoffMs = Math.min(1000 * 2 ** retries, 30_000);
    const retryAt = Date.now() + backoffMs;

    await ChunkStore.markFailed(chunk.id, retries, retryAt);
    console.warn(`Failed ${chunk.chunkId} (attempt ${retries}) — retry in ${backoffMs}ms`, err.message);
  }
}

// ── Retry scheduling ──────────────────────────────────────────────────────────

/**
 * After the queue finishes, if some chunks are still waiting on
 * their backoff timer, schedule one more processQueue() call
 * timed to when the soonest chunk becomes eligible.
 */
async function scheduleRetry() {
  if (retryTimer !== null) return;

  const failed = await ChunkStore.getFailedChunks();
  if (failed.length === 0) return;

  const now = Date.now();
  let wait = 30_000;

  for (const chunk of failed) {
    const msUntilReady = chunk.nextRetryAt - now;
    const clampedWait  = msUntilReady < 0 ? 0 : msUntilReady;
    if (clampedWait < wait) wait = clampedWait;
  }

  console.log(`Next retry in ${wait}ms`);
  retryTimer = setTimeout(() => {
    retryTimer = null;
    processQueue();
  }, wait + 50);
}

// ── Status helper ─────────────────────────────────────────────────────────────

async function notifyStatus(currentChunkId = null) {
  const pendingCount = await ChunkStore.getPendingCount();
  onStatusChange({ pendingCount, currentChunkId });
}
