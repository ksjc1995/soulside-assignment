/**
 * MediaRecorder wrapper.
 * Fires onChunk(blob) every ~3s with recorded audio data.
 */

const TIMESLICE_MS = 3000;

function getSupportedMimeType() {
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/ogg;codecs=opus',
    'audio/ogg',
    'audio/mp4',
    '',  // browser default
  ];
  for (const type of candidates) {
    if (type === '' || MediaRecorder.isTypeSupported(type)) return type;
  }
  return '';
}

export class AudioRecorder {
  constructor({ onChunk }) {
    this.onChunk = onChunk;
    this._recorder = null;
    this._stream = null;
  }

  async start() {
    if (this._recorder) return;

    this._stream = await navigator.mediaDevices.getUserMedia({ audio: true });

    const mimeType = getSupportedMimeType();
    const options = mimeType ? { mimeType } : {};

    this._recorder = new MediaRecorder(this._stream, options);

    this._recorder.ondataavailable = (event) => {
      if (event.data && event.data.size > 0) {
        this.onChunk(event.data);
      }
    };

    this._recorder.start(TIMESLICE_MS);
  }

  stop() {
    if (!this._recorder) return;

    this._recorder.stop();
    this._recorder = null;

    if (this._stream) {
      this._stream.getTracks().forEach(track => track.stop());
      this._stream = null;
    }
  }

  get isRecording() {
    return this._recorder !== null && this._recorder.state === 'recording';
  }
}
