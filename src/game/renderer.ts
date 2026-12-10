import { ARENA_MARGIN } from './arenas';
import type { NetEnemyState, NetPlayerState, NetProjectileState } from './onlineProtocol';
import {
  ArenaDefinition,
  EnemyKnight,
  FloatingText,
  GameMode,
  GroundZone,
  Obstacle,
  Particle,
  Pickup,
  PlayerKnight,
  Projectile,
  SlashEffect,
} from './types';

type RenderPlayer = PlayerKnight | NetPlayerState;
type RenderEnemy = EnemyKnight | NetEnemyState;
type RenderProjectile = Projectile | NetProjectileState;

export interface RenderState {
  mode: GameMode;
  arena: ArenaDefinition;
  player: RenderPlayer;
  player2: RenderPlayer | null;
  p1KeyboardAim: boolean;
  localPlayerNum?: 1 | 2;
  isOnline?: boolean;
  enemies: RenderEnemy[];
  projectiles: RenderProjectile[];
  zones: GroundZone[];
  slashes: SlashEffect[];
  particles: Particle[];
  floatingTexts: FloatingText[];
  pickups: Pickup[];
  camX: number;
  camY: number;
  camZoom: number;
  mouseWorldX: number;
  mouseWorldY: number;
  time: number;
}

export function renderGame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  state: RenderState
): void {
  const { arena, player, player2, camX, camY, camZoom, time, mode } = state;

  ctx.fillStyle = '#0A0D12';
  ctx.fillRect(0, 0, width, height);

  ctx.save();
  ctx.scale(camZoom, camZoom);
  ctx.translate(-camX, -camY);

  const viewWorldW = width / camZoom;
  const viewWorldH = height / camZoom;
  const minX = camX;
  const maxX = camX + viewWorldW;
  const minY = camY;
  const maxY = camY + viewWorldH;

  drawFloor(ctx, arena, camX, camY, viewWorldW, viewWorldH, time);

  for (let i = 0; i < state.zones.length; i++) {
    const zone = state.zones[i];
    const pad = zone.radius + 16;
    if (zone.x + pad < minX || zone.x - pad > maxX || zone.y + pad < minY || zone.y - pad > maxY) {
      continue;
    }
    drawGroundZone(ctx, zone, time);
  }

  for (let i = 0; i < state.pickups.length; i++) {
    const p = state.pickups[i];
    const pad = p.radius + 16;
    if (p.x + pad < minX || p.x - pad > maxX || p.y + pad < minY || p.y - pad > maxY) {
      continue;
    }
    drawPickup(ctx, p, time);
  }

  for (let i = 0; i < arena.obstacles.length; i++) {
    const obs = arena.obstacles[i];
    if (obs.shape === 'circle' && obs.r) {
      const pad = obs.kind === 'brazier' ? obs.r * 2.8 : obs.r + 16;
      if (obs.x + pad < minX || obs.x - pad > maxX || obs.y + pad < minY || obs.y - pad > maxY) {
        continue;
      }
    } else if (obs.shape === 'rect' && obs.w && obs.h) {
      if (
        obs.x + obs.w + 16 < minX ||
        obs.x - 16 > maxX ||
        obs.y + obs.h + 16 < minY ||
        obs.y - 16 > maxY
      ) {
        continue;
      }
    }
    drawObstacle(ctx, obs, time);
  }

  for (let i = 0; i < state.slashes.length; i++) {
    const s = state.slashes[i];
    const pad = s.radius + 20;
    if (s.x + pad < minX || s.x - pad > maxX || s.y + pad < minY || s.y - pad > maxY) {
      continue;
    }
    drawSlash(ctx, s);
  }

  for (let i = 0; i < state.enemies.length; i++) {
    const enemy = state.enemies[i];
    const pad = enemy.windupTimer > 0 ? Math.max(enemy.attackRange, 240) : enemy.radius + 70;
    if (enemy.x + pad < minX || enemy.x - pad > maxX || enemy.y + pad < minY || enemy.y - pad > maxY) {
      continue;
    }
    drawEnemyKnight(ctx, enemy, time);
  }

  if (player.alive) {
    drawPlayerKnight(ctx, player, time, mode !== 'solo', !state.isOnline && state.p1KeyboardAim);
  }
  if (player2 && player2.alive) {
    drawPlayerKnight(ctx, player2, time, true, !state.isOnline);
  }

  for (let i = 0; i < state.projectiles.length; i++) {
    const proj = state.projectiles[i];
    if (proj.kind !== 'chain') {
      const pad = proj.radius + 36;
      if (proj.x + pad < minX || proj.x - pad > maxX || proj.y + pad < minY || proj.y - pad > maxY) {
        continue;
      }
    }
    const owner = proj.ownerTeam === 'p2' && player2 ? player2 : player;
    drawProjectile(ctx, proj, owner, time);
  }

  // Fast particle pass without per-particle save/restore
  for (let i = 0; i < state.particles.length; i++) {
    const pt = state.particles[i];
    if (pt.x + 8 < minX || pt.x - 8 > maxX || pt.y + 8 < minY || pt.y - 8 > maxY) {
      continue;
    }
    ctx.globalAlpha = Math.max(0, pt.alpha * (pt.life / pt.maxLife));
    ctx.fillStyle = pt.color;
    const sz = pt.size;
    if (sz >= 4) {
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, sz, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillRect(pt.x - sz, pt.y - sz, sz * 2, sz * 2);
    }
  }
  ctx.globalAlpha = 1;

  if (state.floatingTexts.length > 0) {
    ctx.textAlign = 'center';
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(10, 13, 18, 0.85)';
    let lastScale = -1;
    for (let i = 0; i < state.floatingTexts.length; i++) {
      const ft = state.floatingTexts[i];
      if (ft.x + 120 < minX || ft.x - 120 > maxX || ft.y + 40 < minY || ft.y - 40 > maxY) {
        continue;
      }
      if (ft.scale !== lastScale) {
        lastScale = ft.scale;
        ctx.font = `700 ${Math.round(14 * ft.scale)}px "JetBrains Mono", monospace`;
      }
      const progress = ft.life / ft.maxLife;
      ctx.globalAlpha = Math.min(1, progress * 1.6);
      ctx.strokeText(ft.text, ft.x, ft.y);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
    }
    ctx.globalAlpha = 1;
  }

  const reticleOwner = state.localPlayerNum === 2 && player2 ? player2 : player;
  if (!state.p1KeyboardAim && reticleOwner.alive) {
    drawAimReticle(
      ctx,
      reticleOwner,
      state.mouseWorldX,
      state.mouseWorldY,
      state.localPlayerNum === 2
    );
  }

  ctx.restore();
}

