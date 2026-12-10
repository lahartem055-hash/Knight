import express from 'express';
import http from 'http';
import path from 'path';
import { WebSocketServer } from 'ws';
import type { WebSocket } from 'ws';
import { ARENAS } from './src/game/arenas.ts';
import { DEFAULT_UPGRADES, MAX_UPGRADE_LEVEL } from './src/game/attacks.ts';
import { ArenaGameEngine } from './src/game/engine.ts';
import type {
  ClientToServerMessage,
  OnlineGameSnapshot,
  OnlineMode,
  OnlinePlayerInput,
  OnlinePlayerPresence,
  RoomInfo,
  ServerToClientMessage,
} from './src/game/onlineProtocol.ts';
import { sound } from './src/game/sound.ts';
import type { AttackIndex, UpgradeProfile } from './src/game/types.ts';

const PORT = Number(process.env.PORT) || 3000;
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

interface SocketMeta {
  roomCode: string | null;
  playerNum: 1 | 2 | null;
  playerId: string | null;
}

interface Room {
  code: string;
  mode: OnlineMode;
  arenaIndex: number;
  status: RoomInfo['status'];
  hostWs: WebSocket | null;
  guestWs: WebSocket | null;
  hostName: string;
  guestName: string;
  hostUpgrades: UpgradeProfile;
  guestUpgrades: UpgradeProfile;
  engine: ArenaGameEngine;
  tick: number;
  loopTimer: ReturnType<typeof setInterval> | null;
  cleanupTimer: ReturnType<typeof setTimeout> | null;
  lastActivityAt: number;
}

const rooms = new Map<string, Room>();
const socketMeta = new WeakMap<WebSocket, SocketMeta>();
const presenceBySocket = new Map<WebSocket, OnlinePlayerPresence>();
const socketByPlayerId = new Map<string, WebSocket>();
let activeWss: WebSocketServer | null = null;
let inviteCounter = 1;

function buildPresenceList(): OnlinePlayerPresence[] {
  const map = new Map<string, OnlinePlayerPresence>();
  for (const [sock, p] of presenceBySocket.entries()) {
    if (!isOpen(sock)) continue;
    map.set(p.playerId, p);
  }
  return Array.from(map.values()).sort((a, b) => {
    if (b.bestScore !== a.bestScore) return b.bestScore - a.bestScore;
    return b.totalKills - a.totalKills;
  });
}

function broadcastPresence(): void {
  if (!activeWss) return;
  const players = buildPresenceList();
  const payload = JSON.stringify({
    type: 'presence:update',
    players,
  } satisfies ServerToClientMessage);
  for (const client of activeWss.clients) {
    if (isOpen(client)) {
      try {
        client.send(payload);
      } catch {
        // Ignore closed socket
      }
    }
  }
}

function syncSocketRoomPresence(ws: WebSocket | null): void {
  if (!ws) return;
  const p = presenceBySocket.get(ws);
  if (!p) return;
  const m = socketMeta.get(ws);
  if (m?.roomCode) {
    const r = rooms.get(m.roomCode);
    p.roomCode = m.roomCode;
    p.status = r && r.status === 'PLAYING' ? 'playing' : 'lobby';
  } else {
    p.roomCode = null;
    p.status = 'menu';
  }
}

function sanitizeUpgrades(
  attackLevels?: unknown,
  passives?: { vitality?: unknown; endurance?: unknown; agility?: unknown }
): UpgradeProfile {
  const clamp = (v: unknown) => {
    const n = Number(v);
    return Number.isFinite(n) ? Math.max(1, Math.min(MAX_UPGRADE_LEVEL, Math.round(n))) : 1;
  };
  const levels = Array.isArray(attackLevels)
    ? Array.from({ length: 10 }, (_, i) => clamp(attackLevels[i]))
    : [...DEFAULT_UPGRADES.attackLevels];
  return {
    attackLevels: levels,
    passives: {
      vitality: clamp(passives?.vitality),
      endurance: clamp(passives?.endurance),
      agility: clamp(passives?.agility),
    },
  };
}

