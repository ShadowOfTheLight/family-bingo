import { WebSocketServer } from 'ws';

/**
 * Lightweight in-memory WebSocket relay for local Wi-Fi / LAN multi-device Bingo rooms.
 * Rooms are keyed by uppercase 4-character codes (e.g. "B7K2").
 * If no server is present (e.g. static GitHub Pages / offline PWA), clients seamlessly fall back
 * to BroadcastChannel (same-browser tabs) + offline deterministic Card Code verification.
 */
export function attachBingoRelay(httpServer) {
  const wss = new WebSocketServer({ noServer: true });
  /** @type {Map<string, { state: any, clients: Map<any, { role: string, name: string, id: string }> }>} */
  const rooms = new Map();

  function getRoom(code) {
    const key = String(code || '').toUpperCase().trim();
    if (!key) return null;
    if (!rooms.has(key)) {
      rooms.set(key, { state: null, clients: new Map() });
    }
    return rooms.get(key);
  }

  function broadcastRoster(roomCode) {
    const room = rooms.get(roomCode);
    if (!room) return;
    const players = [];
    let hostConnected = false;
    for (const meta of room.clients.values()) {
      if (meta.role === 'host') hostConnected = true;
      else players.push({ id: meta.id, name: meta.name });
    }
    const payload = JSON.stringify({
      type: 'roster',
      roomCode,
      hostConnected,
      playerCount: players.length,
      players,
    });
    for (const ws of room.clients.keys()) {
      if (ws.readyState === 1) ws.send(payload);
    }
  }

  function broadcast(roomCode, message, excludeWs = null) {
    const room = rooms.get(roomCode);
    if (!room) return;
    const raw = JSON.stringify(message);
    for (const ws of room.clients.keys()) {
      if (ws !== excludeWs && ws.readyState === 1) {
        ws.send(raw);
      }
    }
  }

  httpServer.on('upgrade', (request, socket, head) => {
    const url = new URL(request.url || '/', 'http://localhost');
    if (url.pathname !== '/ws/bingo') return;
    wss.handleUpgrade(request, socket, head, (ws) => {
      wss.emit('connection', ws, request);
    });
  });

  wss.on('connection', (ws) => {
    let joinedCode = null;

    ws.on('message', (data) => {
      let msg;
      try {
        msg = JSON.parse(String(data));
      } catch {
        return;
      }

      if (msg.type === 'join' && msg.roomCode) {
        const code = String(msg.roomCode).toUpperCase().slice(0, 8);
        if (joinedCode && joinedCode !== code) {
          const prev = rooms.get(joinedCode);
          if (prev) {
            prev.clients.delete(ws);
            broadcastRoster(joinedCode);
          }
        }
        joinedCode = code;
        const room = getRoom(code);
        if (!room) return;
        room.clients.set(ws, {
          role: msg.role === 'host' ? 'host' : 'player',
          name: String(msg.name || 'Player').slice(0, 24),
          id: String(msg.clientId || Math.random().toString(36).slice(2, 8)),
        });

        if (msg.role === 'host' && msg.state) {
          room.state = msg.state;
          broadcast(code, { type: 'host_state', roomCode: code, state: room.state }, ws);
        } else if (room.state) {
          ws.send(JSON.stringify({ type: 'host_state', roomCode: code, state: room.state }));
        }
        broadcastRoster(code);
        return;
      }

      if (!joinedCode) return;
      const room = rooms.get(joinedCode);
      if (!room) return;

      if (msg.type === 'host_state' && msg.state) {
        room.state = msg.state;
        broadcast(joinedCode, { type: 'host_state', roomCode: joinedCode, state: room.state }, ws);
      } else if (msg.type === 'bingo_claim') {
        broadcast(joinedCode, { ...msg, roomCode: joinedCode }, ws);
      } else if (msg.type === 'claim_result') {
        broadcast(joinedCode, { ...msg, roomCode: joinedCode }, ws);
      }
    });

    ws.on('close', () => {
      if (!joinedCode) return;
      const room = rooms.get(joinedCode);
      if (!room) return;
      room.clients.delete(ws);
      if (room.clients.size === 0) {
        // Keep room state briefly for reconnects, or clean up if empty after 15m
        setTimeout(() => {
          const current = rooms.get(joinedCode);
          if (current && current.clients.size === 0) {
            rooms.delete(joinedCode);
          }
        }, 15 * 60 * 1000);
      } else {
        broadcastRoster(joinedCode);
      }
    });
  });

  return wss;
}
