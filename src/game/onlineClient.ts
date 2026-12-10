import type {
  ClientToServerMessage,
  InGameInvite,
  OnlineGameSnapshot,
  OnlineMode,
  OnlinePlayerInput,
  OnlinePlayerPresence,
  RoomInfo,
  ServerToClientMessage,
} from './onlineProtocol';
import type { AttackIndex, UpgradeProfile } from './types';

export interface OnlineClientHandlers {
  onConnectionChange?: (connected: boolean) => void;
  onJoined?: (playerNum: 1 | 2, room: RoomInfo) => void;
  onRoomState?: (room: RoomInfo) => void;
  onPeerStatus?: (connected: boolean, playerNum: 1 | 2) => void;
  onSnapshot?: (snapshot: OnlineGameSnapshot) => void;
  onPresenceUpdate?: (players: OnlinePlayerPresence[]) => void;
  onInviteReceived?: (invite: InGameInvite) => void;
  onInviteSent?: (toName: string, roomCode: string) => void;
  onInviteDeclined?: (byName: string) => void;
  onError?: (message: string) => void;
}

export interface PresenceRegistration {
  playerId: string;
  uid: string | null;
  displayName: string;
  bestScore: number;
  totalKills: number;
  duelWins: number;
  status: 'menu' | 'lobby' | 'playing';
}

export class OnlineClient {
  private ws: WebSocket | null = null;
  private handlers: OnlineClientHandlers = {};
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private manualClose = false;

  private activeRoomCode: string | null = null;
  private activePlayerNum: 1 | 2 | null = null;
  private activePlayerName = 'Лицар';
  private lastPresence: PresenceRegistration | null = null;
  private pendingConnectActions: Array<() => void> = [];

  public setHandlers(handlers: OnlineClientHandlers): void {
    this.handlers = handlers;
  }

  public isConnected(): boolean {
    return this.ws !== null && this.ws.readyState === WebSocket.OPEN;
  }

  public connect(): void {
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }
    this.manualClose = false;
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${proto}//${window.location.host}/ws`;
    const ws = new WebSocket(url);
    this.ws = ws;

    ws.onopen = () => {
      this.handlers.onConnectionChange?.(true);
      if (this.lastPresence) {
        this.send({ type: 'presence:register', ...this.lastPresence });
      }
      if (this.activeRoomCode && this.activePlayerNum) {
        this.send({
          type: 'room:rejoin',
          code: this.activeRoomCode,
          playerNum: this.activePlayerNum,
          playerName: this.activePlayerName,
        });
      }
      const queued = [...this.pendingConnectActions];
      this.pendingConnectActions = [];
      for (const fn of queued) fn();
    };

    ws.onmessage = (event) => {
      let msg: ServerToClientMessage;
      try {
        msg = JSON.parse(String(event.data)) as ServerToClientMessage;
      } catch {
        return;
      }
      switch (msg.type) {
        case 'presence:update':
          this.handlers.onPresenceUpdate?.(msg.players);
          break;
        case 'invite:received':
          this.handlers.onInviteReceived?.(msg.invite);
          break;
        case 'invite:sent':
          this.handlers.onInviteSent?.(msg.toName, msg.roomCode);
          break;
        case 'invite:declined':
          this.handlers.onInviteDeclined?.(msg.byName);
          break;
        case 'room:joined':
          this.activeRoomCode = msg.room.code;
          this.activePlayerNum = msg.playerNum;
          this.handlers.onJoined?.(msg.playerNum, msg.room);
          break;
        case 'room:state':
          this.handlers.onRoomState?.(msg.room);
          break;
        case 'room:peer_status':
          this.handlers.onPeerStatus?.(msg.connected, msg.playerNum);
          break;
        case 'game:snapshot':
          this.handlers.onSnapshot?.(msg.snapshot);
          break;
        case 'room:error':
          this.handlers.onError?.(msg.message);
          break;
      }
    };

    ws.onclose = () => {
      if (this.ws === ws) {
        this.ws = null;
      }
      this.handlers.onConnectionChange?.(false);
      if (!this.manualClose) {
        if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
        this.reconnectTimer = setTimeout(() => {
          this.connect();
        }, 1600);
      }
    };

    ws.onerror = () => {
      // Handled by onclose
    };
  }

  public disconnect(): void {
    this.manualClose = true;
    this.activeRoomCode = null;
    this.activePlayerNum = null;
    this.pendingConnectActions = [];
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      try {
        this.ws.close();
      } catch {
        // Ignore
      }
      this.ws = null;
    }
  }

  private sendOrQueue(msg: ClientToServerMessage): void {
    if (this.isConnected()) {
      this.send(msg);
      return;
    }
    this.pendingConnectActions.push(() => this.send(msg));
    this.connect();
  }

  private send(msg: ClientToServerMessage): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    try {
      this.ws.send(JSON.stringify(msg));
    } catch {
      // Ignore send errors
    }
  }

  public registerPresence(reg: PresenceRegistration): void {
    this.lastPresence = reg;
    if (this.isConnected()) {
      this.send({ type: 'presence:register', ...reg });
    } else {
      this.connect();
    }
  }

  public requestPresenceList(): void {
    this.sendOrQueue({ type: 'presence:list' });
  }

  public sendInvite(
    targetPlayerId: string,
    mode: OnlineMode,
    arenaIndex: number,
    playerName: string,
    upgrades: UpgradeProfile
  ): void {
    this.activePlayerName = playerName;
    this.sendOrQueue({
      type: 'invite:send',
      targetPlayerId,
      mode,
      arenaIndex,
      playerName,
      attackLevels: [...upgrades.attackLevels],
      passives: { ...upgrades.passives },
    });
  }

  public declineInvite(inviteId: string, fromPlayerId: string): void {
    this.send({ type: 'invite:decline', inviteId, fromPlayerId });
  }

  public createRoom(
    mode: OnlineMode,
    arenaIndex: number,
    playerName: string,
    upgrades: UpgradeProfile
  ): void {
    this.activeRoomCode = null;
    this.activePlayerNum = null;
    this.activePlayerName = playerName;
    this.sendOrQueue({
      type: 'room:create',
      mode,
      arenaIndex,
      playerName,
      attackLevels: [...upgrades.attackLevels],
      passives: { ...upgrades.passives },
    });
  }

  public joinRoom(code: string, playerName: string, upgrades: UpgradeProfile): void {
    this.activeRoomCode = null;
    this.activePlayerNum = null;
    this.activePlayerName = playerName;
    this.sendOrQueue({
      type: 'room:join',
      code: code.trim().toUpperCase(),
      playerName,
      attackLevels: [...upgrades.attackLevels],
      passives: { ...upgrades.passives },
    });
  }

  public updateConfig(mode: OnlineMode, arenaIndex: number): void {
    this.send({ type: 'room:config', mode, arenaIndex });
  }

  public startMatch(): void {
    this.send({ type: 'room:start' });
  }

  public nextArena(): void {
    this.send({ type: 'room:next_arena' });
  }

  public rematch(): void {
    this.send({ type: 'room:rematch' });
  }

  public leaveRoom(): void {
    this.activeRoomCode = null;
    this.activePlayerNum = null;
    if (this.isConnected()) {
      this.send({ type: 'room:leave' });
    }
  }

  public sendInput(input: OnlinePlayerInput): void {
    this.send({ type: 'game:input', input });
  }

  public sendAttack(index: AttackIndex): void {
    this.send({ type: 'game:attack', index });
  }
}