function sanitizeName(name: unknown, fallback: string): string {
  if (typeof name !== 'string') return fallback;
  const trimmed = name.trim().slice(0, 20);
  return trimmed.length > 0 ? trimmed : fallback;
}

function clampArenaIndex(idx: unknown): number {
  const n = Number(idx);
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(ARENAS.length - 1, Math.floor(n)));
}

function sanitizeInput(raw: unknown): OnlinePlayerInput | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const num = (v: unknown, def = 0) => {
    const n = Number(v);
    return Number.isFinite(n) ? n : def;
  };
  let mx = Math.max(-1, Math.min(1, num(r.mx, 0)));
  let my = Math.max(-1, Math.min(1, num(r.my, 0)));
  const mag = Math.hypot(mx, my);
  if (mag > 1) {
    mx /= mag;
    my /= mag;
  }
  return {
    mx,
    my,
    aimAngle: num(r.aimAngle, 0),
    mouseWorldX: num(r.mouseWorldX, 0),
    mouseWorldY: num(r.mouseWorldY, 0),
    mouseLeftDown: Boolean(r.mouseLeftDown),
  };
}

function generateRoomCode(): string {
  for (let attempt = 0; attempt < 40; attempt++) {
    let code = '';
    for (let i = 0; i < 4; i++) {
      code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
    }
    if (!rooms.has(code)) return code;
  }
  return String(Math.floor(1000 + Math.random() * 8999));
}

function isOpen(ws: WebSocket | null): ws is WebSocket {
  return ws !== null && ws.readyState === 1;
}

function sendMsg(ws: WebSocket | null, msg: ServerToClientMessage): void {
  if (!isOpen(ws)) return;
  try {
    ws.send(JSON.stringify(msg));
  } catch {
    // Ignore closed socket errors
  }
}

function toRoomInfo(room: Room): RoomInfo {
  return {
    code: room.code,
    mode: room.mode,
    arenaIndex: room.arenaIndex,
    status: room.status,
    hostConnected: isOpen(room.hostWs),
    guestConnected: isOpen(room.guestWs),
    hostName: room.hostName,
    guestName: room.guestName,
    hostUpgrades: room.hostUpgrades.attackLevels,
    guestUpgrades: room.guestUpgrades.attackLevels,
  };
}

function broadcastRoomState(room: Room): void {
  const info = toRoomInfo(room);
  sendMsg(room.hostWs, { type: 'room:state', room: info });
  sendMsg(room.guestWs, { type: 'room:state', room: info });
}

function broadcastSnapshot(room: Room, snapshot: OnlineGameSnapshot): void {
  const payload = JSON.stringify({ type: 'game:snapshot', snapshot } satisfies ServerToClientMessage);
  if (isOpen(room.hostWs)) {
    try {
      room.hostWs.send(payload);
    } catch {
      // Ignore send error
    }
  }
  if (isOpen(room.guestWs)) {
    try {
      room.guestWs.send(payload);
    } catch {
      // Ignore send error
    }
  }
}

function stopRoomLoop(room: Room): void {
  if (room.loopTimer) {
    clearInterval(room.loopTimer);
    room.loopTimer = null;
  }
}

function scheduleCleanupIfEmpty(room: Room): void {
  const anyConnected = isOpen(room.hostWs) || isOpen(room.guestWs);
  if (anyConnected) {
    if (room.cleanupTimer) {
      clearTimeout(room.cleanupTimer);
      room.cleanupTimer = null;
    }
    return;
  }
  if (room.cleanupTimer) clearTimeout(room.cleanupTimer);
  room.cleanupTimer = setTimeout(() => {
    const stillEmpty = !isOpen(room.hostWs) && !isOpen(room.guestWs);
    if (stillEmpty) {
      stopRoomLoop(room);
      rooms.delete(room.code);
    }
  }, 60_000);
}

