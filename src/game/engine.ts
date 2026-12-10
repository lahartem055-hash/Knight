import { ARENA_MARGIN, ARENAS, hasLineOfSight, pointHitsObstacle, resolveCircleObstacles } from './arenas.ts';
import { DEFAULT_UPGRADES, getAttackStats } from './attacks.ts';
import { PRESET_LAPTOP_CONTROLS } from './controls.ts';
import type {
  OnlineGameSnapshot,
  OnlineMode,
  OnlinePlayerInput,
  ParticleBurstEvent,
  SoundEventName,
} from './onlineProtocol.ts';
import type { RenderState } from './renderer.ts';
import { sound } from './sound.ts';
import type {
  ArenaDefinition,
  AttackIndex,
  EnemyKind,
  EnemyKnight,
  FloatingText,
  GameMode,
  GroundZone,
  HudSnapshot,
  Particle,
  Pickup,
  PlayerControlsConfig,
  PlayerKnight,
  Projectile,
  SlashEffect,
  TwoPlayerControls,
  UpgradeProfile,
} from './types.ts';

function angleDiff(a: number, b: number): number {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export class ArenaGameEngine {
  public mode: GameMode = 'solo';
  public arena: ArenaDefinition = ARENAS[0];
  public player: PlayerKnight;
  public player2: PlayerKnight | null = null;
  public upgrades: UpgradeProfile = DEFAULT_UPGRADES;
  public controls: TwoPlayerControls = PRESET_LAPTOP_CONTROLS;

  public enemies: EnemyKnight[] = [];
  public projectiles: Projectile[] = [];
  public zones: GroundZone[] = [];
  public slashes: SlashEffect[] = [];
  public particles: Particle[] = [];
  public floatingTexts: FloatingText[] = [];
  public pickups: Pickup[] = [];

  public score = 0;
  public runGold = 0;
  public totalGold = 0;
  public kills = 0;
  public combo = 0;
  public comboTimer = 0;
  public waveIndex = 0;
  public waveBannerTimer = 0;
  public waveBannerText = '';

  public duelRound = 1;
  public duelMaxRounds = 3;
  public duelScoreP1 = 0;
  public duelScoreP2 = 0;
  public duelWinner: 1 | 2 | null = null;
  private duelRoundPauseTimer = 0;
  private duelPickupTimer = 5;

  public camX = 0;
  public camY = 0;
  public camZoom = 1;
  public shakeTimer = 0;
  public shakeIntensity = 0;
  public time = 0;

  public keys = new Set<string>();
  public mouseScreenX = 0;
  public mouseScreenY = 0;
  public mouseWorldX = 0;
  public mouseWorldY = 0;
  public mouseLeftDown = false;

  // Mobile touch input state
  public touchActive = false;
  public touchMoveX = 0;
  public touchMoveY = 0;
  public touchAimAngle: number | null = null;
  public touchAttackHold = false;

  // Online server-authoritative mode state
  public onlineSimulation = false;
  public p1OnlineInput: OnlinePlayerInput = {
    mx: 0,
    my: 0,
    aimAngle: 0,
    mouseWorldX: 0,
    mouseWorldY: 0,
    mouseLeftDown: false,
  };
  public p2OnlineInput: OnlinePlayerInput = {
    mx: 0,
    my: 0,
    aimAngle: Math.PI,
    mouseWorldX: 0,
    mouseWorldY: 0,
    mouseLeftDown: false,
  };
  public p2Upgrades: UpgradeProfile | null = null;
  private pendingBursts: ParticleBurstEvent[] = [];
  private pendingSounds: SoundEventName[] = [];

  private nextId = 1;
  private hazardTickTimer = 0;
  private betweenWaveTimer = 0;
  private waveClearedPending = false;

  constructor(arenaIndex = 0) {
    this.arena = ARENAS[arenaIndex] ?? ARENAS[0];
    this.player = this.createPlayer(1, this.arena.playerSpawn.x, this.arena.playerSpawn.y, 0);
  }

  public setOnlineMode(enabled: boolean, p2Upgrades?: UpgradeProfile | null): void {
    this.onlineSimulation = enabled;
    this.p2Upgrades = p2Upgrades ?? null;
    this.pendingBursts = [];
    this.pendingSounds = [];
    this.p1OnlineInput = {
      mx: 0,
      my: 0,
      aimAngle: 0,
      mouseWorldX: this.player?.x ?? 400,
      mouseWorldY: this.player?.y ?? 400,
      mouseLeftDown: false,
    };
    this.p2OnlineInput = {
      mx: 0,
      my: 0,
      aimAngle: Math.PI,
      mouseWorldX: this.player2?.x ?? 400,
      mouseWorldY: this.player2?.y ?? 400,
      mouseLeftDown: false,
    };
  }

  public setOnlineInput(playerNum: 1 | 2, input: OnlinePlayerInput): void {
    if (playerNum === 2) {
      this.p2OnlineInput = input;
    } else {
      this.p1OnlineInput = input;
    }
  }

  public recordSound(ev: SoundEventName): void {
    this.pendingSounds.push(ev);
  }

  private getUpgradesFor(playerNum: 1 | 2): UpgradeProfile {
    if (playerNum === 2 && this.p2Upgrades) return this.p2Upgrades;
    return this.upgrades;
  }

  public syncProgression(upgrades: UpgradeProfile, gold: number, controls?: TwoPlayerControls): void {
    this.upgrades = upgrades;
    this.totalGold = gold;
    if (controls) this.controls = controls;
    const applyPassives = (knight: PlayerKnight | null) => {
      if (!knight) return;
      const up = this.getUpgradesFor(knight.playerNum);
      const oldMaxHp = knight.maxHp;
      const newMaxHp =
        this.mode === 'duel'
          ? 220 + (up.passives.vitality - 1) * 15
          : 150 + (up.passives.vitality - 1) * 25;
      knight.maxHp = newMaxHp;
      if (newMaxHp > oldMaxHp) {
        knight.hp = Math.min(newMaxHp, knight.hp + (newMaxHp - oldMaxHp));
      }
      knight.maxStamina = 100 + (up.passives.endurance - 1) * 15;
      knight.staminaRegen = 16 + (up.passives.endurance - 1) * 3;
      knight.speed = 275 + (up.passives.agility - 1) * 18;
    };
    applyPassives(this.player);
    applyPassives(this.player2);
  }

  private createPlayer(
    playerNum: 1 | 2,
    x: number,
    y: number,
    angle: number
  ): PlayerKnight {
    const up = this.getUpgradesFor(playerNum);
    const maxHp =
      this.mode === 'duel'
        ? this.onlineSimulation
          ? 220
          : 220 + (up.passives.vitality - 1) * 15
        : 150 + (up.passives.vitality - 1) * 25;
    const maxStamina =
      this.mode === 'duel' && this.onlineSimulation
        ? 100
        : 100 + (up.passives.endurance - 1) * 15;
    const speed =
      this.mode === 'duel' && this.onlineSimulation
        ? 275
        : 275 + (up.passives.agility - 1) * 18;
    const staminaRegen =
      this.mode === 'duel' && this.onlineSimulation
        ? 16
        : 16 + (up.passives.endurance - 1) * 3;
    const knight: PlayerKnight = {
      playerNum,
      alive: true,
      x,
      y,
      vx: 0,
      vy: 0,
      radius: 20,
      angle,
      hp: maxHp,
      maxHp,
      stamina: maxStamina,
      maxStamina,
      staminaRegen,
      speed,
      invulnTimer: 0,
      shieldActiveTimer: 0,
      dashTimer: 0,
      dashVx: 0,
      dashVy: 0,
      dashDamage: 0,
      dashHitIds: new Set<number>(),
      whirlwindTimer: 0,
      whirlwindTicks: 0,
      swingTimer: 0,
      swingDuration: 0.2,
      swingDir: 1,
      hitFlashTimer: 0,
      slowTimer: 0,
      burnTimer: 0,
      burnTickTimer: 0,
      stunTimer: 0,
      walkCycle: 0,
      cooldowns: new Array(10).fill(0),
      lastUsedAttack: null,
    };
    resolveCircleObstacles(knight, this.arena);
    return knight;
  }

  public startMatch(
    mode: GameMode,
    arenaIndex: number,
    keepScore = false,
    upgrades?: UpgradeProfile,
    gold?: number,
    controls?: TwoPlayerControls
  ): void {
    this.mode = mode;
    if (upgrades) this.upgrades = upgrades;
    if (typeof gold === 'number') this.totalGold = gold;
    if (controls) this.controls = controls;

    this.arena = ARENAS[arenaIndex] ?? ARENAS[0];
    const prevHp1 = this.player?.hp ?? 150;
    const prevHp2 = this.player2?.hp ?? 150;

    if (mode === 'duel') {
      this.duelRound = 1;
      this.duelScoreP1 = 0;
      this.duelScoreP2 = 0;
      this.duelWinner = null;
      this.duelRoundPauseTimer = 0;
      this.duelPickupTimer = 6;
      this.setupDuelRound();
    } else if (mode === 'coop') {
      this.player = this.createPlayer(1, this.arena.playerSpawn.x - 65, this.arena.playerSpawn.y, 0);
      this.player2 = this.createPlayer(
        2,
        this.arena.playerSpawn.x + 65,
        this.arena.playerSpawn.y,
        Math.PI
      );
      if (keepScore) {
        this.player.hp = Math.min(
          this.player.maxHp,
          Math.max(Math.round(this.player.maxHp * 0.65), prevHp1 + 45)
        );
        this.player2.hp = Math.min(
          this.player2.maxHp,
          Math.max(Math.round(this.player2.maxHp * 0.65), prevHp2 + 45)
        );
      }
    } else {
      this.player = this.createPlayer(1, this.arena.playerSpawn.x, this.arena.playerSpawn.y, 0);
      this.player2 = null;
      if (keepScore) {
        this.player.hp = Math.min(
          this.player.maxHp,
          Math.max(Math.round(this.player.maxHp * 0.65), prevHp1 + 45)
        );
      }
    }

    if (!keepScore) {
      this.score = 0;
      this.kills = 0;
      this.runGold = 0;
    }

    this.combo = 0;
    this.comboTimer = 0;
    this.enemies = [];
    this.projectiles = [];
    this.zones = [];
    this.slashes = [];
    this.particles = [];
    this.floatingTexts = [];
    this.pickups = [];
    this.waveIndex = 0;
    this.waveClearedPending = false;
    this.betweenWaveTimer = 0;
    this.camZoom = 1;
    this.camX = this.arena.width / 2 - 640;
    this.camY = this.arena.height / 2 - 360;

    if (mode === 'duel') {
      this.waveBannerText = `Дуель · Раунд ${this.duelRound}`;
      this.waveBannerTimer = 1.8;
    } else {
      this.spawnWave(0);
    }
  }

  private setupDuelRound(): void {
    const midY = this.arena.height / 2;
    this.player = this.createPlayer(1, ARENA_MARGIN + 220, midY, 0);
    this.player2 = this.createPlayer(2, this.arena.width - ARENA_MARGIN - 220, midY, Math.PI);
    this.projectiles = [];
    this.zones = [];
    this.slashes = [];
    this.particles = [];
    this.pickups = [];
    this.duelPickupTimer = 6;
    this.waveBannerText = `Раунд ${this.duelRound} з ${this.duelMaxRounds}`;
    this.waveBannerTimer = 1.8;
  }

  private spawnWave(waveIdx: number): void {
    this.waveIndex = waveIdx;
    const waveDef = this.arena.waves[waveIdx];
    if (!waveDef) return;

    this.waveBannerText = `Хвиля ${waveIdx + 1} з ${this.arena.waves.length}`;
    this.waveBannerTimer = 2.4;

    const spawnList: EnemyKind[] = [];
    const coopMult = this.mode === 'coop' ? 1.4 : 1;
    for (const group of waveDef) {
      const cnt = Math.max(1, Math.round(group.count * coopMult));
      for (let i = 0; i < cnt; i++) {
        spawnList.push(group.kind);
      }
    }

    const total = spawnList.length;
    spawnList.forEach((kind, idx) => {
      const pos = this.findSafeSpawn(idx, total);
      this.enemies.push(this.createEnemy(kind, pos.x, pos.y));
    });
  }

  private findSafeSpawn(idx: number, total: number): { x: number; y: number } {
    const cx = this.arena.width / 2;
    const cy = this.arena.height / 2;
    const baseAngle = (idx / Math.max(1, total)) * Math.PI * 2 + Math.random() * 0.35;

    for (let attempt = 0; attempt < 16; attempt++) {
      const a = baseAngle + attempt * 0.4;
      const distX = this.arena.width * 0.36 + (Math.random() - 0.5) * 140;
      const distY = this.arena.height * 0.34 + (Math.random() - 0.5) * 120;
      const x = Math.max(
        ARENA_MARGIN + 60,
        Math.min(this.arena.width - ARENA_MARGIN - 60, cx + Math.cos(a) * distX)
      );
      const y = Math.max(
        ARENA_MARGIN + 60,
        Math.min(this.arena.height - ARENA_MARGIN - 60, cy + Math.sin(a) * distY)
      );

      if (Math.hypot(x - this.player.x, y - this.player.y) < 230) continue;
      if (this.player2 && Math.hypot(x - this.player2.x, y - this.player2.y) < 230) continue;

      const blocked = this.arena.obstacles.some((o) => pointHitsObstacle(x, y, 28, o));
      if (!blocked) return { x, y };
    }
    return {
      x: idx % 2 === 0 ? ARENA_MARGIN + 80 : this.arena.width - ARENA_MARGIN - 80,
      y: idx % 3 === 0 ? ARENA_MARGIN + 80 : this.arena.height - ARENA_MARGIN - 80,
    };
  }

  private createEnemy(kind: EnemyKind, x: number, y: number): EnemyKnight {
    const scaleMult = 1 + this.arena.index * 0.14;
    const base = {
      id: this.nextId++,
      x,
      y,
      vx: 0,
      vy: 0,
      angle: 0,
      attackTimer: 0.6 + Math.random() * 0.6,
      windupTimer: 0,
      windupAngle: 0,
      windupTargetX: 0,
      windupTargetY: 0,
      specialMode: 'normal' as const,
      dashTimer: 0,
      dashVx: 0,
      dashVy: 0,
      stunTimer: 0,
      slowTimer: 0,
      burnTimer: 0,
      burnTickTimer: 0,
      hitFlashTimer: 0,
      swingTimer: 0,
      walkCycle: Math.random() * 6,
      strafeSign: Math.random() > 0.5 ? 1 : -1,
      strafeTimer: 1.4,
    };

    switch (kind) {
      case 'crossbow':
        return { ...base, kind, name: 'Лицар-арбалетник', radius: 17, hp: Math.round(60 * scaleMult), maxHp: Math.round(60 * scaleMult), speed: 145, damage: Math.round(16 * scaleMult), attackRange: 440, attackCooldown: 2.1, windupMax: 0.52, scoreValue: 130, goldValue: 10 };
      case 'halberdier':
        return { ...base, kind, name: 'Латник з алебардою', radius: 23, hp: Math.round(140 * scaleMult), maxHp: Math.round(140 * scaleMult), speed: 125, damage: Math.round(28 * scaleMult), attackRange: 88, attackCooldown: 1.9, windupMax: 0.58, scoreValue: 220, goldValue: 18 };
      case 'shieldbearer':
        return { ...base, kind, name: 'Щитоносець Ордену', radius: 22, hp: Math.round(150 * scaleMult), maxHp: Math.round(150 * scaleMult), speed: 130, damage: Math.round(22 * scaleMult), attackRange: 95, attackCooldown: 1.75, windupMax: 0.5, scoreValue: 240, goldValue: 20 };
      case 'assassin':
        return { ...base, kind, name: 'Тіньовий Асасин', radius: 16, hp: Math.round(78 * scaleMult), maxHp: Math.round(78 * scaleMult), speed: 232, damage: Math.round(24 * scaleMult), attackRange: 230, attackCooldown: 1.5, windupMax: 0.36, scoreValue: 260, goldValue: 22 };
      case 'pyromancer':
        return { ...base, kind, name: 'Лицар-піромант', radius: 19, hp: Math.round(98 * scaleMult), maxHp: Math.round(98 * scaleMult), speed: 132, damage: Math.round(22 * scaleMult), attackRange: 430, attackCooldown: 2.35, windupMax: 0.62, scoreValue: 280, goldValue: 25 };
      case 'juggernaut':
        return { ...base, kind, name: 'Залізний Колосс', radius: 30, hp: Math.round(310 * scaleMult), maxHp: Math.round(310 * scaleMult), speed: 105, damage: Math.round(36 * scaleMult), attackRange: 138, attackCooldown: 2.2, windupMax: 0.72, scoreValue: 480, goldValue: 42 };
      case 'champion':
        return { ...base, kind, name: 'Темний Чемпіон', radius: 26, hp: Math.round(265 * scaleMult), maxHp: Math.round(265 * scaleMult), speed: 166, damage: Math.round(32 * scaleMult), attackRange: 98, attackCooldown: 1.4, windupMax: 0.46, scoreValue: 500, goldValue: 45 };
      default:
        return { ...base, kind: 'footman', name: 'Піший лицар', radius: 19, hp: Math.round(80 * scaleMult), maxHp: Math.round(80 * scaleMult), speed: 168, damage: Math.round(18 * scaleMult), attackRange: 68, attackCooldown: 1.35, windupMax: 0.42, scoreValue: 100, goldValue: 8 };
    }
  }

  public triggerAttack(index: AttackIndex, playerNum: 1 | 2 = 1): boolean {
    const p = playerNum === 2 ? this.player2 : this.player;
    if (!p || !p.alive || p.hp <= 0 || p.stunTimer > 0) return false;
    if (this.duelRoundPauseTimer > 0) return false;

    // In duel mode both players use balanced PvP stats (or their level in coop/solo)
    const lv = this.mode === 'duel' ? 1 : (this.getUpgradesFor(playerNum).attackLevels[index] ?? 1);
    const stats = getAttackStats(index, lv);
    if (p.cooldowns[index] > 0) return false;
    if (p.stamina < stats.staminaCost) {
      this.spawnFloatingText(p.x, p.y - 32, 'Немає витривалості', '#38BDF8', 0.85);
      return false;
    }

    p.stamina = Math.max(0, p.stamina - stats.staminaCost);
    p.cooldowns[index] = stats.cooldown;
    p.lastUsedAttack = index;

    const onlineIn = this.onlineSimulation
      ? playerNum === 2
        ? this.p2OnlineInput
        : this.p1OnlineInput
      : null;

    const useTouchAim = this.touchActive && playerNum === 1 && !onlineIn;
    const touchAim = useTouchAim ? this.computeTouchAim(p) : null;
    const useMouseAim =
      this.onlineSimulation ||
      useTouchAim ||
      (playerNum === 1 && (this.mode === 'solo' || this.controls.p1AimMode === 'mouse'));
    const targetMouseX = onlineIn
      ? onlineIn.mouseWorldX
      : touchAim
        ? p.x + Math.cos(touchAim.angle) * touchAim.dist
        : this.mouseWorldX;
    const targetMouseY = onlineIn
      ? onlineIn.mouseWorldY
      : touchAim
        ? p.y + Math.sin(touchAim.angle) * touchAim.dist
        : this.mouseWorldY;
    const aimAngle = onlineIn
      ? onlineIn.aimAngle
      : touchAim
        ? touchAim.angle
        : useMouseAim
          ? Math.atan2(targetMouseY - p.y, targetMouseX - p.x)
          : p.angle;
    p.angle = aimAngle;

    const ownerTeam: 'p1' | 'p2' = playerNum === 2 ? 'p2' : 'p1';
    const slashColor = playerNum === 2 ? '#38BDF8' : '#F59E0B';

    switch (index) {
      case 0: {
        sound.playSlash();
        p.swingTimer = 0.2;
        p.swingDuration = 0.2;
        p.swingDir *= -1;
        this.slashes.push({
          x: p.x,
          y: p.y,
          angle: aimAngle,
          arc: Math.PI * 0.72,
          radius: Math.round(stats.range * 0.76),
          color: slashColor,
          timer: 0.16,
          duration: 0.16,
        });
        const hits = this.damageTargetsInArc(
          p,
          aimAngle,
          Math.PI * 0.78,
          stats.range,
          stats.damage,
          190,
          false
        );
        if (hits > 0) {
          p.stamina = Math.min(p.maxStamina, p.stamina + 6 * hits);
        }
        break;
      }
      case 1: {
        sound.playShieldBash();
        p.shieldActiveTimer = 0.65;
        p.dashTimer = 0.18;
        p.dashVx = Math.cos(aimAngle) * 560;
        p.dashVy = Math.sin(aimAngle) * 560;
        p.dashDamage = stats.damage;
        p.dashHitIds.clear();
        this.slashes.push({
          x: p.x + Math.cos(aimAngle) * 18,
          y: p.y + Math.sin(aimAngle) * 18,
          angle: aimAngle,
          arc: Math.PI * 0.6,
          radius: 48,
          color: '#38BDF8',
          timer: 0.22,
          duration: 0.22,
        });
        const stunDur = lv >= 3 ? 1.6 : 1.05;
        this.applyConeBash(p, aimAngle, stats.range, stats.damage, stunDur);
        this.addShake(0.14, 5);
        break;
      }
      case 2: {
        sound.playDash();
        p.invulnTimer = Math.max(p.invulnTimer, 0.28);
        p.dashTimer = 0.26;
        const speed = lv >= 3 ? 930 : 860;
        p.dashVx = Math.cos(aimAngle) * speed;
        p.dashVy = Math.sin(aimAngle) * speed;
        p.dashDamage = stats.damage;
        p.dashHitIds.clear();
        this.spawnBurst(p.x, p.y, '#E2E8F0', 12, 160);
        this.addShake(0.12, 4);
        break;
      }
      case 3: {
        sound.playWhirlwind();
        p.whirlwindTimer = 0.44;
        p.whirlwindTicks = 2;
        this.slashes.push({
          x: p.x,
          y: p.y,
          angle: 0,
          arc: Math.PI * 2,
          radius: stats.range - 10,
          color: playerNum === 2 ? '#38BDF8' : '#FBBF24',
          timer: 0.3,
          duration: 0.3,
          ring: true,
        });
        this.damageTargetsInArc(
          p,
          0,
          Math.PI * 2,
          stats.range,
          Math.round(stats.damage * 0.55),
          220,
          false
        );
        break;
      }
      case 4: {
        sound.playDagger();
        const spread = lv >= 3 ? [-0.24, -0.12, 0, 0.12, 0.24] : [-0.16, 0, 0.16];
        const perDagger = Math.round(stats.damage / 3);
        for (const offset of spread) {
          const a = aimAngle + offset;
          this.projectiles.push({
            id: this.nextId++,
            ownerTeam,
            kind: 'dagger',
            x: p.x + Math.cos(a) * 24,
            y: p.y + Math.sin(a) * 24,
            vx: Math.cos(a) * 700,
            vy: Math.sin(a) * 700,
            radius: 7,
            damage: perDagger,
            life: 0.78,
            maxLife: 0.78,
            piercing: false,
            hitIds: new Set<number>(),
            originX: p.x,
            originY: p.y,
          });
        }
        break;
      }
      case 5: {
        sound.playHammer();
        const slamX = p.x + Math.cos(aimAngle) * 64;
        const slamY = p.y + Math.sin(aimAngle) * 64;
        this.zones.push({
          id: this.nextId++,
          kind: 'hammer',
          ownerTeam,
          x: slamX,
          y: slamY,
          radius: stats.range,
          timer: 0.4,
          duration: 0.4,
          tickTimer: 0,
          damage: stats.damage,
          triggered: true,
        });
        this.applyHammerSlam(p, slamX, slamY, stats.range, stats.damage);
        this.spawnBurst(slamX, slamY, '#FB923C', 20, 260);
        this.addShake(0.24, 9);
        break;
      }
      case 6: {
        sound.playFlame();
        this.projectiles.push({
          id: this.nextId++,
          ownerTeam,
          kind: 'flame',
          x: p.x + Math.cos(aimAngle) * 28,
          y: p.y + Math.sin(aimAngle) * 28,
          vx: Math.cos(aimAngle) * 520,
          vy: Math.sin(aimAngle) * 520,
          radius: 28,
          damage: stats.damage,
          life: 0.92,
          maxLife: 0.92,
          piercing: true,
          hitIds: new Set<number>(),
          originX: p.x,
          originY: p.y,
        });
        this.spawnBurst(
          p.x + Math.cos(aimAngle) * 28,
          p.y + Math.sin(aimAngle) * 28,
          '#F97316',
          12,
          180
        );
        break;
      }
      case 7: {
        sound.playChain();
        this.projectiles.push({
          id: this.nextId++,
          ownerTeam,
          kind: 'chain',
          x: p.x + Math.cos(aimAngle) * 24,
          y: p.y + Math.sin(aimAngle) * 24,
          vx: Math.cos(aimAngle) * 780,
          vy: Math.sin(aimAngle) * 780,
          radius: 12,
          damage: stats.damage,
          life: lv >= 3 ? 0.72 : 0.62,
          maxLife: lv >= 3 ? 0.72 : 0.62,
          piercing: false,
          hitIds: new Set<number>(),
          originX: p.x,
          originY: p.y,
        });
        break;
      }
      case 8: {
        sound.playArrows();
        const targetDist = useMouseAim
          ? Math.min(Math.hypot(targetMouseX - p.x, targetMouseY - p.y), stats.range)
          : 230;
        const tx = Math.max(
          ARENA_MARGIN + 40,
          Math.min(this.arena.width - ARENA_MARGIN - 40, p.x + Math.cos(aimAngle) * targetDist)
        );
        const ty = Math.max(
          ARENA_MARGIN + 40,
          Math.min(this.arena.height - ARENA_MARGIN - 40, p.y + Math.sin(aimAngle) * targetDist)
        );
        this.zones.push({
          id: this.nextId++,
          kind: 'arrows',
          ownerTeam,
          x: tx,
          y: ty,
          radius: lv >= 3 ? 155 : 125,
          timer: 1.05,
          duration: 1.05,
          tickTimer: 0.05,
          damage: Math.round(stats.damage / 4),
          triggered: false,
        });
        break;
      }
      case 9: {
        sound.playJudgment();
        this.zones.push({
          id: this.nextId++,
          kind: 'judgment',
          ownerTeam,
          x: p.x,
          y: p.y,
          radius: stats.range,
          timer: 0.55,
          duration: 0.55,
          tickTimer: 0,
          damage: stats.damage,
          triggered: true,
        });
        const hits = this.damageTargetsInArc(p, 0, Math.PI * 2, stats.range, stats.damage, 420, true);
        if (hits > 0) {
          const healPerHit = this.mode === 'duel' ? 28 : lv >= 4 ? 24 : 15;
          const heal = hits * healPerHit;
          p.hp = Math.min(p.maxHp, p.hp + heal);
          this.spawnFloatingText(p.x, p.y - 36, `+${heal} HP`, '#4ADE80', 1.15);
        }
        this.spawnBurst(p.x, p.y, '#FDE047', 28, 340);
        this.addShake(0.32, 12);
        break;
      }
    }

    return true;
  }

  private getRivalPlayer(attacker: PlayerKnight): PlayerKnight | null {
    if (this.mode !== 'duel') return null;
    return attacker.playerNum === 1 ? this.player2 : this.player;
  }

  private applyConeBash(
    attacker: PlayerKnight,
    aimAngle: number,
    range: number,
    damage: number,
    stunDur: number
  ): void {
    for (const e of this.enemies) {
      const dist = Math.hypot(e.x - attacker.x, e.y - attacker.y);
      if (dist <= range + e.radius) {
        const ang = Math.atan2(e.y - attacker.y, e.x - attacker.x);
        if (Math.abs(angleDiff(ang, aimAngle)) <= Math.PI * 0.45) {
          this.damageEnemy(
            e,
            damage,
            Math.cos(aimAngle) * 380,
            Math.sin(aimAngle) * 380,
            '#38BDF8',
            true,
            true,
            attacker.x,
            attacker.y
          );
          e.stunTimer = Math.max(e.stunTimer, stunDur);
          e.windupTimer = 0;
        }
      }
    }

    const rival = this.getRivalPlayer(attacker);
    if (rival && rival.alive) {
      const dist = Math.hypot(rival.x - attacker.x, rival.y - attacker.y);
      if (dist <= range + rival.radius) {
        const ang = Math.atan2(rival.y - attacker.y, rival.x - attacker.x);
        if (Math.abs(angleDiff(ang, aimAngle)) <= Math.PI * 0.45) {
          this.damagePlayerKnight(
            rival,
            damage,
            Math.cos(aimAngle) * 360,
            Math.sin(aimAngle) * 360
          );
          rival.stunTimer = Math.max(rival.stunTimer, stunDur * 0.75);
        }
      }
    }
  }

  private applyHammerSlam(
    attacker: PlayerKnight,
    slamX: number,
    slamY: number,
    range: number,
    damage: number
  ): void {
    for (const e of this.enemies) {
      const d = Math.hypot(e.x - slamX, e.y - slamY);
      if (d <= range + e.radius) {
        const ang = Math.atan2(e.y - slamY, e.x - slamX);
        this.damageEnemy(
          e,
          damage,
          Math.cos(ang) * 320,
          Math.sin(ang) * 320,
          '#FB923C',
          true,
          true,
          slamX,
          slamY
        );
        e.slowTimer = Math.max(e.slowTimer, 2.5);
      }
    }

    const rival = this.getRivalPlayer(attacker);
    if (rival && rival.alive) {
      const d = Math.hypot(rival.x - slamX, rival.y - slamY);
      if (d <= range + rival.radius) {
        const ang = Math.atan2(rival.y - slamY, rival.x - slamX);
        this.damagePlayerKnight(rival, damage, Math.cos(ang) * 300, Math.sin(ang) * 300);
        rival.slowTimer = Math.max(rival.slowTimer, 2.2);
      }
    }
  }

  private damageTargetsInArc(
    attacker: PlayerKnight,
    angle: number,
    arc: number,
    range: number,
    damage: number,
    knockback: number,
    bypassShield: boolean
  ): number {
    let hits = 0;
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      const dx = e.x - attacker.x;
      const dy = e.y - attacker.y;
      const dist = Math.hypot(dx, dy);
      if (dist <= range + e.radius) {
        const ang = Math.atan2(dy, dx);
        if (arc >= Math.PI * 1.99 || Math.abs(angleDiff(ang, angle)) <= arc / 2) {
          this.damageEnemy(
            e,
            damage,
            Math.cos(ang) * knockback,
            Math.sin(ang) * knockback,
            '#FDE047',
            true,
            bypassShield,
            attacker.x,
            attacker.y
          );
          hits++;
        }
      }
    }

    const rival = this.getRivalPlayer(attacker);
    if (rival && rival.alive) {
      const dx = rival.x - attacker.x;
      const dy = rival.y - attacker.y;
      const dist = Math.hypot(dx, dy);
      if (dist <= range + rival.radius) {
        const ang = Math.atan2(dy, dx);
        if (arc >= Math.PI * 1.99 || Math.abs(angleDiff(ang, angle)) <= arc / 2) {
          this.damagePlayerKnight(
            rival,
            damage,
            Math.cos(ang) * knockback,
            Math.sin(ang) * knockback
          );
          hits++;
        }
      }
    }

    return hits;
  }

  public update(
    dt: number,
    viewW: number,
    viewH: number
  ): 'CONTINUE' | 'ARENA_CLEAR' | 'VICTORY' | 'GAME_OVER' | 'DUEL_OVER' {
    const safeDt = Math.min(dt, 0.05);
    this.time += safeDt;

    if (this.touchActive && !this.onlineSimulation) {
      const aim = this.computeTouchAim(this.player);
      this.mouseWorldX = this.player.x + Math.cos(aim.angle) * aim.dist;
      this.mouseWorldY = this.player.y + Math.sin(aim.angle) * aim.dist;
    } else {
      this.mouseWorldX = this.mouseScreenX / this.camZoom + this.camX;
      this.mouseWorldY = this.mouseScreenY / this.camZoom + this.camY;
    }

    if (this.waveBannerTimer > 0) this.waveBannerTimer = Math.max(0, this.waveBannerTimer - safeDt);
    if (this.shakeTimer > 0) this.shakeTimer = Math.max(0, this.shakeTimer - safeDt);
    if (this.comboTimer > 0) {
      this.comboTimer -= safeDt;
      if (this.comboTimer <= 0) this.combo = 0;
    }

    if (this.mode === 'duel' && this.duelRoundPauseTimer > 0) {
      this.duelRoundPauseTimer -= safeDt;
      this.updateCamera(safeDt, viewW, viewH);
      if (this.duelRoundPauseTimer <= 0) {
        if (this.duelWinner !== null) {
          return 'DUEL_OVER';
        }
        this.duelRound++;
        this.setupDuelRound();
      }
      return 'CONTINUE';
    }

    this.updatePlayerKnight(this.player, this.controls.p1, safeDt);
    if (this.player2) {
      this.updatePlayerKnight(this.player2, this.controls.p2, safeDt);
    }

    // Hold left click or mobile primary sword button for continuous slashes
    if (this.onlineSimulation) {
      if (this.p1OnlineInput.mouseLeftDown && this.player.cooldowns[0] <= 0) {
        this.triggerAttack(0, 1);
      }
      if (this.player2 && this.p2OnlineInput.mouseLeftDown && this.player2.cooldowns[0] <= 0) {
        this.triggerAttack(0, 2);
      }
    } else if (
      this.touchActive &&
      this.touchAttackHold &&
      this.player.cooldowns[0] <= 0
    ) {
      this.triggerAttack(0, 1);
    } else if (
      (this.mode === 'solo' || this.controls.p1AimMode === 'mouse') &&
      this.mouseLeftDown &&
      this.player.cooldowns[0] <= 0
    ) {
      this.triggerAttack(0, 1);
    }

    // Brazier hazard ticks
    this.hazardTickTimer -= safeDt;
    if (this.hazardTickTimer <= 0) {
      this.hazardTickTimer = 0.5;
      const knights = this.player2 ? [this.player, this.player2] : [this.player];
      for (const k of knights) {
        if (!k.alive) continue;
        for (const obs of this.arena.obstacles) {
          if (obs.hazardDps && obs.shape === 'circle' && obs.r) {
            const dist = Math.hypot(k.x - obs.x, k.y - obs.y);
            if (dist < k.radius + obs.r + 12) {
              this.damagePlayerKnight(k, Math.round(obs.hazardDps * 0.5), 0, 0);
            }
          }
        }
      }
    }

    // Duel periodic orb spawns
    if (this.mode === 'duel') {
      this.duelPickupTimer -= safeDt;
      if (this.duelPickupTimer <= 0) {
        this.duelPickupTimer = 9.0;
        const cx = this.arena.width / 2 + (Math.random() - 0.5) * 260;
        const cy = this.arena.height / 2 + (Math.random() - 0.5) * 260;
        const blocked = this.arena.obstacles.some((o) => pointHitsObstacle(cx, cy, 18, o));
        if (!blocked) {
          this.pickups.push({
            id: this.nextId++,
            kind: Math.random() < 0.6 ? 'health' : 'stamina',
            x: cx,
            y: cy,
            radius: 12,
            value: 35,
            life: 16,
            bobPhase: Math.random() * 6,
          });
        }
      }
    }

    this.updateEnemies(safeDt);
    this.updateProjectiles(safeDt);
    this.updateZones(safeDt);
    this.updatePickups(safeDt);

    for (let i = this.slashes.length - 1; i >= 0; i--) {
      this.slashes[i].timer -= safeDt;
      if (this.slashes[i].timer <= 0) this.slashes.splice(i, 1);
    }
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.x += pt.vx * safeDt;
      pt.y += pt.vy * safeDt;
      pt.vx *= 0.92;
      pt.vy *= 0.92;
      pt.life -= safeDt;
      if (pt.life <= 0) this.particles.splice(i, 1);
    }
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.y += ft.vy * safeDt;
      ft.life -= safeDt;
      if (ft.life <= 0) this.floatingTexts.splice(i, 1);
    }

    this.updateCamera(safeDt, viewW, viewH);

    // Duel win check
    if (this.mode === 'duel' && this.player2) {
      if (!this.player.alive || !this.player2.alive) {
        const roundWinner: 1 | 2 = this.player.alive ? 1 : 2;
        if (roundWinner === 1) this.duelScoreP1++;
        else this.duelScoreP2++;
        sound.playWaveClear();
        this.awardGold(35);

        const needed = Math.ceil(this.duelMaxRounds / 2);
        if (this.duelScoreP1 >= needed) {
          this.duelWinner = 1;
          this.waveBannerText = 'Гравець 1 переміг у дуелі!';
        } else if (this.duelScoreP2 >= needed) {
          this.duelWinner = 2;
          this.waveBannerText = 'Гравець 2 переміг у дуелі!';
        } else {
          this.waveBannerText = `Раунд за Гравцем ${roundWinner}!`;
        }
        this.waveBannerTimer = 2.0;
        this.duelRoundPauseTimer = 1.75;
        return 'CONTINUE';
      }
      return 'CONTINUE';
    }

    // Solo / Co-op death check
    const anyAlive = this.player.alive || (this.player2 !== null && this.player2.alive);
    if (!anyAlive) {
      sound.playDefeat();
      return 'GAME_OVER';
    }

    // Wave progression
    if (this.enemies.length === 0) {
      if (!this.waveClearedPending) {
        this.waveClearedPending = true;
        this.betweenWaveTimer = 1.25;
        if (this.waveIndex + 1 < this.arena.waves.length) {
          sound.playWaveClear();
          const waveBonus = 25 + this.arena.index * 8;
          this.awardGold(waveBonus);
          this.waveBannerText = `Хвилю відбито! +${waveBonus} золота`;
          this.waveBannerTimer = 1.2;
          // Revive fallen co-op partner between waves
          if (this.mode === 'coop') {
            if (!this.player.alive) {
              this.player.alive = true;
              this.player.hp = Math.round(this.player.maxHp * 0.6);
            }
            if (this.player2 && !this.player2.alive) {
              this.player2.alive = true;
              this.player2.hp = Math.round(this.player2.maxHp * 0.6);
            }
          }
        }
      } else {
        this.betweenWaveTimer -= safeDt;
        if (this.betweenWaveTimer <= 0) {
          this.waveClearedPending = false;
          if (this.waveIndex + 1 < this.arena.waves.length) {
            this.spawnWave(this.waveIndex + 1);
          } else {
            sound.playWaveClear();
            const clearBonus = 60 + this.arena.index * 15;
            this.awardGold(clearBonus);
            if (this.arena.index + 1 >= ARENAS.length) {
              return 'VICTORY';
            }
            return 'ARENA_CLEAR';
          }
        }
      }
    }

    return 'CONTINUE';
  }

  private updatePlayerKnight(p: PlayerKnight, cfg: PlayerControlsConfig, dt: number): void {
    if (!p.alive) return;

    for (let i = 0; i < p.cooldowns.length; i++) {
      if (p.cooldowns[i] > 0) p.cooldowns[i] = Math.max(0, p.cooldowns[i] - dt);
    }
    if (p.invulnTimer > 0) p.invulnTimer = Math.max(0, p.invulnTimer - dt);
    if (p.shieldActiveTimer > 0) p.shieldActiveTimer = Math.max(0, p.shieldActiveTimer - dt);
    if (p.swingTimer > 0) p.swingTimer = Math.max(0, p.swingTimer - dt);
    if (p.hitFlashTimer > 0) p.hitFlashTimer = Math.max(0, p.hitFlashTimer - dt);
    if (p.slowTimer > 0) p.slowTimer = Math.max(0, p.slowTimer - dt);
    if (p.stunTimer > 0) p.stunTimer = Math.max(0, p.stunTimer - dt);

    if (p.burnTimer > 0) {
      p.burnTimer -= dt;
      p.burnTickTimer -= dt;
      if (p.burnTickTimer <= 0) {
        p.burnTickTimer = 0.5;
        this.damagePlayerKnight(p, 7, 0, 0);
        if (!p.alive) return;
      }
    }

    if (p.whirlwindTimer > 0) {
      p.whirlwindTimer -= dt;
      if (p.whirlwindTicks === 2 && p.whirlwindTimer <= 0.2) {
        p.whirlwindTicks = 1;
        const lv = this.mode === 'duel' ? 1 : (this.getUpgradesFor(p.playerNum).attackLevels[3] ?? 1);
        const stats = getAttackStats(3, lv);
        this.damageTargetsInArc(p, 0, Math.PI * 2, stats.range, Math.round(stats.damage * 0.55), 220, false);
      }
    }

    p.stamina = Math.min(p.maxStamina, p.stamina + p.staminaRegen * dt);

    // Decay knockback
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= Math.pow(0.02, dt);
    p.vy *= Math.pow(0.02, dt);

    if (p.stunTimer > 0) {
      resolveCircleObstacles(p, this.arena);
      return;
    }

    const onlineIn = this.onlineSimulation
      ? p.playerNum === 2
        ? this.p2OnlineInput
        : this.p1OnlineInput
      : null;

    const useTouchAim = this.touchActive && p.playerNum === 1 && !onlineIn;
    const useMouseAim =
      this.onlineSimulation ||
      (p.playerNum === 1 && (this.mode === 'solo' || this.controls.p1AimMode === 'mouse'));

    if (onlineIn) {
      p.angle = onlineIn.aimAngle;
    } else if (useTouchAim) {
      p.angle = this.computeTouchAim(p).angle;
    } else if (useMouseAim) {
      p.angle = Math.atan2(this.mouseWorldY - p.y, this.mouseWorldX - p.x);
    }

    if (p.dashTimer > 0) {
      p.dashTimer -= dt;
      p.x += p.dashVx * dt;
      p.y += p.dashVy * dt;
      resolveCircleObstacles(p, this.arena);

      for (const e of this.enemies) {
        if (p.dashHitIds.has(e.id)) continue;
        if (Math.hypot(e.x - p.x, e.y - p.y) <= p.radius + e.radius + 10) {
          p.dashHitIds.add(e.id);
          const ang = Math.atan2(p.dashVy, p.dashVx);
          this.damageEnemy(
            e,
            p.dashDamage,
            Math.cos(ang) * 260,
            Math.sin(ang) * 260,
            '#FDE047',
            true,
            true,
            p.x,
            p.y
          );
        }
      }

      const rival = this.getRivalPlayer(p);
      if (rival && rival.alive && !p.dashHitIds.has(-rival.playerNum)) {
        if (Math.hypot(rival.x - p.x, rival.y - p.y) <= p.radius + rival.radius + 10) {
          p.dashHitIds.add(-rival.playerNum);
          const ang = Math.atan2(p.dashVy, p.dashVx);
          this.damagePlayerKnight(rival, p.dashDamage, Math.cos(ang) * 260, Math.sin(ang) * 260);
        }
      }
    } else {
      let mx = 0;
      let my = 0;
      if (onlineIn) {
        mx = onlineIn.mx;
        my = onlineIn.my;
      } else if (this.mode === 'solo') {
        if (this.keys.has(cfg.up) || this.keys.has('ArrowUp')) my -= 1;
        if (this.keys.has(cfg.down) || this.keys.has('ArrowDown')) my += 1;
        if (this.keys.has(cfg.left) || this.keys.has('ArrowLeft')) mx -= 1;
        if (this.keys.has(cfg.right) || this.keys.has('ArrowRight')) mx += 1;
      } else {
        if (this.keys.has(cfg.up)) my -= 1;
        if (this.keys.has(cfg.down)) my += 1;
        if (this.keys.has(cfg.left)) mx -= 1;
        if (this.keys.has(cfg.right)) mx += 1;
      }

      if (!onlineIn && this.touchActive && p.playerNum === 1) {
        mx += this.touchMoveX;
        my += this.touchMoveY;
      }

      if (mx !== 0 || my !== 0) {
        const len = Math.hypot(mx, my);
        if (len > 1 || (!onlineIn && !this.touchActive)) {
          mx /= len;
          my /= len;
        }
        const moveSpd = p.speed * (p.slowTimer > 0 ? 0.55 : 1);
        p.x += mx * moveSpd * dt;
        p.y += my * moveSpd * dt;
        p.walkCycle += dt * 7;
        if (!useMouseAim) {
          p.angle = Math.atan2(my, mx);
        }
      }
      resolveCircleObstacles(p, this.arena);
    }
  }

  public computeTouchAim(p: PlayerKnight): { angle: number; dist: number; hasTarget: boolean } {
    if (this.touchAimAngle !== null) {
      return { angle: this.touchAimAngle, dist: 230, hasTarget: false };
    }
    let bestDist = 620;
    let bestX = 0;
    let bestY = 0;
    let found = false;

    for (const e of this.enemies) {
      const d = Math.hypot(e.x - p.x, e.y - p.y);
      if (d < bestDist) {
        bestDist = d;
        bestX = e.x;
        bestY = e.y;
        found = true;
      }
    }

    const rival = this.getRivalPlayer(p);
    if (rival && rival.alive) {
      const d = Math.hypot(rival.x - p.x, rival.y - p.y);
      if (d < bestDist) {
        bestDist = d;
        bestX = rival.x;
        bestY = rival.y;
        found = true;
      }
    }

    if (found) {
      return {
        angle: Math.atan2(bestY - p.y, bestX - p.x),
        dist: Math.max(90, Math.min(420, bestDist)),
        hasTarget: true,
      };
    }

    if (Math.hypot(this.touchMoveX, this.touchMoveY) > 0.14) {
      return {
        angle: Math.atan2(this.touchMoveY, this.touchMoveX),
        dist: 210,
        hasTarget: false,
      };
    }

    return { angle: p.angle, dist: 210, hasTarget: false };
  }

  private updateCamera(dt: number, viewW: number, viewH: number): void {
    const p1 = this.player;
    const p2 = this.player2;
    const lerp = 1 - Math.pow(0.001, dt);
    const mobileBaseZoom = Math.max(0.55, Math.min(1, Math.min(viewW / 920, viewH / 560)));

    if (this.mode !== 'solo' && p2 && (p1.alive || p2.alive)) {
      let targetZoom = mobileBaseZoom;
      let focusX = p1.alive ? p1.x : p2.x;
      let focusY = p1.alive ? p1.y : p2.y;

      if (p1.alive && p2.alive) {
        focusX = (p1.x + p2.x) / 2;
        focusY = (p1.y + p2.y) / 2;
        const spanX = Math.abs(p1.x - p2.x) + 460;
        const spanY = Math.abs(p1.y - p2.y) + 380;
        const zoomX = viewW / spanX;
        const zoomY = viewH / spanY;
        targetZoom = Math.max(0.48, Math.min(mobileBaseZoom, Math.min(zoomX, zoomY)));
      }

      this.camZoom += (targetZoom - this.camZoom) * lerp;
      const worldW = viewW / this.camZoom;
      const worldH = viewH / this.camZoom;
      const targetCamX = Math.max(0, Math.min(Math.max(0, this.arena.width - worldW), focusX - worldW / 2));
      const targetCamY = Math.max(0, Math.min(Math.max(0, this.arena.height - worldH), focusY - worldH / 2));
      this.camX += (targetCamX - this.camX) * lerp;
      this.camY += (targetCamY - this.camY) * lerp;
    } else {
      this.camZoom += (mobileBaseZoom - this.camZoom) * lerp;
      const worldW = viewW / this.camZoom;
      const worldH = viewH / this.camZoom;
      const targetCamX = Math.max(0, Math.min(Math.max(0, this.arena.width - worldW), p1.x - worldW / 2));
      const targetCamY = Math.max(0, Math.min(Math.max(0, this.arena.height - worldH), p1.y - worldH / 2));
      this.camX += (targetCamX - this.camX) * lerp;
      this.camY += (targetCamY - this.camY) * lerp;
    }

    if (this.shakeTimer > 0) {
      this.camX += (Math.random() - 0.5) * this.shakeIntensity;
      this.camY += (Math.random() - 0.5) * this.shakeIntensity;
    }
  }

  private getNearestLivingPlayer(x: number, y: number): PlayerKnight {
    if (this.player2 && this.player2.alive) {
      if (!this.player.alive) return this.player2;
      const d1 = Math.hypot(this.player.x - x, this.player.y - y);
      const d2 = Math.hypot(this.player2.x - x, this.player2.y - y);
      return d2 < d1 ? this.player2 : this.player;
    }
    return this.player;
  }

  private awardGold(amount: number): void {
    this.runGold += amount;
    this.totalGold += amount;
  }

  private updateEnemies(dt: number): void {
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      const p = this.getNearestLivingPlayer(e.x, e.y);

      if (e.hitFlashTimer > 0) e.hitFlashTimer = Math.max(0, e.hitFlashTimer - dt);
      if (e.swingTimer > 0) e.swingTimer = Math.max(0, e.swingTimer - dt);
      if (e.slowTimer > 0) e.slowTimer = Math.max(0, e.slowTimer - dt);

      if (e.burnTimer > 0) {
        e.burnTimer -= dt;
        e.burnTickTimer -= dt;
        if (e.burnTickTimer <= 0) {
          e.burnTickTimer = 0.5;
          const flameLv = this.upgrades.attackLevels[6] ?? 1;
          this.damageEnemy(e, flameLv >= 4 ? 12 : 7, 0, 0, '#F97316', false, true, e.x, e.y);
          if (e.hp <= 0) continue;
        }
      }

      if (e.dashTimer > 0) {
        e.dashTimer -= dt;
        e.x += e.dashVx * dt;
        e.y += e.dashVy * dt;
        resolveCircleObstacles(e, this.arena);
        if (p.alive && Math.hypot(p.x - e.x, p.y - e.y) <= p.radius + e.radius + 8) {
          this.damagePlayerKnight(p, e.damage, 0, 0);
          e.dashTimer = 0;
        }
        continue;
      }

      e.x += e.vx * dt;
      e.y += e.vy * dt;
      e.vx *= Math.pow(0.02, dt);
      e.vy *= Math.pow(0.02, dt);

      if (e.stunTimer > 0) {
        e.stunTimer -= dt;
        resolveCircleObstacles(e, this.arena);
        continue;
      }

      const dx = p.x - e.x;
      const dy = p.y - e.y;
      const dist = Math.hypot(dx, dy) || 1;
      const dirToPlayer = Math.atan2(dy, dx);

      if (e.windupTimer > 0) {
        e.windupTimer -= dt;
        e.angle = e.windupAngle;
        if (e.windupTimer <= 0) {
          this.executeEnemyAttack(e, p);
        }
        resolveCircleObstacles(e, this.arena);
        continue;
      }

      e.angle = dirToPlayer;
      if (e.attackTimer > 0) e.attackTimer -= dt;

      const moveSpeed = e.speed * (e.slowTimer > 0 ? 0.5 : 1);
      const los = hasLineOfSight(e.x, e.y, p.x, p.y, this.arena);

      if (e.kind === 'crossbow' || e.kind === 'pyromancer') {
        const idealMin = e.kind === 'pyromancer' ? 240 : 220;
        const idealMax = 390;
        e.strafeTimer -= dt;
        if (e.strafeTimer <= 0) {
          e.strafeTimer = 1.2 + Math.random() * 1.4;
          e.strafeSign *= -1;
        }
        let moveAngle = dirToPlayer;
        if (dist < idealMin && los) {
          moveAngle = dirToPlayer + Math.PI;
        } else if (dist <= idealMax && los) {
          moveAngle = dirToPlayer + (Math.PI / 2) * e.strafeSign;
        } else if (!los) {
          moveAngle = this.steerAroundObstacles(e, dirToPlayer);
        }

        e.x += Math.cos(moveAngle) * moveSpeed * dt;
        e.y += Math.sin(moveAngle) * moveSpeed * dt;

        if (dist <= e.attackRange && los && e.attackTimer <= 0) {
          e.windupTimer = e.windupMax;
          e.windupAngle = dirToPlayer;
          e.windupTargetX = p.x;
          e.windupTargetY = p.y;
          e.specialMode = e.kind === 'pyromancer' && Math.random() < 0.45 ? 'firezone' : 'normal';
          if (e.specialMode === 'firezone') {
            this.zones.push({
              id: this.nextId++,
              kind: 'enemy_fire',
              ownerTeam: 'enemy',
              x: p.x,
              y: p.y,
              radius: 78,
              timer: 0.85,
              duration: 0.85,
              tickTimer: 0,
              damage: Math.round(e.damage * 1.25),
              triggered: false,
            });
          }
          e.attackTimer = e.attackCooldown;
        }
      } else if (e.kind === 'assassin') {
        e.strafeTimer -= dt;
        if (e.strafeTimer <= 0) {
          e.strafeTimer = 0.7 + Math.random() * 0.7;
          e.strafeSign *= -1;
        }
        const flankAngle =
          dist > 150
            ? this.steerAroundObstacles(e, dirToPlayer + e.strafeSign * 0.35)
            : this.steerAroundObstacles(e, dirToPlayer);
        e.x += Math.cos(flankAngle) * moveSpeed * dt;
        e.y += Math.sin(flankAngle) * moveSpeed * dt;
        e.walkCycle += dt * 9;

        if (dist <= e.attackRange && e.attackTimer <= 0 && los) {
          e.windupTimer = e.windupMax;
          e.windupAngle = dirToPlayer;
          e.specialMode = dist > 78 ? 'dash' : 'normal';
          e.attackTimer = e.attackCooldown;
        }
      } else {
        if (dist > e.attackRange * 0.82 || !los) {
          const moveAngle = this.steerAroundObstacles(e, dirToPlayer);
          e.x += Math.cos(moveAngle) * moveSpeed * dt;
          e.y += Math.sin(moveAngle) * moveSpeed * dt;
          e.walkCycle += dt * 6;
        }
        if (dist <= e.attackRange && e.attackTimer <= 0 && los) {
          e.windupTimer = e.windupMax;
          e.windupAngle = dirToPlayer;
          if (e.kind === 'juggernaut') {
            e.specialMode = 'slam';
          } else if (e.kind === 'champion' && Math.random() < 0.4) {
            e.specialMode = 'slam';
          } else {
            e.specialMode = 'normal';
          }
          e.attackTimer = e.attackCooldown;
        }
      }

      resolveCircleObstacles(e, this.arena);
    }

    for (let i = 0; i < this.enemies.length; i++) {
      for (let j = i + 1; j < this.enemies.length; j++) {
        const a = this.enemies[i];
        const b = this.enemies[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const minDist = a.radius + b.radius + 4;
        const dSq = dx * dx + dy * dy;
        if (dSq < minDist * minDist) {
          const d = Math.sqrt(dSq) || 0.01;
          const push = (minDist - d) * 0.5;
          const nx = dx / d;
          const ny = dy / d;
          a.x -= nx * push;
          a.y -= ny * push;
          b.x += nx * push;
          b.y += ny * push;
        }
      }
    }
  }

  private steerAroundObstacles(e: EnemyKnight, desiredAngle: number): number {
    const probeDist = e.radius + 36;
    const offsets = [0, 0.55, -0.55, 1.1, -1.1, 1.65, -1.65];
    for (const off of offsets) {
      const a = desiredAngle + off;
      const tx = e.x + Math.cos(a) * probeDist;
      const ty = e.y + Math.sin(a) * probeDist;
      if (
        tx < ARENA_MARGIN + e.radius ||
        tx > this.arena.width - ARENA_MARGIN - e.radius ||
        ty < ARENA_MARGIN + e.radius ||
        ty > this.arena.height - ARENA_MARGIN - e.radius
      ) {
        continue;
      }
      const blocked = this.arena.obstacles.some((o) => pointHitsObstacle(tx, ty, e.radius + 4, o));
      if (!blocked) return a;
    }
    return desiredAngle + e.strafeSign * 1.4;
  }

  private executeEnemyAttack(e: EnemyKnight, _target: PlayerKnight): void {
    const players = this.player2 ? [this.player, this.player2] : [this.player];

    if (e.kind === 'crossbow') {
      sound.playDagger();
      this.projectiles.push({
        id: this.nextId++,
        ownerTeam: 'enemy',
        kind: 'bolt',
        x: e.x + Math.cos(e.windupAngle) * 20,
        y: e.y + Math.sin(e.windupAngle) * 20,
        vx: Math.cos(e.windupAngle) * 460,
        vy: Math.sin(e.windupAngle) * 460,
        radius: 6,
        damage: e.damage,
        life: 1.3,
        maxLife: 1.3,
        piercing: false,
        hitIds: new Set<number>(),
        originX: e.x,
        originY: e.y,
      });
      return;
    }

    if (e.kind === 'pyromancer') {
      if (e.specialMode === 'normal') {
        sound.playFlame();
        const fan = [-0.22, 0, 0.22];
        for (const off of fan) {
          const a = e.windupAngle + off;
          this.projectiles.push({
            id: this.nextId++,
            ownerTeam: 'enemy',
            kind: 'fireball',
            x: e.x + Math.cos(a) * 22,
            y: e.y + Math.sin(a) * 22,
            vx: Math.cos(a) * 340,
            vy: Math.sin(a) * 340,
            radius: 10,
            damage: e.damage,
            life: 1.5,
            maxLife: 1.5,
            piercing: false,
            hitIds: new Set<number>(),
            originX: e.x,
            originY: e.y,
          });
        }
      }
      return;
    }

    if (e.specialMode === 'dash') {
      sound.playDash();
      e.dashTimer = 0.22;
      e.dashVx = Math.cos(e.windupAngle) * 760;
      e.dashVy = Math.sin(e.windupAngle) * 760;
      this.spawnBurst(e.x, e.y, '#E879F9', 8, 120);
      return;
    }

    if (e.specialMode === 'slam') {
      sound.playHammer();
      const slamRadius = e.kind === 'juggernaut' ? 145 : 110;
      this.slashes.push({
        x: e.x,
        y: e.y,
        angle: 0,
        arc: Math.PI * 2,
        radius: slamRadius,
        color: e.kind === 'juggernaut' ? '#EF4444' : '#FACC15',
        timer: 0.28,
        duration: 0.28,
        ring: true,
      });
      this.spawnBurst(e.x, e.y, '#EF4444', 18, 210);
      this.addShake(0.2, 7);
      for (const pl of players) {
        if (pl.alive && Math.hypot(pl.x - e.x, pl.y - e.y) <= slamRadius + pl.radius) {
          this.damagePlayerKnight(pl, e.damage, 0, 0);
        }
      }
      return;
    }

    e.swingTimer = 0.22;
    sound.playSlash();
    const arc = e.kind === 'halberdier' ? Math.PI * 0.9 : Math.PI * 0.65;
    this.slashes.push({
      x: e.x,
      y: e.y,
      angle: e.windupAngle,
      arc,
      radius: e.attackRange - 10,
      color: e.kind === 'champion' ? '#FACC15' : '#EF4444',
      timer: 0.16,
      duration: 0.16,
    });

    for (const pl of players) {
      if (!pl.alive) continue;
      const dist = Math.hypot(pl.x - e.x, pl.y - e.y);
      if (dist <= e.attackRange + pl.radius) {
        const ang = Math.atan2(pl.y - e.y, pl.x - e.x);
        if (Math.abs(angleDiff(ang, e.windupAngle)) <= arc / 2 + 0.18) {
          this.damagePlayerKnight(pl, e.damage, 0, 0);
        }
      }
    }
  }

  private updateProjectiles(dt: number): void {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const proj = this.projectiles[i];
      proj.life -= dt;
      if (proj.life <= 0) {
        this.projectiles.splice(i, 1);
        continue;
      }

      proj.x += proj.vx * dt;
      proj.y += proj.vy * dt;

      if (
        proj.x < ARENA_MARGIN ||
        proj.x > this.arena.width - ARENA_MARGIN ||
        proj.y < ARENA_MARGIN ||
        proj.y > this.arena.height - ARENA_MARGIN
      ) {
        this.spawnBurst(proj.x, proj.y, '#CBD5E1', 5, 90);
        this.projectiles.splice(i, 1);
        continue;
      }

      const hitWall = this.arena.obstacles.some((o) => pointHitsObstacle(proj.x, proj.y, proj.radius, o));
      if (hitWall) {
        this.spawnBurst(
          proj.x,
          proj.y,
          proj.kind === 'flame' || proj.kind === 'fireball' ? '#F97316' : '#94A3B8',
          6,
          110
        );
        this.projectiles.splice(i, 1);
        continue;
      }

      if (proj.ownerTeam !== 'enemy') {
        const caster = proj.ownerTeam === 'p2' && this.player2 ? this.player2 : this.player;
        let removed = false;

        // Check enemies
        for (let j = this.enemies.length - 1; j >= 0; j--) {
          const e = this.enemies[j];
          if (proj.hitIds.has(e.id)) continue;
          if (Math.hypot(e.x - proj.x, e.y - proj.y) <= e.radius + proj.radius) {
            proj.hitIds.add(e.id);
            if (proj.kind === 'chain') {
              const pullDx = caster.x - e.x;
              const pullDy = caster.y - e.y;
              const pullDist = Math.hypot(pullDx, pullDy) || 1;
              const targetDist = Math.max(0, pullDist - 62);
              const pullFactor = e.kind === 'juggernaut' ? 0.35 : 0.85;
              e.x += (pullDx / pullDist) * targetDist * pullFactor;
              e.y += (pullDy / pullDist) * targetDist * pullFactor;
              resolveCircleObstacles(e, this.arena);
              e.stunTimer = Math.max(e.stunTimer, 1.0);
              e.windupTimer = 0;
              this.damageEnemy(e, proj.damage, 0, 0, '#CBD5E1', true, true, caster.x, caster.y);
              this.spawnFloatingText(e.x, e.y - 26, 'Притягнуто!', '#E2E8F0', 0.9);
              this.projectiles.splice(i, 1);
              removed = true;
              break;
            } else if (proj.kind === 'flame') {
              e.burnTimer = 3.0;
              e.burnTickTimer = 0.4;
              this.damageEnemy(e, proj.damage, proj.vx * 0.25, proj.vy * 0.25, '#F97316', true, true, caster.x, caster.y);
            } else {
              this.damageEnemy(e, proj.damage, proj.vx * 0.16, proj.vy * 0.16, '#E2E8F0', true, false, proj.originX, proj.originY);
            }
            if (!proj.piercing) {
              this.projectiles.splice(i, 1);
              removed = true;
              break;
            }
          }
        }
        if (removed) continue;

        // Check rival knight in duel mode
        const rival = this.getRivalPlayer(caster);
        if (
          rival &&
          rival.alive &&
          !proj.hitIds.has(-rival.playerNum) &&
          Math.hypot(rival.x - proj.x, rival.y - proj.y) <= rival.radius + proj.radius
        ) {
          proj.hitIds.add(-rival.playerNum);
          if (proj.kind === 'chain') {
            const pullDx = caster.x - rival.x;
            const pullDy = caster.y - rival.y;
            const pullDist = Math.hypot(pullDx, pullDy) || 1;
            const targetDist = Math.max(0, pullDist - 62);
            rival.x += (pullDx / pullDist) * targetDist * 0.78;
            rival.y += (pullDy / pullDist) * targetDist * 0.78;
            resolveCircleObstacles(rival, this.arena);
            rival.stunTimer = Math.max(rival.stunTimer, 0.85);
            this.damagePlayerKnight(rival, proj.damage, 0, 0);
            this.spawnFloatingText(rival.x, rival.y - 26, 'Притягнуто!', '#E2E8F0', 0.9);
            this.projectiles.splice(i, 1);
            continue;
          } else if (proj.kind === 'flame') {
            rival.burnTimer = 2.5;
            rival.burnTickTimer = 0.5;
            this.damagePlayerKnight(rival, proj.damage, proj.vx * 0.22, proj.vy * 0.22);
          } else {
            this.damagePlayerKnight(rival, proj.damage, proj.vx * 0.15, proj.vy * 0.15);
          }
          if (!proj.piercing) {
            this.projectiles.splice(i, 1);
            continue;
          }
        }
      } else {
        const players = this.player2 ? [this.player, this.player2] : [this.player];
        for (const pl of players) {
          if (pl.alive && Math.hypot(pl.x - proj.x, pl.y - proj.y) <= pl.radius + proj.radius) {
            this.damagePlayerKnight(pl, proj.damage, 0, 0);
            this.projectiles.splice(i, 1);
            break;
          }
        }
      }
    }
  }

  private updateZones(dt: number): void {
    const players = this.player2 ? [this.player, this.player2] : [this.player];
    for (let i = this.zones.length - 1; i >= 0; i--) {
      const z = this.zones[i];
      z.timer -= dt;
      if (z.kind === 'arrows') {
        z.tickTimer -= dt;
        if (z.tickTimer <= 0) {
          z.tickTimer = 0.24;
          for (let j = this.enemies.length - 1; j >= 0; j--) {
            const e = this.enemies[j];
            if (Math.hypot(e.x - z.x, e.y - z.y) <= z.radius + e.radius) {
              this.damageEnemy(e, z.damage, 0, 0, '#4ADE80', true, true, z.x, z.y);
            }
          }
          if (this.mode === 'duel') {
            for (const pl of players) {
              if (!pl.alive) continue;
              const plTeam = pl.playerNum === 1 ? 'p1' : 'p2';
              if (plTeam !== z.ownerTeam && Math.hypot(pl.x - z.x, pl.y - z.y) <= z.radius + pl.radius) {
                this.damagePlayerKnight(pl, z.damage, 0, 0);
              }
            }
          }
        }
      } else if (z.kind === 'enemy_fire' && z.timer <= 0 && !z.triggered) {
        z.triggered = true;
        sound.playFlame();
        this.spawnBurst(z.x, z.y, '#F97316', 18, 220);
        for (const pl of players) {
          if (pl.alive && Math.hypot(pl.x - z.x, pl.y - z.y) <= z.radius + pl.radius) {
            this.damagePlayerKnight(pl, z.damage, 0, 0);
          }
        }
      }
      if (z.timer <= 0) {
        this.zones.splice(i, 1);
      }
    }
  }

  private updatePickups(dt: number): void {
    const players = this.player2 ? [this.player, this.player2] : [this.player];
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const item = this.pickups[i];
      item.life -= dt;
      if (item.life <= 0) {
        this.pickups.splice(i, 1);
        continue;
      }
      for (const pl of players) {
        if (!pl.alive) continue;
        if (Math.hypot(pl.x - item.x, pl.y - item.y) <= pl.radius + item.radius + 10) {
          sound.playPickup();
          if (item.kind === 'health') {
            pl.hp = Math.min(pl.maxHp, pl.hp + item.value);
            this.spawnFloatingText(pl.x, pl.y - 28, `+${item.value} HP`, '#4ADE80', 1);
          } else if (item.kind === 'stamina') {
            pl.stamina = Math.min(pl.maxStamina, pl.stamina + item.value);
            this.spawnFloatingText(pl.x, pl.y - 28, `+${item.value} Сили`, '#38BDF8', 1);
          } else {
            this.awardGold(item.value);
            this.spawnFloatingText(pl.x, pl.y - 28, `+${item.value} зол.`, '#FDE047', 1.05);
          }
          this.pickups.splice(i, 1);
          break;
        }
      }
    }
  }

  private damageEnemy(
    e: EnemyKnight,
    amount: number,
    kbX: number,
    kbY: number,
    color = '#F8FAFC',
    playHitSfx = true,
    bypassShield = false,
    srcX = this.player.x,
    srcY = this.player.y
  ): void {
    let finalDmg = amount;
    let blockedFrontal = false;

    if (e.kind === 'shieldbearer' && e.stunTimer <= 0 && !bypassShield) {
      const attackDir = Math.atan2(srcY - e.y, srcX - e.x);
      if (Math.abs(angleDiff(attackDir, e.angle)) < Math.PI * 0.45) {
        finalDmg = Math.max(4, Math.round(amount * 0.35));
        blockedFrontal = true;
      }
    }

    e.hp -= finalDmg;
    e.hitFlashTimer = 0.1;
    const kbMult = e.kind === 'juggernaut' ? 0.25 : 1;
    e.vx += kbX * kbMult;
    e.vy += kbY * kbMult;
    if (playHitSfx) {
      if (blockedFrontal) sound.playChain();
      else sound.playHit();
    }
    this.spawnFloatingText(
      e.x,
      e.y - e.radius - 10,
      blockedFrontal ? `Щит -${finalDmg}` : `-${finalDmg}`,
      blockedFrontal ? '#93C5FD' : color,
      finalDmg >= 50 ? 1.25 : 1
    );
    this.spawnBurst(e.x, e.y, blockedFrontal ? '#93C5FD' : color, 7, 130);

    if (e.hp <= 0) {
      const idx = this.enemies.indexOf(e);
      if (idx !== -1) this.enemies.splice(idx, 1);
      this.kills++;
      this.combo++;
      this.comboTimer = 4.0;
      const gained = e.scoreValue + Math.min(200, (this.combo - 1) * 20);
      this.score += gained;
      this.awardGold(e.goldValue);
      this.spawnBurst(e.x, e.y, '#EF4444', 16, 200);
      this.spawnFloatingText(e.x, e.y - 24, `+${e.goldValue} зол.`, '#FBBF24', 1.05);

      const roll = Math.random();
      if (roll < 0.45) {
        const kind: Pickup['kind'] =
          roll < 0.18 ? 'health' : roll < 0.3 ? 'stamina' : 'gold';
        this.pickups.push({
          id: this.nextId++,
          kind,
          x: e.x,
          y: e.y,
          radius: 11,
          value: kind === 'health' ? 28 : kind === 'stamina' ? 38 : Math.round(e.goldValue * 0.8),
          life: 16,
          bobPhase: Math.random() * Math.PI * 2,
        });
      }
    }
  }

  private damagePlayerKnight(
    p: PlayerKnight,
    amount: number,
    kbX: number,
    kbY: number
  ): void {
    if (!p.alive || p.invulnTimer > 0) return;

    if (p.shieldActiveTimer > 0) {
      sound.playChain();
      this.spawnFloatingText(p.x, p.y - 30, 'Блок!', '#38BDF8', 1.05);
      this.spawnBurst(p.x, p.y, '#38BDF8', 8, 130);
      return;
    }

    p.hp = Math.max(0, p.hp - amount);
    p.hitFlashTimer = 0.15;
    p.invulnTimer = this.mode === 'duel' ? 0.15 : 0.25;
    p.vx += kbX;
    p.vy += kbY;
    sound.playPlayerHurt();
    this.addShake(0.18, 7);
    this.spawnFloatingText(p.x, p.y - 30, `-${amount}`, '#EF4444', 1.1);
    this.spawnBurst(p.x, p.y, '#EF4444', 10, 150);

    if (p.hp <= 0) {
      p.alive = false;
      this.spawnBurst(p.x, p.y, p.playerNum === 2 ? '#38BDF8' : '#F59E0B', 22, 240);
    }
  }

  private spawnBurst(x: number, y: number, color: string, count: number, speed: number): void {
    if (this.onlineSimulation) {
      this.pendingBursts.push({ x, y, color, count, speed });
      return;
    }
    const maxParticles = 180;
    const actualCount = this.touchActive ? Math.min(count, 8) : count;
    for (let i = 0; i < actualCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = speed * (0.4 + Math.random() * 0.7);
      const life = 0.25 + Math.random() * 0.25;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        size: 2.5 + Math.random() * 3.5,
        color,
        alpha: 0.95,
        life,
        maxLife: life,
      });
    }
    if (this.particles.length > maxParticles) {
      this.particles.splice(0, this.particles.length - maxParticles);
    }
  }

  private spawnFloatingText(
    x: number,
    y: number,
    text: string,
    color: string,
    scale = 1
  ): void {
    this.floatingTexts.push({
      x: x + (Math.random() - 0.5) * 14,
      y,
      vy: -38,
      text,
      color,
      life: 0.72,
      maxLife: 0.72,
      scale,
    });
    if (this.floatingTexts.length > 36) {
      this.floatingTexts.splice(0, this.floatingTexts.length - 36);
    }
  }

  private addShake(duration: number, intensity: number): void {
    this.shakeTimer = Math.max(this.shakeTimer, duration);
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
  }

  public getRenderState(): RenderState {
    return {
      mode: this.mode,
      arena: this.arena,
      player: this.player,
      player2: this.player2,
      p1KeyboardAim:
        (this.touchActive && this.touchAimAngle === null) ||
        (this.mode !== 'solo' && this.controls.p1AimMode === 'keyboard'),
      enemies: this.enemies,
      projectiles: this.projectiles,
      zones: this.zones,
      slashes: this.slashes,
      particles: this.particles,
      floatingTexts: this.floatingTexts,
      pickups: this.pickups,
      camX: this.camX,
      camY: this.camY,
      camZoom: this.camZoom,
      mouseWorldX: this.mouseWorldX,
      mouseWorldY: this.mouseWorldY,
      time: this.time,
    };
  }

  public getHudSnapshot(): HudSnapshot {
    return {
      mode: this.mode,
      p1: {
        alive: this.player.alive,
        hp: Math.ceil(this.player.hp),
        maxHp: this.player.maxHp,
        stamina: Math.floor(this.player.stamina),
        maxStamina: this.player.maxStamina,
        cooldowns: [...this.player.cooldowns],
        lastUsedAttack: this.player.lastUsedAttack,
      },
      p2: this.player2
        ? {
            alive: this.player2.alive,
            hp: Math.ceil(this.player2.hp),
            maxHp: this.player2.maxHp,
            stamina: Math.floor(this.player2.stamina),
            maxStamina: this.player2.maxStamina,
            cooldowns: [...this.player2.cooldowns],
            lastUsedAttack: this.player2.lastUsedAttack,
          }
        : null,
      score: this.score,
      gold: this.totalGold,
      runGold: this.runGold,
      kills: this.kills,
      combo: this.combo,
      arenaIndex: this.arena.index,
      arenaName: this.arena.name,
      waveIndex: this.waveIndex,
      totalWaves: this.arena.waves.length,
      enemiesRemaining: this.enemies.length,
      duelRound: this.duelRound,
      duelMaxRounds: this.duelMaxRounds,
      duelScoreP1: this.duelScoreP1,
      duelScoreP2: this.duelScoreP2,
      duelWinner: this.duelWinner,
      waveBannerTimer: this.waveBannerTimer,
      waveBannerText: this.waveBannerText,
    };
  }

  public getOnlineSnapshot(
    tick: number,
    status: OnlineGameSnapshot['status']
  ): OnlineGameSnapshot {
    const serializePlayer = (p: PlayerKnight) => ({
      playerNum: p.playerNum,
      alive: p.alive,
      x: Math.round(p.x * 10) / 10,
      y: Math.round(p.y * 10) / 10,
      radius: p.radius,
      angle: Math.round(p.angle * 1000) / 1000,
      hp: Math.ceil(p.hp),
      maxHp: p.maxHp,
      stamina: Math.floor(p.stamina),
      maxStamina: p.maxStamina,
      shieldActiveTimer: p.shieldActiveTimer,
      dashTimer: p.dashTimer,
      whirlwindTimer: p.whirlwindTimer,
      swingTimer: p.swingTimer,
      swingDuration: p.swingDuration,
      swingDir: p.swingDir,
      hitFlashTimer: p.hitFlashTimer,
      stunTimer: p.stunTimer,
      walkCycle: p.walkCycle,
      cooldowns: p.cooldowns.map((c) => Math.round(c * 100) / 100),
      lastUsedAttack: p.lastUsedAttack,
    });

    const p2Fallback = this.player2 ?? this.player;
    const bursts = this.pendingBursts;
    const sounds = this.pendingSounds;
    this.pendingBursts = [];
    this.pendingSounds = [];

    return {
      tick,
      time: this.time,
      mode: (this.mode === 'duel' ? 'duel' : 'coop') as OnlineMode,
      arenaIndex: this.arena.index,
      status,
      p1: serializePlayer(this.player),
      p2: serializePlayer(p2Fallback),
      enemies: this.enemies.map((e) => ({
        id: e.id,
        kind: e.kind,
        name: e.name,
        x: Math.round(e.x * 10) / 10,
        y: Math.round(e.y * 10) / 10,
        radius: e.radius,
        angle: Math.round(e.angle * 1000) / 1000,
        hp: Math.ceil(e.hp),
        maxHp: e.maxHp,
        attackRange: e.attackRange,
        windupTimer: e.windupTimer,
        windupMax: e.windupMax,
        windupAngle: e.windupAngle,
        specialMode: e.specialMode,
        stunTimer: e.stunTimer,
        burnTimer: e.burnTimer,
        hitFlashTimer: e.hitFlashTimer,
        swingTimer: e.swingTimer,
      })),
      projectiles: this.projectiles.map((pr) => ({
        id: pr.id,
        ownerTeam: pr.ownerTeam,
        kind: pr.kind,
        x: Math.round(pr.x * 10) / 10,
        y: Math.round(pr.y * 10) / 10,
        vx: Math.round(pr.vx),
        vy: Math.round(pr.vy),
        radius: pr.radius,
      })),
      zones: this.zones.map((z) => ({ ...z })),
      slashes: this.slashes.map((s) => ({ ...s })),
      pickups: this.pickups.map((pk) => ({ ...pk })),
      floatingTexts: this.floatingTexts.map((ft) => ({ ...ft })),
      bursts,
      sounds,
      hud: this.getHudSnapshot(),
    };
  }
}
