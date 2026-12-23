import type { Server } from 'node:http';
import type { WebSocketServer } from 'ws';

export function attachBingoRelay(httpServer: Server | unknown): WebSocketServer;
