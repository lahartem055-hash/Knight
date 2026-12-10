import type {
  AttackIndex,
  EnemyKind,
  FloatingText,
  GroundZone,
  HudSnapshot,
  Pickup,
  SlashEffect,
} from './types.ts';

export type OnlineMode = 'duel' | 'coop';

export type SoundEventName =
  | 'slash'
  | 'hit'
  | 'shieldBash'
  | 'dash'
  | 'whirlwind'
  | 'dagger'
  | 'hammer'
  | 'flame'
  | 'chain'
  | 'arrows'
  | 'judgment'
  | 'playerHurt'
  | 'pickup'
  | 'waveClear'
  | 'defeat';

export interface OnlinePlayerInput {
  mx: number;
  my: number;
  aimAngle: number;
  mouseWorldX: number;
  mouseWorldY: number;
  mouseLeftDown: boolean;
}

export interface NetPlayerState {
  playerNum: 1 | 2;
  alive: boolean;
  x: number;
  y: number;
  radius: number;
  angle: number;
  hp: number;
  maxHp: number;
  stamina: number;
  maxStamina: number;
  shieldActiveTimer: number;
  dashTimer: number;
  whirlwindTimer: number;
  swingTimer: number;
  swingDuration: number;
  swingDir: number;
  hitFlashTimer: number;
  stunTimer: number;
  walkCycle: number;
  cooldowns: number[];
  lastUsedAttack: AttackIndex | null;
}

export interface NetEnemyState {
  id: number;
  kind: EnemyKind;
  name: string;
  x: number;
  y: number;
  radius: number;
  angle: number;
  hp: number;
  maxHp: number;
  attackRange: number;
  windupTimer: number;
  windupMax: number;
  windupAngle: number;
  specialMode: 'normal' | 'slam' | 'dash' | 'firezone';
  stunTimer: number;
  burnTimer: number;
  hitFlashTimer: number;
  swingTimer: number;
}

export interface NetProjectileState {
  id: number;
  ownerTeam: 'p1' | 'p2' | 'enemy';
  kind: 'dagger' | 'flame' | 'chain' | 'bolt' | 'fireball';
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
}

export interface ParticleBurstEvent {
  x: number;
  y: number;
  color: string;
  count: number;
  speed: number;
}

export interface RoomInfo {
  code: string;
  mode: OnlineMode;
  arenaIndex: number;
  status: 'LOBBY' | 'PLAYING' | 'ARENA_CLEAR' | 'GAME_OVER' | 'VICTORY' | 'DUEL_OVER';
  hostConnected: boolean;
  guestConnected: boolean;
  hostName: string;
  guestName: string;
  hostUpgrades?: number[];
  guestUpgrades?: number[];
}

export interface OnlineGameSnapshot {
  tick: number;
  time: number;
  mode: OnlineMode;
  arenaIndex: number;
  status: 'PLAYING' | 'ARENA_CLEAR' | 'GAME_OVER' | 'VICTORY' | 'DUEL_OVER';
  p1: NetPlayerState;
  p2: NetPlayerState;
  enemies: NetEnemyState[];
  projectiles: NetProjectileState[];
  zones: GroundZone[];
  slashes: SlashEffect[];
  pickups: Pickup[];
  floatingTexts: FloatingText[];
  bursts: ParticleBurstEvent[];
  sounds: SoundEventName[];
  hud: HudSnapshot;
}

export interface OnlinePlayerPresence {
  playerId: string;
  uid: string | null;
  displayName: string;
  bestScore: number;
  totalKills: number;
  duelWins: number;
  status: 'menu' | 'lobby' | 'playing';
  roomCode: string | null;
}

export interface InGameInvite {
  inviteId: string;
  fromPlayerId: string;
  fromName: string;
  roomCode: string;
  mode: OnlineMode;
  arenaIndex: number;
}

export type ClientToServerMessage =
  | {
      type: 'presence:register';
      playerId: string;
      uid: string | null;
      displayName: string;
      bestScore: number;
      totalKills: number;
      duelWins: number;
      status: 'menu' | 'lobby' | 'playing';
    }
  | { type: 'presence:list' }
  | {
      type: 'invite:send';
      targetPlayerId: string;
      mode: OnlineMode;
      arenaIndex: number;
      playerName: string;
      attackLevels: number[];
      passives: { vitality: number; endurance: number; agility: number };
    }
  | { type: 'invite:decline'; inviteId: string; fromPlayerId: string }
  | {
      type: 'room:create';
      mode: OnlineMode;
      arenaIndex: number;
      playerName: string;
      attackLevels: number[];
      passives: { vitality: number; endurance: number; agility: number };
    }
  | {
      type: 'room:join';
      code: string;
      playerName: string;
      attackLevels: number[];
      passives: { vitality: number; endurance: number; agility: number };
    }
  | {
      type: 'room:rejoin';
      code: string;
      playerNum: 1 | 2;
      playerName: string;
    }
  | {
      type: 'room:config';
      mode: OnlineMode;
      arenaIndex: number;
    }
  | { type: 'room:start' }
  | { type: 'room:next_arena' }
  | { type: 'room:rematch' }
  | { type: 'room:leave' }
  | { type: 'game:input'; input: OnlinePlayerInput }
  | { type: 'game:attack'; index: AttackIndex };

export type ServerToClientMessage =
  | { type: 'presence:update'; players: OnlinePlayerPresence[] }
  | { type: 'invite:received'; invite: InGameInvite }
  | { type: 'invite:sent'; toName: string; roomCode: string }
  | { type: 'invite:declined'; byName: string }
  | { type: 'room:joined'; playerNum: 1 | 2; room: RoomInfo }
  | { type: 'room:state'; room: RoomInfo }
  | { type: 'room:error'; message: string }
  | { type: 'room:peer_status'; connected: boolean; playerNum: 1 | 2 }
  | { type: 'game:snapshot'; snapshot: OnlineGameSnapshot };
