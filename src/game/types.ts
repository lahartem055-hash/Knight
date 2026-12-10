export type GameState =
  | 'TITLE_MENU'
  | 'PLAYING'
  | 'PAUSED'
  | 'ARENA_CLEAR'
  | 'GAME_OVER'
  | 'VICTORY';

export type GameMode = 'solo' | 'duel' | 'coop';

export type AttackIndex = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;

export interface AttackDefinition {
  index: AttackIndex;
  id: string;
  name: string;
  shortName: string;
  keyLabel: string;
  altKeyLabel: string;
  cooldown: number;
  staminaCost: number;
  damage: number;
  range: number;
  description: string;
  upgradeNote: string;
  accentColor: string;
  iconKey:
    | 'sword'
    | 'shield'
    | 'lance'
    | 'whirlwind'
    | 'dagger'
    | 'hammer'
    | 'flame'
    | 'chain'
    | 'arrows'
    | 'judgment';
}

export interface PassiveUpgradeDef {
  id: 'vitality' | 'endurance' | 'agility';
  name: string;
  description: string;
  maxLevel: number;
  baseCost: number;
}

export type ObstacleKind = 'pillar' | 'wall' | 'barricade' | 'brazier' | 'anvil' | 'dais' | 'ice';

export interface Obstacle {
  id: string;
  shape: 'rect' | 'circle';
  kind: ObstacleKind;
  x: number;
  y: number;
  w?: number;
  h?: number;
  r?: number;
  blocksProjectiles: boolean;
  hazardDps?: number;
}

export type EnemyKind =
  | 'footman'
  | 'crossbow'
  | 'halberdier'
  | 'champion'
  | 'shieldbearer'
  | 'assassin'
  | 'pyromancer'
  | 'juggernaut';

export interface WaveSpawn {
  kind: EnemyKind;
  count: number;
}

export interface ArenaDefinition {
  id: string;
  index: number;
  name: string;
  subtitle: string;
  difficultyLabel: string;
  width: number;
  height: number;
  floorColor: string;
  floorAltColor: string;
  gridColor: string;
  borderColor: string;
  ambientGlow: string;
  obstacles: Obstacle[];
  waves: WaveSpawn[][];
  playerSpawn: { x: number; y: number };
}

export interface PlayerControlsConfig {
  up: string;
  down: string;
  left: string;
  right: string;
  attacks: string[]; // 10 key codes
}

export interface TwoPlayerControls {
  p1AimMode: 'keyboard' | 'mouse';
  p1: PlayerControlsConfig;
  p2: PlayerControlsConfig;
}

export interface PlayerKnight {
  playerNum: 1 | 2;
  alive: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  angle: number;
  hp: number;
  maxHp: number;
  stamina: number;
  maxStamina: number;
  staminaRegen: number;
  speed: number;
  invulnTimer: number;
  shieldActiveTimer: number;
  dashTimer: number;
  dashVx: number;
  dashVy: number;
  dashDamage: number;
  dashHitIds: Set<number>;
  whirlwindTimer: number;
  whirlwindTicks: number;
  swingTimer: number;
  swingDuration: number;
  swingDir: number;
  hitFlashTimer: number;
  slowTimer: number;
  burnTimer: number;
  burnTickTimer: number;
  stunTimer: number;
  walkCycle: number;
  cooldowns: number[];
  lastUsedAttack: AttackIndex | null;
}

export interface EnemyKnight {
  id: number;
  kind: EnemyKind;
  name: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  angle: number;
  hp: number;
  maxHp: number;
  speed: number;
  damage: number;
  attackRange: number;
  attackCooldown: number;
  attackTimer: number;
  windupTimer: number;
  windupMax: number;
  windupAngle: number;
  windupTargetX: number;
  windupTargetY: number;
  specialMode: 'normal' | 'slam' | 'dash' | 'firezone';
  dashTimer: number;
  dashVx: number;
  dashVy: number;
  stunTimer: number;
  slowTimer: number;
  burnTimer: number;
  burnTickTimer: number;
  hitFlashTimer: number;
  swingTimer: number;
  walkCycle: number;
  strafeSign: number;
  strafeTimer: number;
  scoreValue: number;
  goldValue: number;
}

export interface Projectile {
  id: number;
  ownerTeam: 'p1' | 'p2' | 'enemy';
  kind: 'dagger' | 'flame' | 'chain' | 'bolt' | 'fireball';
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  life: number;
  maxLife: number;
  piercing: boolean;
  hitIds: Set<number>;
  originX: number;
  originY: number;
}

export interface GroundZone {
  id: number;
  kind: 'arrows' | 'hammer' | 'judgment' | 'enemy_slam' | 'enemy_fire';
  ownerTeam: 'p1' | 'p2' | 'enemy';
  x: number;
  y: number;
  radius: number;
  timer: number;
  duration: number;
  tickTimer: number;
  damage: number;
  triggered: boolean;
}

export interface SlashEffect {
  x: number;
  y: number;
  angle: number;
  arc: number;
  radius: number;
  color: string;
  timer: number;
  duration: number;
  ring?: boolean;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
}

export interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  scale: number;
}

export interface Pickup {
  id: number;
  kind: 'health' | 'stamina' | 'gold';
  x: number;
  y: number;
  radius: number;
  value: number;
  life: number;
  bobPhase: number;
}

export interface HudPlayerSnapshot {
  alive: boolean;
  hp: number;
  maxHp: number;
  stamina: number;
  maxStamina: number;
  cooldowns: number[];
  lastUsedAttack: AttackIndex | null;
}

export interface HudSnapshot {
  mode: GameMode;
  p1: HudPlayerSnapshot;
  p2: HudPlayerSnapshot | null;
  score: number;
  gold: number;
  runGold: number;
  kills: number;
  combo: number;
  arenaIndex: number;
  arenaName: string;
  waveIndex: number;
  totalWaves: number;
  enemiesRemaining: number;
  duelRound: number;
  duelMaxRounds: number;
  duelScoreP1: number;
  duelScoreP2: number;
  duelWinner: 1 | 2 | null;
  waveBannerTimer: number;
  waveBannerText: string;
}

export interface UpgradeProfile {
  attackLevels: number[];
  passives: {
    vitality: number;
    endurance: number;
    agility: number;
  };
}

export interface SavedProgress {
  bestScore: number;
  totalKills: number;
  highestArena: number;
  duelWins: number;
  gold: number;
  upgrades: UpgradeProfile;
  controls: TwoPlayerControls;
  muted: boolean;
}
