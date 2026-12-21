import type { ServerWsEvent } from '../types';

export type ConnectionState = 'connecting' | 'live' | 'polling' | 'disconnected';

interface WsManagerOptions {
  getToken: () => string | null;
  getProjectId: () => string | null;
  onEvent: (event: ServerWsEvent) => void;
  onStatusChange: (status: ConnectionState) => void;
  onFallbackPoll: () => void;
}

export class RealtimeClient {
  private ws: WebSocket | null = null;
  private reconnectAttempts = 0;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private pollTimer: ReturnType<typeof setInterval> | null = null;
  private pingTimer: ReturnType<typeof setInterval> | null = null;
  private stopped = false;
  private options: WsManagerOptions;

  constructor(options: WsManagerOptions) {
    this.options = options;
  }

  start(): void {
    this.stopped = false;
    this.connect();
  }

  stop(): void {
    this.stopped = true;
    this.clearTimers();
    if (this.ws) {
      this.ws.onclose = null;
      this.ws.close();
      this.ws = null;
    }
    this.options.onStatusChange('disconnected');
  }

  subscribeProject(projectId: string): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'subscribe', projectId }));
    }
  }

  private clearTimers(): void {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.pollTimer) {
      clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
    if (this.pingTimer) {
      clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
  }

  private startPollingFallback(): void {
    if (this.pollTimer) return;
    this.options.onStatusChange('polling');
    this.pollTimer = setInterval(() => {
      if (!this.stopped) {
        this.options.onFallbackPoll();
      }
    }, 10000);
  }

  private stopPollingFallback(): void {
    if (this.pollTimer) {
      clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
  }

  private connect(): void {
    if (this.stopped) return;
    const token = this.options.getToken();
    if (!token) return;

    this.options.onStatusChange(this.reconnectAttempts === 0 ? 'connecting' : 'polling');
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${protocol}//${window.location.host}/ws`;

    try {
      const ws = new WebSocket(url);
      this.ws = ws;

      ws.onopen = () => {
        if (this.stopped) {
          ws.close();
          return;
        }
        this.reconnectAttempts = 0;
        this.stopPollingFallback();
        ws.send(
          JSON.stringify({
            type: 'auth',
            token: this.options.getToken(),
            projectId: this.options.getProjectId(),
          })
        );
        this.pingTimer = setInterval(() => {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: 'ping' }));
          }
        }, 25000);
      };

      ws.onmessage = (evt) => {
        try {
          const parsed = JSON.parse(String(evt.data)) as ServerWsEvent;
          if (parsed.type === 'connected') {
            this.options.onStatusChange('live');
          }
          this.options.onEvent(parsed);
        } catch {
          // Ignore malformed event frames
        }
      };

      ws.onclose = () => {
        if (this.pingTimer) {
          clearInterval(this.pingTimer);
          this.pingTimer = null;
        }
        if (this.stopped) return;
        this.startPollingFallback();
        const delay = Math.min(8000, 1000 * Math.pow(1.6, this.reconnectAttempts));
        this.reconnectAttempts += 1;
        this.reconnectTimer = setTimeout(() => this.connect(), delay);
      };

      ws.onerror = () => {
        ws.close();
      };
    } catch {
      this.startPollingFallback();
      this.reconnectTimer = setTimeout(() => this.connect(), 5000);
    }
  }
}
