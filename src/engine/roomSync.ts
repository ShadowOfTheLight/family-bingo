import type { BingoClaim, ClaimResult, HostGameState, RosterMember } from '../types/bingo';

export type SyncTransportStatus = 'live' | 'local-tabs' | 'offline';

export interface RoomSyncCallbacks {
  onStatusChange?: (status: SyncTransportStatus) => void;
  onHostState?: (state: HostGameState) => void;
  onRoster?: (info: { hostConnected: boolean; playerCount: number; players: RosterMember[] }) => void;
  onBingoClaim?: (claim: BingoClaim) => void;
  onClaimResult?: (result: ClaimResult) => void;
}

/**
 * Dual-transport room synchronization:
 * 1. WebSocket `/ws/bingo` for real-time Wi-Fi / LAN multi-device sync when served by Vite or `npm start`.
 * 2. BroadcastChannel for instant multi-tab sync even when deployed statically or completely offline.
 */
export class RoomSyncClient {
  private ws: WebSocket | null = null;
  private bc: BroadcastChannel | null = null;
  private roomCode: string;
  private role: 'host' | 'player';
  private name: string;
  private clientId: string;
  private callbacks: RoomSyncCallbacks;
  private closed = false;
  private reconnectTimer: number | null = null;
  private lastHostState: HostGameState | null = null;

  constructor(options: {
    roomCode: string;
    role: 'host' | 'player';
    name: string;
    initialState?: HostGameState | null;
    callbacks: RoomSyncCallbacks;
  }) {
    this.roomCode = options.roomCode.toUpperCase();
    this.role = options.role;
    this.name = options.name;
    this.clientId = Math.random().toString(36).slice(2, 10);
    this.callbacks = options.callbacks;
    this.lastHostState = options.initialState ?? null;

    this.setupBroadcastChannel();
    this.connectWebSocket();
  }

  private setupBroadcastChannel(): void {
    if (typeof BroadcastChannel === 'undefined') {
      this.callbacks.onStatusChange?.('offline');
      return;
    }
    try {
      this.bc = new BroadcastChannel(`family-bingo-room-${this.roomCode}`);
      this.callbacks.onStatusChange?.('local-tabs');
      this.bc.onmessage = (event) => {
        const msg = event.data;
        if (!msg || msg.senderId === this.clientId) return;
        this.handleIncoming(msg);
      };
      if (this.role === 'host' && this.lastHostState) {
        this.bc.postMessage({
          type: 'host_state',
          senderId: this.clientId,
          roomCode: this.roomCode,
          state: this.lastHostState,
        });
      } else if (this.role === 'player') {
        this.bc.postMessage({
          type: 'request_state',
          senderId: this.clientId,
          roomCode: this.roomCode,
        });
      }
    } catch {
      this.callbacks.onStatusChange?.('offline');
    }
  }

  private connectWebSocket(): void {
    if (this.closed || typeof window === 'undefined') return;
    if (window.location.protocol !== 'http:' && window.location.protocol !== 'https:') return;

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}/ws/bingo`;

    try {
      const ws = new WebSocket(wsUrl);
      this.ws = ws;

      ws.onopen = () => {
        if (this.closed) {
          ws.close();
          return;
        }
        this.callbacks.onStatusChange?.('live');
        ws.send(
          JSON.stringify({
            type: 'join',
            roomCode: this.roomCode,
            role: this.role,
            name: this.name,
            clientId: this.clientId,
            state: this.role === 'host' ? this.lastHostState : undefined,
          })
        );
      };

      ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(String(ev.data));
          this.handleIncoming(msg);
        } catch {
          // Ignore malformed messages
        }
      };

      ws.onclose = () => {
        if (this.ws === ws) this.ws = null;
        if (!this.closed) {
          this.callbacks.onStatusChange?.(this.bc ? 'local-tabs' : 'offline');
          this.reconnectTimer = window.setTimeout(() => this.connectWebSocket(), 4000);
        }
      };

      ws.onerror = () => {
        // Fallback silently to BroadcastChannel / offline mode
      };
    } catch {
      this.callbacks.onStatusChange?.(this.bc ? 'local-tabs' : 'offline');
    }
  }

  private handleIncoming(msg: Record<string, unknown>): void {
    if (msg.type === 'host_state' && msg.state) {
      this.callbacks.onHostState?.(msg.state as HostGameState);
    } else if (msg.type === 'request_state' && this.role === 'host' && this.lastHostState) {
      this.bc?.postMessage({
        type: 'host_state',
        senderId: this.clientId,
        roomCode: this.roomCode,
        state: this.lastHostState,
      });
    } else if (msg.type === 'roster') {
      this.callbacks.onRoster?.({
        hostConnected: Boolean(msg.hostConnected),
        playerCount: Number(msg.playerCount || 0),
        players: (msg.players as RosterMember[]) || [],
      });
    } else if (msg.type === 'bingo_claim' && msg.claim) {
      this.callbacks.onBingoClaim?.(msg.claim as BingoClaim);
    } else if (msg.type === 'claim_result' && msg.result) {
      this.callbacks.onClaimResult?.(msg.result as ClaimResult);
    }
  }

  public publishHostState(state: HostGameState): void {
    this.lastHostState = state;
    const payload = {
      type: 'host_state',
      roomCode: this.roomCode,
      senderId: this.clientId,
      state,
    };
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(payload));
    }
    this.bc?.postMessage(payload);
  }

  public sendBingoClaim(claim: BingoClaim): void {
    const payload = {
      type: 'bingo_claim',
      roomCode: this.roomCode,
      senderId: this.clientId,
      claim,
    };
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(payload));
    }
    this.bc?.postMessage(payload);
  }

  public sendClaimResult(result: ClaimResult): void {
    const payload = {
      type: 'claim_result',
      roomCode: this.roomCode,
      senderId: this.clientId,
      result,
    };
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(payload));
    }
    this.bc?.postMessage(payload);
  }

  public close(): void {
    this.closed = true;
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    if (this.bc) {
      this.bc.close();
      this.bc = null;
    }
  }
}
