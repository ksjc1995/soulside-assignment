/**
 * Dummy upload API — simulates POST /upload-audio-chunk.
 * - 500ms artificial delay
 * - 10% random failure rate to exercise retry logic
 */
export async function uploadChunk({ chunkId, audioBlob, timestamp }) {
  await new Promise(resolve => setTimeout(resolve, 500));

  if (Math.random() < 0.5) {
    throw new Error(`Simulated upload failure for chunk ${chunkId}`);
  }

  // In production this would be:
  // const form = new FormData();
  // form.append('chunkId', chunkId);
  // form.append('audio', audioBlob);
  // form.append('timestamp', timestamp);
  // const res = await fetch('/upload-audio-chunk', { method: 'POST', body: form });
  // if (!res.ok) throw new Error(`HTTP ${res.status}`);
  // return res.json();

  return { success: true };
}
