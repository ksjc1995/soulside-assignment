# Offline Audio Stream Web App

Records microphone audio in 3-second chunks, uploads them immediately when online, and queues them in IndexedDB when offline — with automatic retry once the network restores.

## Stack

- **Vite** — dev server + bundler
- **Dexie.js** — IndexedDB wrapper
- Vanilla JS (no framework, no TypeScript)

## Setup

```bash
npm install
npm run dev     # http://localhost:5173
npm run build   # production bundle → dist/
```

## File structure

```
src/
├── main.js             — app entry point, wires everything together
├── recorder.js         — MediaRecorder wrapper, fires onChunk(blob) every 3s
├── networkMonitor.js   — online/offline event wrapper
├── chunkStore.js       — Dexie/IndexedDB: stores and tracks chunk status
├── uploadApi.js        — dummy upload (500ms delay, 50% failure rate)
└── uploadQueue.js      — queue processor: upload, retry, backoff
```

## Architecture

![Architecture diagram](public/architecture.png)

## How it works

1. `AudioRecorder` fires `onChunk(blob)` every 3 seconds
2. `main.js` saves the blob to IndexedDB via `ChunkStore.addChunk()`
3. `uploadQueue` is notified and starts uploading pending chunks
4. If offline, chunks stay as `pending` in IndexedDB
5. When the network comes back, `uploadQueue` resumes automatically
6. Failed uploads retry with exponential backoff: `min(1000 × 2^retries, 30s)`

## Chunk status lifecycle

```
pending → uploading → uploaded (deleted)
                    ↘ failed → pending (after backoff)
```

## Crash recovery

On page load, any chunk stuck in `uploading` (page closed mid-upload) is reset to `pending`. No data is lost on reload.

## Verifying offline behaviour

1. Start recording in the browser
2. DevTools → Network → set throttling to **Offline**
3. Watch the **Queued chunks** counter rise
4. Re-enable network → queue resumes, counter drops to 0
5. Reload with pending chunks → they are picked up automatically

Inspect chunks live: DevTools → Application → IndexedDB → AudioChunks → chunks
