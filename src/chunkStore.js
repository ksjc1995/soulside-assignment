import Dexie from 'dexie';

const db = new Dexie('AudioChunks');

db.version(1).stores({
  // ++id  = auto-increment PK
  // &chunkId = unique index (dedup at DB level)
  chunks: '++id, &chunkId, status, timestamp, nextRetryAt',
});

export const ChunkStore = {
  /** Add a new chunk with status = 'pending' */
  async addChunk({ chunkId, blob, timestamp }) {
    await db.chunks.add({
      chunkId,
      blob,
      timestamp,
      status: 'pending',
      retries: 0,
      nextRetryAt: 0,
    });
  },

  /**
   * Return pending + failed chunks whose backoff has elapsed,
   * ordered by timestamp ascending.
   */
  async getPendingChunks() {
    const now = Date.now();
    return db.chunks
      .where('status')
      .anyOf(['pending', 'failed'])
      .and(chunk => chunk.status === 'pending' || chunk.nextRetryAt <= now)
      .sortBy('timestamp');
  },

  async markUploading(id) {
    await db.chunks.update(id, { status: 'uploading' });
  },

  async markUploaded(id) {
    await db.chunks.update(id, { status: 'uploaded' });
  },

  async markFailed(id, retries, nextRetryAt) {
    await db.chunks.update(id, { status: 'failed', retries, nextRetryAt });
  },

  /**
   * On startup: reset any chunks stuck in 'uploading' back to 'pending'.
   * Handles crash recovery — upload may have never completed.
   */
  async resetStuckUploading() {
    const stuck = await db.chunks.where('status').equals('uploading').toArray();
    for (const chunk of stuck) {
      await db.chunks.update(chunk.id, { status: 'pending', nextRetryAt: 0 });
    }
    return stuck.length;
  },

  /** Count of chunks awaiting upload (pending + failed). */
  async getPendingCount() {
    return db.chunks.where('status').anyOf(['pending', 'failed']).count();
  },

  /** All failed chunks (regardless of backoff timer). */
  async getFailedChunks() {
    return db.chunks.where('status').equals('failed').toArray();
  },

  /** Clean up successfully uploaded chunks to prevent IndexedDB bloat. */
  async deleteUploaded() {
    await db.chunks.where('status').equals('uploaded').delete();
  },
};
