/**
 * Wraps window online/offline events.
 * Workers cannot receive window events — main thread must relay via postMessage.
 */
export class NetworkMonitor {
  constructor({ onOnline, onOffline }) {
    this._onOnline = onOnline;
    this._onOffline = onOffline;
    this._handleOnline = () => this._onOnline();
    this._handleOffline = () => this._onOffline();
  }

  start() {
    window.addEventListener('online', this._handleOnline);
    window.addEventListener('offline', this._handleOffline);
  }

  stop() {
    window.removeEventListener('online', this._handleOnline);
    window.removeEventListener('offline', this._handleOffline);
  }

  get isOnline() {
    return navigator.onLine;
  }
}