function startRoomMatch(room: Room, keepScore: boolean, arenaIdx: number): void {
  stopRoomLoop(room);
  room.arenaIndex = clampArenaIndex(arenaIdx);
  room.status = 'PLAYING';
  room.tick = 0;

  try {
    sound.setEventSink((ev) => room.engine.recordSound(ev));
    room.engine.setOnlineMode(true, room.guestUpgrades);
    room.engine.startMatch(
      room.mode,
      room.arenaIndex,
      keepScore,
      room.hostUpgrades,
      0
    );
  } finally {
    sound.setEventSink(null);
  }

  syncSocketRoomPresence(room.hostWs);
  syncSocketRoomPresence(room.guestWs);
  broadcastPresence();
  broadcastRoomState(room);
  broadcastSnapshot(room, room.engine.getOnlineSnapshot(room.tick, 'PLAYING'));

  const dt = 1 / 60;
  room.loopTimer = setInterval(() => {
    if (room.status !== 'PLAYING') return;
    room.tick++;

    let result: 'CONTINUE' | 'ARENA_CLEAR' | 'VICTORY' | 'GAME_OVER' | 'DUEL_OVER' = 'CONTINUE';
    try {
      sound.setEventSink((ev) => room.engine.recordSound(ev));
      result = room.engine.update(dt, 1280, 720);
    } finally {
      sound.setEventSink(null);
    }

    if (result !== 'CONTINUE') {
      room.status = result;
      stopRoomLoop(room);
      syncSocketRoomPresence(room.hostWs);
      syncSocketRoomPresence(room.guestWs);
      broadcastPresence();
      broadcastRoomState(room);
      broadcastSnapshot(room, room.engine.getOnlineSnapshot(room.tick, result));
      return;
    }

    if (room.tick % 2 === 0) {
      broadcastSnapshot(room, room.engine.getOnlineSnapshot(room.tick, 'PLAYING'));
    }
  }, 1000 / 60);
}

function detachSocketFromRoom(ws: WebSocket, intentionalLeave: boolean): void {
  const meta = socketMeta.get(ws);
  if (!meta || !meta.roomCode) return;

  const room = rooms.get(meta.roomCode);
  const playerNum = meta.playerNum;
  meta.roomCode = null;
  meta.playerNum = null;
  syncSocketRoomPresence(ws);

  if (!room) return;

  if (playerNum === 1 && room.hostWs === ws) {
    room.hostWs = null;
    sendMsg(room.guestWs, { type: 'room:peer_status', connected: false, playerNum: 1 });
  } else if (playerNum === 2 && room.guestWs === ws) {
    room.guestWs = null;
    if (intentionalLeave && room.status === 'LOBBY') {
      room.guestName = 'Очікування гравця...';
    }
    sendMsg(room.hostWs, { type: 'room:peer_status', connected: false, playerNum: 2 });
  }

  if (intentionalLeave && playerNum === 1 && !isOpen(room.guestWs)) {
    stopRoomLoop(room);
    rooms.delete(room.code);
    return;
  }

  broadcastRoomState(room);
  scheduleCleanupIfEmpty(room);
}