function drawFloor(
  ctx: CanvasRenderingContext2D,
  arena: ArenaDefinition,
  camX: number,
  camY: number,
  viewW: number,
  viewH: number,
  time: number
): void {
  const visLeft = Math.max(0, camX);
  const visTop = Math.max(0, camY);
  const visRight = Math.min(arena.width, camX + viewW);
  const visBottom = Math.min(arena.height, camY + viewH);

  ctx.fillStyle = '#10141B';
  ctx.fillRect(visLeft, visTop, Math.max(0, visRight - visLeft), Math.max(0, visBottom - visTop));

  const floorLeft = Math.max(ARENA_MARGIN, camX);
  const floorTop = Math.max(ARENA_MARGIN, camY);
  const floorRight = Math.min(arena.width - ARENA_MARGIN, camX + viewW);
  const floorBottom = Math.min(arena.height - ARENA_MARGIN, camY + viewH);
  if (floorRight > floorLeft && floorBottom > floorTop) {
    ctx.fillStyle = arena.floorColor;
    ctx.fillRect(floorLeft, floorTop, floorRight - floorLeft, floorBottom - floorTop);
  }

  const tile = 80;
  const startCol = Math.max(0, Math.floor((camX - ARENA_MARGIN) / tile));
  const endCol = Math.min(
    Math.ceil((arena.width - ARENA_MARGIN * 2) / tile),
    Math.ceil((camX + viewW - ARENA_MARGIN) / tile)
  );
  const startRow = Math.max(0, Math.floor((camY - ARENA_MARGIN) / tile));
  const endRow = Math.min(
    Math.ceil((arena.height - ARENA_MARGIN * 2) / tile),
    Math.ceil((camY + viewH - ARENA_MARGIN) / tile)
  );

  ctx.fillStyle = arena.floorAltColor;
  for (let r = startRow; r < endRow; r++) {
    for (let c = startCol; c < endCol; c++) {
      if ((r + c) % 2 === 0) {
        ctx.fillRect(ARENA_MARGIN + c * tile, ARENA_MARGIN + r * tile, tile, tile);
      }
    }
  }

  ctx.strokeStyle = arena.gridColor;
  ctx.lineWidth = 1;
  ctx.beginPath();
  const gridTop = Math.max(ARENA_MARGIN, camY);
  const gridBottom = Math.min(arena.height - ARENA_MARGIN, camY + viewH);
  const gridLeft = Math.max(ARENA_MARGIN, camX);
  const gridRight = Math.min(arena.width - ARENA_MARGIN, camX + viewW);
  for (let c = startCol; c <= endCol; c++) {
    const x = ARENA_MARGIN + c * tile;
    ctx.moveTo(x, gridTop);
    ctx.lineTo(x, gridBottom);
  }
  for (let r = startRow; r <= endRow; r++) {
    const y = ARENA_MARGIN + r * tile;
    ctx.moveTo(gridLeft, y);
    ctx.lineTo(gridRight, y);
  }
  ctx.stroke();

  const cx = arena.width / 2;
  const cy = arena.height / 2;
  if (cx + 180 >= camX && cx - 180 <= camX + viewW && cy + 180 >= camY && cy - 180 <= camY + viewH) {
    ctx.strokeStyle = arena.ambientGlow;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, 175, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, 90, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.strokeStyle = arena.borderColor;
  ctx.lineWidth = 8;
  ctx.strokeRect(
    ARENA_MARGIN - 4,
    ARENA_MARGIN - 4,
    arena.width - ARENA_MARGIN * 2 + 8,
    arena.height - ARENA_MARGIN * 2 + 8
  );

  const corners = [
    { x: ARENA_MARGIN + 22, y: ARENA_MARGIN + 22 },
    { x: arena.width - ARENA_MARGIN - 22, y: ARENA_MARGIN + 22 },
    { x: ARENA_MARGIN + 22, y: arena.height - ARENA_MARGIN - 22 },
    { x: arena.width - ARENA_MARGIN - 22, y: arena.height - ARENA_MARGIN - 22 },
  ];
  ctx.fillStyle = arena.ambientGlow;
  for (let i = 0; i < corners.length; i++) {
    const pt = corners[i];
    if (pt.x + 70 < camX || pt.x - 70 > camX + viewW || pt.y + 70 < camY || pt.y - 70 > camY + viewH) {
      continue;
    }
    const pulse = 0.85 + Math.sin(time * 7 + pt.x) * 0.15;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, 44 * pulse, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawObstacle(ctx: CanvasRenderingContext2D, obs: Obstacle, time: number): void {
  ctx.save();

  if (obs.shape === 'circle' && obs.r) {
    if (obs.kind === 'brazier') {
      const pulse = 0.9 + Math.sin(time * 9 + obs.x) * 0.12;
      ctx.fillStyle = 'rgba(234, 88, 12, 0.12)';
      ctx.beginPath();
      ctx.arc(obs.x, obs.y, obs.r * 2.2 * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(249, 115, 22, 0.22)';
      ctx.beginPath();
      ctx.arc(obs.x, obs.y, obs.r * 1.45 * pulse, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#1F242D';
      ctx.strokeStyle = '#52525B';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(obs.x, obs.y, obs.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#EA580C';
      ctx.beginPath();
      ctx.arc(obs.x, obs.y, obs.r * 0.65, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.arc(
        obs.x + Math.sin(time * 12 + obs.y) * 3,
        obs.y + Math.cos(time * 10 + obs.x) * 3,
        obs.r * 0.36 * pulse,
        0,
        Math.PI * 2
      );
      ctx.fill();
    } else if (obs.kind === 'ice') {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
      ctx.beginPath();
      ctx.arc(obs.x + 8, obs.y + 10, obs.r + 3, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#0284C7';
      ctx.strokeStyle = '#BAE6FD';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(obs.x, obs.y, obs.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#38BDF8';
      ctx.beginPath();
      ctx.arc(obs.x - 4, obs.y - 4, obs.r * 0.65, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(obs.x - obs.r * 0.4, obs.y - obs.r * 0.2);
      ctx.lineTo(obs.x + obs.r * 0.25, obs.y + obs.r * 0.35);
      ctx.stroke();
    } else {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
      ctx.beginPath();
      ctx.arc(obs.x + 8, obs.y + 10, obs.r + 3, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#334155';
      ctx.strokeStyle = '#1E293B';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(obs.x, obs.y, obs.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#475569';
      ctx.beginPath();
      ctx.arc(obs.x - 2, obs.y - 2, obs.r * 0.72, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(obs.x - 2, obs.y - 2, obs.r * 0.72, Math.PI * 0.9, Math.PI * 1.9);
      ctx.stroke();
    }
  } else if (obs.shape === 'rect' && obs.w && obs.h) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
    ctx.fillRect(obs.x + 8, obs.y + 10, obs.w, obs.h);

    if (obs.kind === 'barricade') {
      ctx.fillStyle = '#4A3423';
      ctx.strokeStyle = '#291C12';
      ctx.lineWidth = 3;
      ctx.fillRect(obs.x, obs.y, obs.w, obs.h);
      ctx.strokeRect(obs.x, obs.y, obs.w, obs.h);

      ctx.strokeStyle = '#6B4D35';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(obs.x + 8, obs.y + obs.h / 2);
      ctx.lineTo(obs.x + obs.w - 8, obs.y + obs.h / 2);
      ctx.stroke();

      ctx.fillStyle = '#64748B';
      ctx.fillRect(obs.x + 18, obs.y, 10, obs.h);
      ctx.fillRect(obs.x + obs.w - 28, obs.y, 10, obs.h);
    } else if (obs.kind === 'anvil') {
      ctx.fillStyle = '#27272A';
      ctx.strokeStyle = '#52525B';
      ctx.lineWidth = 3;
      ctx.fillRect(obs.x, obs.y, obs.w, obs.h);
      ctx.strokeRect(obs.x, obs.y, obs.w, obs.h);

      ctx.fillStyle = '#3F3F46';
      ctx.fillRect(obs.x + 12, obs.y + 10, obs.w - 24, obs.h - 20);
      ctx.strokeStyle = 'rgba(249, 115, 22, 0.45)';
      ctx.lineWidth = 2;
      ctx.strokeRect(obs.x + 12, obs.y + 10, obs.w - 24, obs.h - 20);
    } else if (obs.kind === 'dais') {
      ctx.fillStyle = '#272C3F';
      ctx.strokeStyle = '#CA8A04';
      ctx.lineWidth = 3;
      ctx.fillRect(obs.x, obs.y, obs.w, obs.h);
      ctx.strokeRect(obs.x, obs.y, obs.w, obs.h);

      ctx.fillStyle = '#31374F';
      ctx.fillRect(obs.x + 14, obs.y + 14, obs.w - 28, obs.h - 28);
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.35)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(obs.x + 14, obs.y + 14, obs.w - 28, obs.h - 28);
    } else if (obs.kind === 'ice') {
      ctx.fillStyle = '#0369A1';
      ctx.strokeStyle = '#BAE6FD';
      ctx.lineWidth = 3;
      ctx.fillRect(obs.x, obs.y, obs.w, obs.h);
      ctx.strokeRect(obs.x, obs.y, obs.w, obs.h);
      ctx.fillStyle = '#0EA5E9';
      ctx.fillRect(obs.x + 8, obs.y + 8, obs.w - 16, obs.h - 16);
    } else {
      ctx.fillStyle = '#2E3947';
      ctx.strokeStyle = '#161D26';
      ctx.lineWidth = 3;
      ctx.fillRect(obs.x, obs.y, obs.w, obs.h);
      ctx.strokeRect(obs.x, obs.y, obs.w, obs.h);

      ctx.fillStyle = '#3B4859';
      ctx.fillRect(obs.x + 6, obs.y + 6, obs.w - 12, obs.h - 12);
    }
  }

  ctx.restore();
}

function drawGroundZone(ctx: CanvasRenderingContext2D, zone: GroundZone, time: number): void {
  ctx.save();
  const progress = 1 - zone.timer / zone.duration;

  if (zone.kind === 'arrows') {
    const strokeCol = zone.ownerTeam === 'p2' ? 'rgba(56, 189, 248, 0.8)' : 'rgba(74, 222, 128, 0.75)';
    const fillCol = zone.ownerTeam === 'p2' ? 'rgba(56, 189, 248, 0.14)' : 'rgba(74, 222, 128, 0.12)';
    ctx.strokeStyle = strokeCol;
    ctx.fillStyle = fillCol;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(zone.x, zone.y, zone.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = 'rgba(226, 232, 240, 0.65)';
    ctx.beginPath();
    ctx.arc(zone.x, zone.y, zone.radius * Math.min(1, progress * 1.4), 0, Math.PI * 2);
    ctx.stroke();

    for (let i = 0; i < 8; i++) {
      const a = i * 0.785 + Math.floor(time * 12) * 0.4;
      const dist = (i * 37 + Math.floor(time * 18) * 19) % Math.max(12, zone.radius - 12);
      const ax = zone.x + Math.cos(a) * dist;
      const ay = zone.y + Math.sin(a) * dist;
      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(ax + 8, ay - 16);
      ctx.lineTo(ax, ay);
      ctx.stroke();
    }
  } else if (zone.kind === 'hammer') {
    const alpha = Math.max(0, 1 - progress);
    ctx.strokeStyle = `rgba(251, 146, 60, ${alpha})`;
    ctx.fillStyle = `rgba(251, 146, 60, ${alpha * 0.2})`;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(zone.x, zone.y, zone.radius * (0.45 + progress * 0.55), 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (zone.kind === 'judgment') {
    const alpha = Math.max(0, 1 - progress);
    ctx.strokeStyle = `rgba(253, 224, 71, ${alpha})`;
    ctx.fillStyle = `rgba(253, 224, 71, ${alpha * 0.24})`;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(zone.x, zone.y, zone.radius * (0.35 + progress * 0.65), 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = `rgba(254, 249, 195, ${alpha * 0.9})`;
    ctx.lineWidth = 6 * alpha;
    ctx.beginPath();
    ctx.moveTo(zone.x - zone.radius * 0.85, zone.y);
    ctx.lineTo(zone.x + zone.radius * 0.85, zone.y);
    ctx.moveTo(zone.x, zone.y - zone.radius * 0.85);
    ctx.lineTo(zone.x, zone.y + zone.radius * 0.85);
    ctx.stroke();
  } else if (zone.kind === 'enemy_slam') {
    ctx.strokeStyle = 'rgba(239, 68, 68, 0.9)';
    ctx.fillStyle = `rgba(239, 68, 68, ${0.14 + progress * 0.26})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(zone.x, zone.y, zone.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(zone.x, zone.y, zone.radius * Math.min(1, progress), 0, Math.PI * 2);
    ctx.stroke();
  } else if (zone.kind === 'enemy_fire') {
    ctx.strokeStyle = 'rgba(249, 115, 22, 0.95)';
    ctx.fillStyle = `rgba(249, 115, 22, ${0.16 + progress * 0.28})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(zone.x, zone.y, zone.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = 'rgba(253, 224, 71, 0.85)';
    ctx.beginPath();
    ctx.arc(zone.x, zone.y, zone.radius * Math.min(1, progress), 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.restore();
}

function drawPickup(ctx: CanvasRenderingContext2D, p: Pickup, time: number): void {
  const bob = Math.sin(time * 5 + p.bobPhase) * 3;
  ctx.save();
  ctx.translate(p.x, p.y + bob);

  if (p.kind === 'gold') {
    ctx.fillStyle = 'rgba(250, 204, 21, 0.34)';
    ctx.beginPath();
    ctx.arc(0, 0, p.radius + 6, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#F59E0B';
    ctx.strokeStyle = '#FEF08A';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#FEF9C3';
    ctx.fillRect(-2, -5, 4, 10);
    ctx.restore();
    return;
  }

  const isHealth = p.kind === 'health';
  const glowColor = isHealth ? 'rgba(239, 68, 68, 0.32)' : 'rgba(56, 189, 248, 0.32)';
  const fillColor = isHealth ? '#EF4444' : '#38BDF8';
  const rimColor = isHealth ? '#FCA5A5' : '#BAE6FD';

  ctx.fillStyle = glowColor;
  ctx.beginPath();
  ctx.arc(0, 0, p.radius + 7, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = fillColor;
  ctx.strokeStyle = rimColor;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#FFFFFF';
  if (isHealth) {
    ctx.fillRect(-2, -6, 4, 12);
    ctx.fillRect(-6, -2, 12, 4);
  } else {
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.lineTo(5, 0);
    ctx.lineTo(0, 6);
    ctx.lineTo(-5, 0);
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();
}

function drawSlash(ctx: CanvasRenderingContext2D, s: SlashEffect): void {
  const progress = 1 - s.timer / s.duration;
  const alpha = Math.max(0, 1 - progress);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = s.color;
  if (s.ring) {
    ctx.lineWidth = 6 * alpha + 2;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.radius * (0.7 + progress * 0.3), 0, Math.PI * 2);
    ctx.stroke();
  } else {
    ctx.lineWidth = 10 * alpha + 2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.radius, s.angle - s.arc / 2, s.angle + s.arc / 2);
    ctx.stroke();

    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 3 * alpha;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.radius - 4, s.angle - s.arc / 2.2, s.angle + s.arc / 2.2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawPlayerKnight(
  ctx: CanvasRenderingContext2D,
  p: RenderPlayer,
  time: number,
  showLabel: boolean,
  showAimPointer: boolean
): void {
  const isP2 = p.playerNum === 2;
  const cloakColor = isP2 ? '#0369A1' : '#B45309';
  const accentColor = isP2 ? '#38BDF8' : '#F59E0B';
  const armorColor = isP2 ? '#93C5FD' : '#94A3B8';
  const helmColor = isP2 ? '#E0F2FE' : '#E2E8F0';

  ctx.save();
  ctx.translate(p.x, p.y);

  ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
  ctx.beginPath();
  ctx.ellipse(3, 6, p.radius + 3, p.radius * 0.85, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.rotate(p.angle);

  // Subtle directional arrow for keyboard aiming
  if (showAimPointer) {
    ctx.fillStyle = isP2 ? 'rgba(56, 189, 248, 0.7)' : 'rgba(245, 158, 11, 0.7)';
    ctx.beginPath();
    ctx.moveTo(p.radius + 22, 0);
    ctx.lineTo(p.radius + 12, -5);
    ctx.lineTo(p.radius + 12, 5);
    ctx.closePath();
    ctx.fill();
  }

  const capeWave = Math.sin(p.walkCycle * 2) * 3;
  ctx.fillStyle = cloakColor;
  ctx.beginPath();
  ctx.moveTo(-6, -12);
  ctx.quadraticCurveTo(-24, capeWave, -22, 0);
  ctx.quadraticCurveTo(-24, capeWave, -6, 12);
  ctx.closePath();
  ctx.fill();

  const shieldPush = p.shieldActiveTimer > 0 ? 8 : 0;
  ctx.save();
  ctx.translate(8 + shieldPush, -16);
  ctx.fillStyle = p.shieldActiveTimer > 0 ? '#38BDF8' : '#1E293B';
  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(-5, -9, 10, 18, 3);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  let swordOffsetAngle = 0.35;
  if (p.whirlwindTimer > 0) {
    swordOffsetAngle = (time * 26) % (Math.PI * 2);
  } else if (p.swingTimer > 0) {
    const t = 1 - p.swingTimer / p.swingDuration;
    swordOffsetAngle = (p.swingDir > 0 ? -1 : 1) * (1.1 - t * 2.2);
  }
  ctx.save();
  ctx.rotate(swordOffsetAngle);
  ctx.fillStyle = accentColor;
  ctx.fillRect(10, -2, 8, 4);
  ctx.fillRect(15, -7, 3, 14);
  ctx.fillStyle = p.dashTimer > 0 ? '#FDE047' : '#E2E8F0';
  ctx.strokeStyle = '#64748B';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(18, -3);
  ctx.lineTo(48, 0);
  ctx.lineTo(18, 3);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  const isFlashing = p.hitFlashTimer > 0;
  ctx.fillStyle = isFlashing ? '#FCA5A5' : armorColor;
  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.ellipse(0, 0, p.radius * 0.85, p.radius, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, -10, 8, Math.PI * 0.7, Math.PI * 1.9);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 10, 8, Math.PI * 0.1, Math.PI * 1.3);
  ctx.stroke();

  ctx.fillStyle = isFlashing ? '#FEE2E2' : helmColor;
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(2, 0, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#0F172A';
  ctx.fillRect(7, -6, 3, 12);
  ctx.fillStyle = accentColor;
  ctx.fillRect(-5, -2, 8, 4);

  if (p.shieldActiveTimer > 0) {
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(4, 0, p.radius + 10, -Math.PI * 0.45, Math.PI * 0.45);
    ctx.stroke();
  }

  ctx.restore();

  // Status indicators (stun / burn) & Player label
  if (p.stunTimer > 0) {
    ctx.save();
    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius + 6, time * 6, time * 6 + Math.PI * 1.2);
    ctx.stroke();
    ctx.restore();
  }

  if (showLabel) {
    ctx.save();
    ctx.font = '700 12px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = isP2 ? '#38BDF8' : '#FBBF24';
    ctx.strokeStyle = 'rgba(10, 13, 18, 0.9)';
    ctx.lineWidth = 3;
    const tag = isP2 ? 'Г2' : 'Г1';
    ctx.strokeText(tag, p.x, p.y - p.radius - 14);
    ctx.fillText(tag, p.x, p.y - p.radius - 14);
    ctx.restore();
  }
}

function drawEnemyKnight(ctx: CanvasRenderingContext2D, e: RenderEnemy, time: number): void {
  if (e.windupTimer > 0) {
    const progress = 1 - e.windupTimer / e.windupMax;
    ctx.save();
    if (e.kind === 'crossbow' || e.specialMode === 'dash') {
      ctx.strokeStyle =
        e.kind === 'assassin'
          ? `rgba(192, 132, 252, ${0.45 + progress * 0.5})`
          : `rgba(239, 68, 68, ${0.35 + progress * 0.5})`;
      ctx.lineWidth = e.kind === 'assassin' ? 4 : 2;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.moveTo(e.x, e.y);
      const len = e.kind === 'assassin' ? 240 : e.attackRange;
      ctx.lineTo(e.x + Math.cos(e.windupAngle) * len, e.y + Math.sin(e.windupAngle) * len);
      ctx.stroke();
    } else if (e.specialMode === 'slam') {
      const slamRadius = e.kind === 'juggernaut' ? 145 : 110;
      ctx.fillStyle = `rgba(239, 68, 68, ${0.12 + progress * 0.25})`;
      ctx.strokeStyle = 'rgba(248, 113, 113, 0.9)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(e.x, e.y, slamRadius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(e.x, e.y, slamRadius * progress, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      const arc = e.kind === 'halberdier' ? Math.PI * 0.9 : Math.PI * 0.65;
      ctx.fillStyle = `rgba(239, 68, 68, ${0.15 + progress * 0.28})`;
      ctx.strokeStyle = 'rgba(248, 113, 113, 0.85)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(e.x, e.y);
      ctx.arc(e.x, e.y, e.attackRange, e.windupAngle - arc / 2, e.windupAngle + arc / 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  ctx.save();
  ctx.translate(e.x, e.y);

  ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
  ctx.beginPath();
  ctx.ellipse(3, 6, e.radius + 2, e.radius * 0.85, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.rotate(e.angle);

  let armorColor = '#991B1B';
  let helmColor = '#7F1D1D';
  let trimColor = '#FCA5A5';

  if (e.kind === 'crossbow') {
    armorColor = '#334155';
    helmColor = '#1E293B';
    trimColor = '#38BDF8';
  } else if (e.kind === 'halberdier') {
    armorColor = '#44403C';
    helmColor = '#292524';
    trimColor = '#F97316';
  } else if (e.kind === 'champion') {
    armorColor = '#18181B';
    helmColor = '#09090B';
    trimColor = '#FACC15';
  } else if (e.kind === 'shieldbearer') {
    armorColor = '#1E3A8A';
    helmColor = '#172554';
    trimColor = '#93C5FD';
  } else if (e.kind === 'assassin') {
    armorColor = '#3B0764';
    helmColor = '#2E1065';
    trimColor = '#E879F9';
  } else if (e.kind === 'pyromancer') {
    armorColor = '#7C2D12';
    helmColor = '#431407';
    trimColor = '#FB923C';
  } else if (e.kind === 'juggernaut') {
    armorColor = '#27272A';
    helmColor = '#18181B';
    trimColor = '#EF4444';
  }

  const isFlashing = e.hitFlashTimer > 0;

  if (e.kind === 'crossbow') {
    ctx.fillStyle = '#78350F';
    ctx.fillRect(10, -3, 16, 6);
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(20, 0, 11, -Math.PI * 0.42, Math.PI * 0.42);
    ctx.stroke();
  } else if (e.kind === 'pyromancer') {
    ctx.fillStyle = '#451A03';
    ctx.fillRect(10, -2, 26, 4);
    ctx.fillStyle = '#F97316';
    ctx.beginPath();
    ctx.arc(38, 0, 7 + Math.sin(time * 12) * 1.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FDE047';
    ctx.beginPath();
    ctx.arc(38, 0, 3.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (e.kind === 'assassin') {
    ctx.fillStyle = '#E2E8F0';
    ctx.beginPath();
    ctx.moveTo(14, -10);
    ctx.lineTo(34, -6);
    ctx.lineTo(14, -4);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(14, 10);
    ctx.lineTo(34, 6);
    ctx.lineTo(14, 4);
    ctx.closePath();
    ctx.fill();
  } else {
    const swingOff = e.swingTimer > 0 ? -0.9 : 0.4;
    ctx.save();
    ctx.rotate(swingOff);
    const bladeLen =
      e.kind === 'juggernaut'
        ? 62
        : e.kind === 'halberdier'
          ? 54
          : e.kind === 'champion'
            ? 56
            : 40;
    ctx.fillStyle = e.kind === 'champion' ? '#FACC15' : '#CBD5E1';
    ctx.fillRect(12, -2.5, bladeLen - 12, 5);
    if (e.kind === 'halberdier') {
      ctx.fillStyle = '#94A3B8';
      ctx.beginPath();
      ctx.moveTo(bladeLen - 12, -2);
      ctx.lineTo(bladeLen - 2, -11);
      ctx.lineTo(bladeLen + 4, 0);
      ctx.closePath();
      ctx.fill();
    } else if (e.kind === 'juggernaut') {
      ctx.fillStyle = '#52525B';
      ctx.strokeStyle = '#EF4444';
      ctx.lineWidth = 2;
      ctx.fillRect(bladeLen - 14, -10, 14, 20);
      ctx.strokeRect(bladeLen - 14, -10, 14, 20);
    }
    ctx.restore();
  }

  ctx.fillStyle = isFlashing ? '#FFFFFF' : armorColor;
  ctx.strokeStyle = '#09090B';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.ellipse(0, 0, e.radius * 0.85, e.radius, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (e.kind === 'shieldbearer' && e.stunTimer <= 0) {
    ctx.strokeStyle = '#93C5FD';
    ctx.fillStyle = '#1E293B';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(5, 0, e.radius + 5, -Math.PI * 0.42, Math.PI * 0.42);
    ctx.stroke();
  }

  ctx.fillStyle = isFlashing ? '#FEE2E2' : helmColor;
  ctx.strokeStyle = trimColor;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(2, 0, e.radius * 0.56, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (e.kind === 'champion' || e.kind === 'juggernaut') {
    ctx.fillStyle = e.kind === 'champion' ? '#FACC15' : '#EF4444';
    ctx.beginPath();
    ctx.moveTo(0, -10);
    ctx.lineTo(11, -22);
    ctx.lineTo(5, -7);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(0, 10);
    ctx.lineTo(11, 22);
    ctx.lineTo(5, 7);
    ctx.fill();
  }

  ctx.restore();

  if (e.burnTimer > 0) {
    ctx.save();
    ctx.fillStyle = `rgba(249, 115, 22, ${0.5 + Math.sin(time * 18) * 0.25})`;
    ctx.beginPath();
    ctx.arc(e.x, e.y - e.radius - 10, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  if (e.stunTimer > 0) {
    ctx.save();
    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(e.x, e.y, e.radius + 5, time * 6, time * 6 + Math.PI * 1.2);
    ctx.stroke();
    ctx.restore();
  }

  if (e.hp < e.maxHp || e.kind === 'champion' || e.kind === 'juggernaut') {
    const barW = e.kind === 'champion' || e.kind === 'juggernaut' ? 58 : 40;
    const barH = 5;
    const bx = e.x - barW / 2;
    const by = e.y - e.radius - 14;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.fillRect(bx - 1, by - 1, barW + 2, barH + 2);
    ctx.fillStyle =
      e.kind === 'champion'
        ? '#FACC15'
        : e.kind === 'juggernaut'
          ? '#FB7185'
          : '#EF4444';
    ctx.fillRect(bx, by, barW * Math.max(0, e.hp / e.maxHp), barH);
  }
}

function drawProjectile(
  ctx: CanvasRenderingContext2D,
  proj: RenderProjectile,
  owner: RenderPlayer,
  time: number
): void {
  ctx.save();

  if (proj.kind === 'chain') {
    const dx = proj.x - owner.x;
    const dy = proj.y - owner.y;
    const dist = Math.hypot(dx, dy);
    const steps = Math.max(3, Math.floor(dist / 16));
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(owner.x, owner.y);
    ctx.lineTo(proj.x, proj.y);
    ctx.stroke();

    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      ctx.fillStyle = i % 2 === 0 ? '#64748B' : '#E2E8F0';
      ctx.beginPath();
      ctx.arc(owner.x + dx * t, owner.y + dy * t, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }

    const angle = Math.atan2(proj.vy, proj.vx);
    ctx.translate(proj.x, proj.y);
    ctx.rotate(angle);
    ctx.fillStyle = '#F8FAFC';
    ctx.beginPath();
    ctx.moveTo(10, 0);
    ctx.lineTo(-6, -8);
    ctx.lineTo(-2, 0);
    ctx.lineTo(-6, 8);
    ctx.closePath();
    ctx.fill();
  } else if (proj.kind === 'flame') {
    const angle = Math.atan2(proj.vy, proj.vx);
    ctx.translate(proj.x, proj.y);
    ctx.rotate(angle);
    const flicker = 1 + Math.sin(time * 24) * 0.1;
    ctx.strokeStyle = '#F97316';
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(-8, 0, 24 * flicker, -0.85, 0.85);
    ctx.stroke();

    ctx.strokeStyle = '#FDE047';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(-6, 0, 22 * flicker, -0.7, 0.7);
    ctx.stroke();
  } else if (proj.kind === 'fireball') {
    ctx.fillStyle = 'rgba(249, 115, 22, 0.38)';
    ctx.beginPath();
    ctx.arc(proj.x, proj.y, proj.radius + 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#F97316';
    ctx.beginPath();
    ctx.arc(proj.x, proj.y, proj.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FEF08A';
    ctx.beginPath();
    ctx.arc(proj.x, proj.y, proj.radius * 0.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (proj.kind === 'dagger') {
    const angle = Math.atan2(proj.vy, proj.vx);
    ctx.translate(proj.x, proj.y);
    ctx.rotate(angle);
    ctx.fillStyle = '#E2E8F0';
    ctx.beginPath();
    ctx.moveTo(11, 0);
    ctx.lineTo(-7, -3.5);
    ctx.lineTo(-4, 0);
    ctx.lineTo(-7, 3.5);
    ctx.closePath();
    ctx.fill();
  } else {
    const angle = Math.atan2(proj.vy, proj.vx);
    ctx.translate(proj.x, proj.y);
    ctx.rotate(angle);
    ctx.strokeStyle = '#F87171';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-10, 0);
    ctx.lineTo(10, 0);
    ctx.stroke();
    ctx.fillStyle = '#FCA5A5';
    ctx.beginPath();
    ctx.moveTo(13, 0);
    ctx.lineTo(6, -3.5);
    ctx.lineTo(6, 3.5);
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();
}

function drawAimReticle(
  ctx: CanvasRenderingContext2D,
  player: RenderPlayer,
  mx: number,
  my: number,
  isSky = false
): void {
  ctx.save();

  const dx = mx - player.x;
  const dy = my - player.y;
  const dist = Math.hypot(dx, dy);
  if (dist > 36) {
    ctx.strokeStyle = isSky ? 'rgba(56, 189, 248, 0.2)' : 'rgba(245, 158, 11, 0.16)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([5, 7]);
    ctx.beginPath();
    ctx.moveTo(player.x + (dx / dist) * 30, player.y + (dy / dist) * 30);
    ctx.lineTo(mx, my);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  ctx.strokeStyle = isSky ? 'rgba(56, 189, 248, 0.9)' : 'rgba(245, 158, 11, 0.85)';
  ctx.lineWidth = 1.75;
  ctx.beginPath();
  ctx.arc(mx, my, 10, 0, Math.PI * 2);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(mx - 15, my);
  ctx.lineTo(mx - 6, my);
  ctx.moveTo(mx + 6, my);
  ctx.lineTo(mx + 15, my);
  ctx.moveTo(mx, my - 15);
  ctx.lineTo(mx, my - 6);
  ctx.moveTo(mx, my + 6);
  ctx.lineTo(mx, my + 15);
  ctx.stroke();

  ctx.restore();
}