async function bootstrap() {
  const app = express();
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, rooms: rooms.size });
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });
  activeWss = wss;

  const createHostRoom = (
    ws: WebSocket,
    meta: SocketMeta,
    modeRaw: OnlineMode,
    arenaIdxRaw: number,
    playerNameRaw: string,
    attackLevels?: unknown,
    passives?: { vitality?: unknown; endurance?: unknown; agility?: unknown }
  ): Room => {
    detachSocketFromRoom(ws, true);
    const code = generateRoomCode();
    const mode: OnlineMode = modeRaw === 'duel' ? 'duel' : 'coop';
    const arenaIndex = clampArenaIndex(arenaIdxRaw);
    const room: Room = {
      code,
      mode,
      arenaIndex,
      status: 'LOBBY',
      hostWs: ws,
      guestWs: null,
      hostName: sanitizeName(playerNameRaw, 'Лицар 1'),
      guestName: 'Очікування гравця...',
      hostUpgrades: sanitizeUpgrades(attackLevels, passives),
      guestUpgrades: {
        attackLevels: [...DEFAULT_UPGRADES.attackLevels],
        passives: { ...DEFAULT_UPGRADES.passives },
      },
      engine: new ArenaGameEngine(arenaIndex),
      tick: 0,
      loopTimer: null,
      cleanupTimer: null,
      lastActivityAt: Date.now(),
    };
    rooms.set(code, room);
    meta.roomCode = code;
    meta.playerNum = 1;
    socketMeta.set(ws, meta);
    syncSocketRoomPresence(ws);
    sendMsg(ws, { type: 'room:joined', playerNum: 1, room: toRoomInfo(room) });
    broadcastPresence();
    return room;
  };

  wss.on('connection', (ws) => {
    socketMeta.set(ws, { roomCode: null, playerNum: null, playerId: null });
    sendMsg(ws, { type: 'presence:update', players: buildPresenceList() });

    ws.on('message', (raw) => {
      let msg: ClientToServerMessage;
      try {
        msg = JSON.parse(raw.toString()) as ClientToServerMessage;
      } catch {
        sendMsg(ws, { type: 'room:error', message: 'Некоректний формат повідомлення' });
        return;
      }
      if (!msg || typeof msg.type !== 'string') return;

      const meta = socketMeta.get(ws) ?? { roomCode: null, playerNum: null, playerId: null };

      switch (msg.type) {
        case 'presence:register': {
          const playerId = typeof msg.playerId === 'string' ? msg.playerId.trim().slice(0, 128) : '';
          if (!playerId) return;
          const prevWs = socketByPlayerId.get(playerId);
          if (prevWs && prevWs !== ws) {
            presenceBySocket.delete(prevWs);
          }
          meta.playerId = playerId;
          socketMeta.set(ws, meta);
          socketByPlayerId.set(playerId, ws);

          const uid = typeof msg.uid === 'string' && msg.uid.trim() ? msg.uid.trim().slice(0, 128) : null;
          const room = meta.roomCode ? rooms.get(meta.roomCode) : null;
          const derivedStatus = room
            ? room.status === 'PLAYING'
              ? 'playing'
              : 'lobby'
            : msg.status === 'playing' || msg.status === 'lobby'
              ? msg.status
              : 'menu';

          presenceBySocket.set(ws, {
            playerId,
            uid,
            displayName: sanitizeName(msg.displayName, 'Лицар'),
            bestScore: Math.max(0, Math.round(Number(msg.bestScore) || 0)),
            totalKills: Math.max(0, Math.round(Number(msg.totalKills) || 0)),
            duelWins: Math.max(0, Math.round(Number(msg.duelWins) || 0)),
            status: derivedStatus,
            roomCode: meta.roomCode ?? null,
          });
          broadcastPresence();
          break;
        }

        case 'presence:list': {
          sendMsg(ws, { type: 'presence:update', players: buildPresenceList() });
          break;
        }

        case 'invite:send': {
          const targetId = typeof msg.targetPlayerId === 'string' ? msg.targetPlayerId.trim() : '';
          const targetWs = socketByPlayerId.get(targetId);
          const targetPresence = targetWs ? presenceBySocket.get(targetWs) : null;
          if (!targetWs || !isOpen(targetWs) || !targetPresence) {
            sendMsg(ws, { type: 'room:error', message: 'Гравець зараз не в мережі' });
            return;
          }
          if (targetWs === ws) {
            sendMsg(ws, { type: 'room:error', message: 'Неможливо запросити самого себе' });
            return;
          }

          let room: Room | undefined = meta.roomCode ? rooms.get(meta.roomCode) : undefined;
          if (!room || meta.playerNum !== 1 || room.status !== 'LOBBY') {
            room = createHostRoom(
              ws,
              meta,
              msg.mode,
              msg.arenaIndex,
              msg.playerName,
              msg.attackLevels,
              msg.passives
            );
          }

          if (isOpen(room.guestWs)) {
            sendMsg(ws, { type: 'room:error', message: 'Кімната вже заповнена' });
            return;
          }

          const senderPresence = presenceBySocket.get(ws);
          const fromName = senderPresence?.displayName ?? room.hostName;
          const fromPlayerId = senderPresence?.playerId ?? meta.playerId ?? 'host';

          sendMsg(targetWs, {
            type: 'invite:received',
            invite: {
              inviteId: `inv_${inviteCounter++}`,
              fromPlayerId,
              fromName,
              roomCode: room.code,
              mode: room.mode,
              arenaIndex: room.arenaIndex,
            },
          });
          sendMsg(ws, {
            type: 'invite:sent',
            toName: targetPresence.displayName,
            roomCode: room.code,
          });
          break;
        }

        case 'invite:decline': {
          const targetWs = socketByPlayerId.get(msg.fromPlayerId);
          if (targetWs && isOpen(targetWs)) {
            const senderPresence = presenceBySocket.get(ws);
            sendMsg(targetWs, {
              type: 'invite:declined',
              byName: senderPresence?.displayName ?? 'Гравець',
            });
          }
          break;
        }

        case 'room:create': {
          createHostRoom(
            ws,
            meta,
            msg.mode,
            msg.arenaIndex,
            msg.playerName,
            msg.attackLevels,
            msg.passives
          );
          break;
        }

        case 'room:join': {
          const code = typeof msg.code === 'string' ? msg.code.trim().toUpperCase() : '';
          const room = rooms.get(code);
          if (!room) {
            sendMsg(ws, { type: 'room:error', message: 'Кімнату з таким кодом не знайдено' });
            return;
          }
          if (isOpen(room.guestWs) && room.guestWs !== ws) {
            sendMsg(ws, { type: 'room:error', message: 'У цій кімнаті вже є два гравці' });
            return;
          }
          detachSocketFromRoom(ws, true);
          room.guestWs = ws;
          room.guestName = sanitizeName(msg.playerName, 'Лицар 2');
          room.guestUpgrades = sanitizeUpgrades(msg.attackLevels, msg.passives);
          room.engine.p2Upgrades = room.guestUpgrades;
          room.lastActivityAt = Date.now();
          scheduleCleanupIfEmpty(room);

          meta.roomCode = code;
          meta.playerNum = 2;
          socketMeta.set(ws, meta);
          syncSocketRoomPresence(ws);

          sendMsg(ws, { type: 'room:joined', playerNum: 2, room: toRoomInfo(room) });
          sendMsg(room.hostWs, { type: 'room:peer_status', connected: true, playerNum: 2 });
          broadcastRoomState(room);
          broadcastPresence();

          if (room.status !== 'LOBBY') {
            sendMsg(ws, {
              type: 'game:snapshot',
              snapshot: room.engine.getOnlineSnapshot(room.tick, room.status),
            });
          }
          break;
        }

        case 'room:rejoin': {
          const code = typeof msg.code === 'string' ? msg.code.trim().toUpperCase() : '';
          const room = rooms.get(code);
          if (!room) {
            sendMsg(ws, { type: 'room:error', message: 'Сесію кімнати завершено' });
            return;
          }
          const wanted = msg.playerNum === 1 ? 1 : 2;
          if (wanted === 1 && !isOpen(room.hostWs)) {
            room.hostWs = ws;
            room.hostName = sanitizeName(msg.playerName, room.hostName);
            meta.roomCode = code;
            meta.playerNum = 1;
            socketMeta.set(ws, meta);
            syncSocketRoomPresence(ws);
            scheduleCleanupIfEmpty(room);
            sendMsg(ws, { type: 'room:joined', playerNum: 1, room: toRoomInfo(room) });
            sendMsg(room.guestWs, { type: 'room:peer_status', connected: true, playerNum: 1 });
            broadcastRoomState(room);
            broadcastPresence();
            if (room.status !== 'LOBBY') {
              sendMsg(ws, {
                type: 'game:snapshot',
                snapshot: room.engine.getOnlineSnapshot(room.tick, room.status),
              });
            }
          } else if (wanted === 2 && !isOpen(room.guestWs)) {
            room.guestWs = ws;
            room.guestName = sanitizeName(msg.playerName, room.guestName);
            meta.roomCode = code;
            meta.playerNum = 2;
            socketMeta.set(ws, meta);
            syncSocketRoomPresence(ws);
            scheduleCleanupIfEmpty(room);
            sendMsg(ws, { type: 'room:joined', playerNum: 2, room: toRoomInfo(room) });
            sendMsg(room.hostWs, { type: 'room:peer_status', connected: true, playerNum: 2 });
            broadcastRoomState(room);
            broadcastPresence();
            if (room.status !== 'LOBBY') {
              sendMsg(ws, {
                type: 'game:snapshot',
                snapshot: room.engine.getOnlineSnapshot(room.tick, room.status),
              });
            }
          } else {
            sendMsg(ws, { type: 'room:error', message: 'Місце у кімнаті зайняте' });
          }
          break;
        }

        case 'room:config': {
          if (!meta.roomCode || meta.playerNum !== 1) return;
          const room = rooms.get(meta.roomCode);
          if (!room || room.status !== 'LOBBY') return;
          room.mode = msg.mode === 'duel' ? 'duel' : 'coop';
          room.arenaIndex = clampArenaIndex(msg.arenaIndex);
          room.lastActivityAt = Date.now();
          broadcastRoomState(room);
          break;
        }

        case 'room:start': {
          if (!meta.roomCode || meta.playerNum !== 1) return;
          const room = rooms.get(meta.roomCode);
          if (!room) return;
          if (!isOpen(room.guestWs)) {
            sendMsg(ws, { type: 'room:error', message: 'Дочекайтеся підключення другого гравця' });
            return;
          }
          startRoomMatch(room, false, room.arenaIndex);
          break;
        }

        case 'room:next_arena': {
          if (!meta.roomCode || meta.playerNum !== 1) return;
          const room = rooms.get(meta.roomCode);
          if (!room || room.status !== 'ARENA_CLEAR') return;
          const nextIdx = Math.min(ARENAS.length - 1, room.arenaIndex + 1);
          startRoomMatch(room, true, nextIdx);
          break;
        }

        case 'room:rematch': {
          if (!meta.roomCode) return;
          const room = rooms.get(meta.roomCode);
          if (!room) return;
          if (!isOpen(room.hostWs) || !isOpen(room.guestWs)) {
            sendMsg(ws, { type: 'room:error', message: 'Обидва гравці мають бути в кімнаті' });
            return;
          }
          const restartIdx =
            room.status === 'VICTORY' && room.mode !== 'duel' ? 0 : room.arenaIndex;
          startRoomMatch(room, false, restartIdx);
          break;
        }

        case 'room:leave': {
          detachSocketFromRoom(ws, true);
          syncSocketRoomPresence(ws);
          broadcastPresence();
          break;
        }

        case 'game:input': {
          if (!meta.roomCode || !meta.playerNum) return;
          const room = rooms.get(meta.roomCode);
          if (!room || room.status !== 'PLAYING') return;
          const parsed = sanitizeInput(msg.input);
          if (!parsed) return;
          room.engine.setOnlineInput(meta.playerNum, parsed);
          room.lastActivityAt = Date.now();
          break;
        }

        case 'game:attack': {
          if (!meta.roomCode || !meta.playerNum) return;
          const room = rooms.get(meta.roomCode);
          if (!room || room.status !== 'PLAYING') return;
          const idx = Number(msg.index);
          if (!Number.isInteger(idx) || idx < 0 || idx > 9) return;
          try {
            sound.setEventSink((ev) => room.engine.recordSound(ev));
            room.engine.triggerAttack(idx as AttackIndex, meta.playerNum);
          } finally {
            sound.setEventSink(null);
          }
          room.lastActivityAt = Date.now();
          break;
        }
      }
    });

    ws.on('close', () => {
      const m = socketMeta.get(ws);
      presenceBySocket.delete(ws);
      if (m?.playerId && socketByPlayerId.get(m.playerId) === ws) {
        socketByPlayerId.delete(m.playerId);
      }
      detachSocketFromRoom(ws, false);
      broadcastPresence();
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api') || req.path.startsWith('/ws')) {
        next();
        return;
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Iron Arena server listening on http://0.0.0.0:${PORT}`);
  });
}

bootstrap().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
