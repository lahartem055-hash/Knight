import type { ArenaDefinition, Obstacle } from './types.ts';

export const ARENAS: ArenaDefinition[] = [
  {
    id: 'courtyard',
    index: 0,
    name: 'Кам’яний Двір',
    subtitle: 'Класична турнірна арена з кам’яними колонами та барикадами',
    difficultyLabel: 'Легкий старт',
    width: 1760,
    height: 1160,
    floorColor: '#19202A',
    floorAltColor: '#1E2632',
    gridColor: 'rgba(148, 163, 184, 0.08)',
    borderColor: '#334155',
    ambientGlow: 'rgba(245, 158, 11, 0.14)',
    playerSpawn: { x: 880, y: 580 },
    obstacles: [
      { id: 'c_p1', shape: 'circle', kind: 'pillar', x: 520, y: 340, r: 44, blocksProjectiles: true },
      { id: 'c_p2', shape: 'circle', kind: 'pillar', x: 1240, y: 340, r: 44, blocksProjectiles: true },
      { id: 'c_p3', shape: 'circle', kind: 'pillar', x: 520, y: 820, r: 44, blocksProjectiles: true },
      { id: 'c_p4', shape: 'circle', kind: 'pillar', x: 1240, y: 820, r: 44, blocksProjectiles: true },
      { id: 'c_b1', shape: 'rect', kind: 'barricade', x: 760, y: 230, w: 240, h: 46, blocksProjectiles: true },
      { id: 'c_b2', shape: 'rect', kind: 'barricade', x: 760, y: 884, w: 240, h: 46, blocksProjectiles: true },
      { id: 'c_br1', shape: 'circle', kind: 'brazier', x: 310, y: 580, r: 30, blocksProjectiles: false, hazardDps: 14 },
      { id: 'c_br2', shape: 'circle', kind: 'brazier', x: 1450, y: 580, r: 30, blocksProjectiles: false, hazardDps: 14 },
    ],
    waves: [
      [{ kind: 'footman', count: 4 }],
      [
        { kind: 'footman', count: 3 },
        { kind: 'crossbow', count: 2 },
        { kind: 'shieldbearer', count: 1 },
      ],
      [
        { kind: 'footman', count: 3 },
        { kind: 'crossbow', count: 2 },
        { kind: 'halberdier', count: 1 },
        { kind: 'champion', count: 1 },
      ],
    ],
  },
  {
    id: 'bastion',
    index: 1,
    name: 'Руїни Бастіону',
    subtitle: 'Зруйновані мури фортеці з вузькими проходами та укриттями',
    difficultyLabel: 'Середня',
    width: 1840,
    height: 1220,
    floorColor: '#171C22',
    floorAltColor: '#1D242B',
    gridColor: 'rgba(148, 163, 184, 0.07)',
    borderColor: '#475569',
    ambientGlow: 'rgba(56, 189, 248, 0.12)',
    playerSpawn: { x: 920, y: 610 },
    obstacles: [
      { id: 'b_w1', shape: 'rect', kind: 'wall', x: 420, y: 260, w: 260, h: 52, blocksProjectiles: true },
      { id: 'b_w2', shape: 'rect', kind: 'wall', x: 1160, y: 260, w: 260, h: 52, blocksProjectiles: true },
      { id: 'b_w3', shape: 'rect', kind: 'wall', x: 420, y: 908, w: 260, h: 52, blocksProjectiles: true },
      { id: 'b_w4', shape: 'rect', kind: 'wall', x: 1160, y: 908, w: 260, h: 52, blocksProjectiles: true },
      { id: 'b_w5', shape: 'rect', kind: 'wall', x: 350, y: 490, w: 54, h: 240, blocksProjectiles: true },
      { id: 'b_w6', shape: 'rect', kind: 'wall', x: 1436, y: 490, w: 54, h: 240, blocksProjectiles: true },
      { id: 'b_p1', shape: 'circle', kind: 'pillar', x: 750, y: 470, r: 36, blocksProjectiles: true },
      { id: 'b_p2', shape: 'circle', kind: 'pillar', x: 1090, y: 470, r: 36, blocksProjectiles: true },
      { id: 'b_p3', shape: 'circle', kind: 'pillar', x: 750, y: 750, r: 36, blocksProjectiles: true },
      { id: 'b_p4', shape: 'circle', kind: 'pillar', x: 1090, y: 750, r: 36, blocksProjectiles: true },
    ],
    waves: [
      [
        { kind: 'footman', count: 3 },
        { kind: 'crossbow', count: 2 },
        { kind: 'shieldbearer', count: 1 },
      ],
      [
        { kind: 'footman', count: 3 },
        { kind: 'crossbow', count: 2 },
        { kind: 'assassin', count: 2 },
        { kind: 'halberdier', count: 1 },
      ],
      [
        { kind: 'shieldbearer', count: 2 },
        { kind: 'crossbow', count: 2 },
        { kind: 'assassin', count: 1 },
        { kind: 'champion', count: 1 },
      ],
    ],
  },
  {
    id: 'forge',
    index: 2,
    name: 'Кузня Війни',
    subtitle: 'Вогняні жаровні та масивні ковадла, де помилка коштує здоров’я',
    difficultyLabel: 'Підвищена',
    width: 1840,
    height: 1220,
    floorColor: '#1B1617',
    floorAltColor: '#231C1E',
    gridColor: 'rgba(251, 146, 60, 0.08)',
    borderColor: '#57534E',
    ambientGlow: 'rgba(249, 115, 22, 0.2)',
    playerSpawn: { x: 920, y: 610 },
    obstacles: [
      { id: 'f_a1', shape: 'rect', kind: 'anvil', x: 640, y: 360, w: 120, h: 74, blocksProjectiles: true },
      { id: 'f_a2', shape: 'rect', kind: 'anvil', x: 1080, y: 360, w: 120, h: 74, blocksProjectiles: true },
      { id: 'f_a3', shape: 'rect', kind: 'anvil', x: 640, y: 786, w: 120, h: 74, blocksProjectiles: true },
      { id: 'f_a4', shape: 'rect', kind: 'anvil', x: 1080, y: 786, w: 120, h: 74, blocksProjectiles: true },
      { id: 'f_br1', shape: 'circle', kind: 'brazier', x: 920, y: 310, r: 34, blocksProjectiles: false, hazardDps: 18 },
      { id: 'f_br2', shape: 'circle', kind: 'brazier', x: 920, y: 910, r: 34, blocksProjectiles: false, hazardDps: 18 },
      { id: 'f_br3', shape: 'circle', kind: 'brazier', x: 430, y: 610, r: 34, blocksProjectiles: false, hazardDps: 18 },
      { id: 'f_br4', shape: 'circle', kind: 'brazier', x: 1410, y: 610, r: 34, blocksProjectiles: false, hazardDps: 18 },
      { id: 'f_w1', shape: 'rect', kind: 'wall', x: 240, y: 240, w: 160, h: 48, blocksProjectiles: true },
      { id: 'f_w2', shape: 'rect', kind: 'wall', x: 1440, y: 932, w: 160, h: 48, blocksProjectiles: true },
    ],
    waves: [
      [
        { kind: 'footman', count: 4 },
        { kind: 'pyromancer', count: 1 },
        { kind: 'halberdier', count: 2 },
      ],
      [
        { kind: 'shieldbearer', count: 2 },
        { kind: 'crossbow', count: 2 },
        { kind: 'pyromancer', count: 2 },
        { kind: 'assassin', count: 1 },
      ],
      [
        { kind: 'halberdier', count: 2 },
        { kind: 'pyromancer', count: 2 },
        { kind: 'juggernaut', count: 1 },
        { kind: 'champion', count: 1 },
      ],
    ],
  },
  {
    id: 'throne',
    index: 3,
    name: 'Тронний Зал',
    subtitle: 'Велична зала з подвійною колонадою та королівськими захисниками',
    difficultyLabel: 'Складна',
    width: 1960,
    height: 1280,
    floorColor: '#161822',
    floorAltColor: '#1D202D',
    gridColor: 'rgba(234, 179, 8, 0.08)',
    borderColor: '#4B5563',
    ambientGlow: 'rgba(234, 179, 8, 0.16)',
    playerSpawn: { x: 980, y: 780 },
    obstacles: [
      { id: 't_d1', shape: 'rect', kind: 'dais', x: 820, y: 240, w: 320, h: 96, blocksProjectiles: true },
      { id: 't_p1', shape: 'circle', kind: 'pillar', x: 520, y: 320, r: 42, blocksProjectiles: true },
      { id: 't_p2', shape: 'circle', kind: 'pillar', x: 520, y: 640, r: 42, blocksProjectiles: true },
      { id: 't_p3', shape: 'circle', kind: 'pillar', x: 520, y: 960, r: 42, blocksProjectiles: true },
      { id: 't_p4', shape: 'circle', kind: 'pillar', x: 1440, y: 320, r: 42, blocksProjectiles: true },
      { id: 't_p5', shape: 'circle', kind: 'pillar', x: 1440, y: 640, r: 42, blocksProjectiles: true },
      { id: 't_p6', shape: 'circle', kind: 'pillar', x: 1440, y: 960, r: 42, blocksProjectiles: true },
      { id: 't_b1', shape: 'rect', kind: 'barricade', x: 760, y: 540, w: 120, h: 42, blocksProjectiles: true },
      { id: 't_b2', shape: 'rect', kind: 'barricade', x: 1080, y: 540, w: 120, h: 42, blocksProjectiles: true },
      { id: 't_br1', shape: 'circle', kind: 'brazier', x: 750, y: 288, r: 28, blocksProjectiles: false, hazardDps: 18 },
      { id: 't_br2', shape: 'circle', kind: 'brazier', x: 1210, y: 288, r: 28, blocksProjectiles: false, hazardDps: 18 },
    ],
    waves: [
      [
        { kind: 'shieldbearer', count: 2 },
        { kind: 'crossbow', count: 3 },
        { kind: 'assassin', count: 2 },
      ],
      [
        { kind: 'halberdier', count: 2 },
        { kind: 'pyromancer', count: 2 },
        { kind: 'assassin', count: 2 },
        { kind: 'champion', count: 1 },
      ],
      [
        { kind: 'shieldbearer', count: 2 },
        { kind: 'juggernaut', count: 1 },
        { kind: 'pyromancer', count: 2 },
        { kind: 'champion', count: 2 },
      ],
    ],
  },
  {
    id: 'frost_bridge',
    index: 4,
    name: 'Крижаний Плац',
    subtitle: 'Льодові моноліти та відкриті коридори під перехресним вогнем стрільців',
    difficultyLabel: 'Висока',
    width: 1960,
    height: 1240,
    floorColor: '#121D29',
    floorAltColor: '#162433',
    gridColor: 'rgba(125, 211, 252, 0.09)',
    borderColor: '#38BDF8',
    ambientGlow: 'rgba(56, 189, 248, 0.18)',
    playerSpawn: { x: 980, y: 620 },
    obstacles: [
      { id: 'fb_i1', shape: 'circle', kind: 'ice', x: 640, y: 400, r: 46, blocksProjectiles: true },
      { id: 'fb_i2', shape: 'circle', kind: 'ice', x: 1320, y: 400, r: 46, blocksProjectiles: true },
      { id: 'fb_i3', shape: 'circle', kind: 'ice', x: 640, y: 840, r: 46, blocksProjectiles: true },
      { id: 'fb_i4', shape: 'circle', kind: 'ice', x: 1320, y: 840, r: 46, blocksProjectiles: true },
      { id: 'fb_w1', shape: 'rect', kind: 'wall', x: 900, y: 270, w: 160, h: 48, blocksProjectiles: true },
      { id: 'fb_w2', shape: 'rect', kind: 'wall', x: 900, y: 922, w: 160, h: 48, blocksProjectiles: true },
      { id: 'fb_i5', shape: 'rect', kind: 'ice', x: 340, y: 560, w: 72, h: 120, blocksProjectiles: true },
      { id: 'fb_i6', shape: 'rect', kind: 'ice', x: 1548, y: 560, w: 72, h: 120, blocksProjectiles: true },
    ],
    waves: [
      [
        { kind: 'crossbow', count: 4 },
        { kind: 'shieldbearer', count: 2 },
        { kind: 'assassin', count: 2 },
      ],
      [
        { kind: 'assassin', count: 3 },
        { kind: 'pyromancer', count: 2 },
        { kind: 'juggernaut', count: 1 },
        { kind: 'halberdier', count: 2 },
      ],
      [
        { kind: 'crossbow', count: 3 },
        { kind: 'shieldbearer', count: 2 },
        { kind: 'juggernaut', count: 2 },
        { kind: 'champion', count: 1 },
      ],
    ],
  },
  {
    id: 'catacombs',
    index: 5,
    name: 'Темні Катакомби',
    subtitle: 'Тісні підземні склепи з густими колонами для ближніх засідок',
    difficultyLabel: 'Дуже складна',
    width: 1880,
    height: 1280,
    floorColor: '#14131B',
    floorAltColor: '#1A1824',
    gridColor: 'rgba(167, 139, 250, 0.08)',
    borderColor: '#4C1D95',
    ambientGlow: 'rgba(167, 139, 250, 0.16)',
    playerSpawn: { x: 940, y: 640 },
    obstacles: [
      { id: 'ct_p1', shape: 'circle', kind: 'pillar', x: 460, y: 340, r: 40, blocksProjectiles: true },
      { id: 'ct_p2', shape: 'circle', kind: 'pillar', x: 940, y: 340, r: 40, blocksProjectiles: true },
      { id: 'ct_p3', shape: 'circle', kind: 'pillar', x: 1420, y: 340, r: 40, blocksProjectiles: true },
      { id: 'ct_p4', shape: 'circle', kind: 'pillar', x: 460, y: 940, r: 40, blocksProjectiles: true },
      { id: 'ct_p5', shape: 'circle', kind: 'pillar', x: 940, y: 940, r: 40, blocksProjectiles: true },
      { id: 'ct_p6', shape: 'circle', kind: 'pillar', x: 1420, y: 940, r: 40, blocksProjectiles: true },
      { id: 'ct_w1', shape: 'rect', kind: 'wall', x: 630, y: 580, w: 54, h: 160, blocksProjectiles: true },
      { id: 'ct_w2', shape: 'rect', kind: 'wall', x: 1196, y: 580, w: 54, h: 160, blocksProjectiles: true },
      { id: 'ct_br1', shape: 'circle', kind: 'brazier', x: 300, y: 640, r: 28, blocksProjectiles: false, hazardDps: 20 },
      { id: 'ct_br2', shape: 'circle', kind: 'brazier', x: 1580, y: 640, r: 28, blocksProjectiles: false, hazardDps: 20 },
    ],
    waves: [
      [
        { kind: 'assassin', count: 4 },
        { kind: 'shieldbearer', count: 2 },
        { kind: 'halberdier', count: 2 },
      ],
      [
        { kind: 'assassin', count: 3 },
        { kind: 'pyromancer', count: 3 },
        { kind: 'juggernaut', count: 1 },
        { kind: 'champion', count: 1 },
      ],
      [
        { kind: 'assassin', count: 4 },
        { kind: 'shieldbearer', count: 2 },
        { kind: 'juggernaut', count: 2 },
        { kind: 'champion', count: 2 },
      ],
    ],
  },
  {
    id: 'siege_wall',
    index: 6,
    name: 'Облоговий Вал',
    subtitle: 'Укріплені дерев’яні барикади й мури штурмової лінії фронту',
    difficultyLabel: 'Ветеран',
    width: 2040,
    height: 1280,
    floorColor: '#1B1A16',
    floorAltColor: '#22201B',
    gridColor: 'rgba(217, 119, 6, 0.08)',
    borderColor: '#78350F',
    ambientGlow: 'rgba(245, 158, 11, 0.16)',
    playerSpawn: { x: 1020, y: 640 },
    obstacles: [
      { id: 'sw_b1', shape: 'rect', kind: 'barricade', x: 460, y: 310, w: 220, h: 46, blocksProjectiles: true },
      { id: 'sw_b2', shape: 'rect', kind: 'barricade', x: 1360, y: 310, w: 220, h: 46, blocksProjectiles: true },
      { id: 'sw_b3', shape: 'rect', kind: 'barricade', x: 460, y: 924, w: 220, h: 46, blocksProjectiles: true },
      { id: 'sw_b4', shape: 'rect', kind: 'barricade', x: 1360, y: 924, w: 220, h: 46, blocksProjectiles: true },
      { id: 'sw_w1', shape: 'rect', kind: 'wall', x: 860, y: 400, w: 320, h: 52, blocksProjectiles: true },
      { id: 'sw_w2', shape: 'rect', kind: 'wall', x: 860, y: 828, w: 320, h: 52, blocksProjectiles: true },
      { id: 'sw_a1', shape: 'rect', kind: 'anvil', x: 300, y: 590, w: 100, h: 100, blocksProjectiles: true },
      { id: 'sw_a2', shape: 'rect', kind: 'anvil', x: 1640, y: 590, w: 100, h: 100, blocksProjectiles: true },
      { id: 'sw_br1', shape: 'circle', kind: 'brazier', x: 640, y: 640, r: 30, blocksProjectiles: false, hazardDps: 20 },
      { id: 'sw_br2', shape: 'circle', kind: 'brazier', x: 1400, y: 640, r: 30, blocksProjectiles: false, hazardDps: 20 },
    ],
    waves: [
      [
        { kind: 'shieldbearer', count: 3 },
        { kind: 'crossbow', count: 4 },
        { kind: 'pyromancer', count: 2 },
      ],
      [
        { kind: 'halberdier', count: 3 },
        { kind: 'assassin', count: 3 },
        { kind: 'pyromancer', count: 2 },
        { kind: 'juggernaut', count: 2 },
      ],
      [
        { kind: 'shieldbearer', count: 3 },
        { kind: 'pyromancer', count: 3 },
        { kind: 'juggernaut', count: 2 },
        { kind: 'champion', count: 2 },
      ],
    ],
  },
  {
    id: 'blood_sanctum',
    index: 7,
    name: 'Кривавий Вівтар',
    subtitle: 'Фінальне святилище війни з вогняними жаровнями й елітними босами',
    difficultyLabel: 'Кошмар',
    width: 2080,
    height: 1340,
    floorColor: '#191114',
    floorAltColor: '#22161A',
    gridColor: 'rgba(239, 68, 68, 0.09)',
    borderColor: '#7F1D1D',
    ambientGlow: 'rgba(220, 38, 38, 0.22)',
    playerSpawn: { x: 1040, y: 840 },
    obstacles: [
      { id: 'bs_d1', shape: 'rect', kind: 'dais', x: 860, y: 560, w: 360, h: 110, blocksProjectiles: true },
      { id: 'bs_p1', shape: 'circle', kind: 'pillar', x: 540, y: 340, r: 44, blocksProjectiles: true },
      { id: 'bs_p2', shape: 'circle', kind: 'pillar', x: 1540, y: 340, r: 44, blocksProjectiles: true },
      { id: 'bs_p3', shape: 'circle', kind: 'pillar', x: 540, y: 1000, r: 44, blocksProjectiles: true },
      { id: 'bs_p4', shape: 'circle', kind: 'pillar', x: 1540, y: 1000, r: 44, blocksProjectiles: true },
      { id: 'bs_br1', shape: 'circle', kind: 'brazier', x: 760, y: 320, r: 34, blocksProjectiles: false, hazardDps: 24 },
      { id: 'bs_br2', shape: 'circle', kind: 'brazier', x: 1320, y: 320, r: 34, blocksProjectiles: false, hazardDps: 24 },
      { id: 'bs_br3', shape: 'circle', kind: 'brazier', x: 760, y: 1020, r: 34, blocksProjectiles: false, hazardDps: 24 },
      { id: 'bs_br4', shape: 'circle', kind: 'brazier', x: 1320, y: 1020, r: 34, blocksProjectiles: false, hazardDps: 24 },
      { id: 'bs_w1', shape: 'rect', kind: 'wall', x: 280, y: 580, w: 60, h: 180, blocksProjectiles: true },
      { id: 'bs_w2', shape: 'rect', kind: 'wall', x: 1740, y: 580, w: 60, h: 180, blocksProjectiles: true },
    ],
    waves: [
      [
        { kind: 'shieldbearer', count: 3 },
        { kind: 'assassin', count: 4 },
        { kind: 'pyromancer', count: 2 },
        { kind: 'juggernaut', count: 1 },
      ],
      [
        { kind: 'crossbow', count: 4 },
        { kind: 'pyromancer', count: 3 },
        { kind: 'juggernaut', count: 2 },
        { kind: 'champion', count: 2 },
      ],
      [
        { kind: 'shieldbearer', count: 3 },
        { kind: 'assassin', count: 3 },
        { kind: 'pyromancer', count: 3 },
        { kind: 'juggernaut', count: 2 },
        { kind: 'champion', count: 3 },
      ],
    ],
  },
];

export const ARENA_MARGIN = 54;

export function resolveCircleObstacles(
  entity: { x: number; y: number; radius: number },
  arena: ArenaDefinition
): void {
  const minX = ARENA_MARGIN + entity.radius;
  const maxX = arena.width - ARENA_MARGIN - entity.radius;
  const minY = ARENA_MARGIN + entity.radius;
  const maxY = arena.height - ARENA_MARGIN - entity.radius;

  if (entity.x < minX) entity.x = minX;
  if (entity.x > maxX) entity.x = maxX;
  if (entity.y < minY) entity.y = minY;
  if (entity.y > maxY) entity.y = maxY;

  for (const obs of arena.obstacles) {
    if (obs.shape === 'circle' && obs.r) {
      const dx = entity.x - obs.x;
      const dy = entity.y - obs.y;
      const distSq = dx * dx + dy * dy;
      const minDist = entity.radius + obs.r;
      if (distSq < minDist * minDist) {
        const dist = Math.sqrt(distSq) || 0.001;
        const overlap = minDist - dist;
        entity.x += (dx / dist) * overlap;
        entity.y += (dy / dist) * overlap;
      }
    } else if (obs.shape === 'rect' && obs.w && obs.h) {
      const closestX = Math.max(obs.x, Math.min(entity.x, obs.x + obs.w));
      const closestY = Math.max(obs.y, Math.min(entity.y, obs.y + obs.h));
      const dx = entity.x - closestX;
      const dy = entity.y - closestY;
      const distSq = dx * dx + dy * dy;
      if (distSq < entity.radius * entity.radius) {
        if (distSq > 0.0001) {
          const dist = Math.sqrt(distSq);
          const overlap = entity.radius - dist;
          entity.x += (dx / dist) * overlap;
          entity.y += (dy / dist) * overlap;
        } else {
          const left = entity.x - obs.x;
          const right = obs.x + obs.w - entity.x;
          const top = entity.y - obs.y;
          const bottom = obs.y + obs.h - entity.y;
          const minEdge = Math.min(left, right, top, bottom);
          if (minEdge === left) entity.x = obs.x - entity.radius;
          else if (minEdge === right) entity.x = obs.x + obs.w + entity.radius;
          else if (minEdge === top) entity.y = obs.y - entity.radius;
          else entity.y = obs.y + obs.h + entity.radius;
        }
      }
    }
  }
}

export function pointHitsObstacle(x: number, y: number, r: number, obs: Obstacle): boolean {
  if (!obs.blocksProjectiles) return false;
  if (obs.shape === 'circle' && obs.r) {
    const dx = x - obs.x;
    const dy = y - obs.y;
    return dx * dx + dy * dy <= (r + obs.r) * (r + obs.r);
  }
  if (obs.shape === 'rect' && obs.w && obs.h) {
    const cx = Math.max(obs.x, Math.min(x, obs.x + obs.w));
    const cy = Math.max(obs.y, Math.min(y, obs.y + obs.h));
    const dx = x - cx;
    const dy = y - cy;
    return dx * dx + dy * dy <= r * r;
  }
  return false;
}

export function hasLineOfSight(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  arena: ArenaDefinition
): boolean {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const dist = Math.hypot(dx, dy);
  const steps = Math.max(2, Math.ceil(dist / 24));
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const px = x1 + dx * t;
    const py = y1 + dy * t;
    for (const obs of arena.obstacles) {
      if (pointHitsObstacle(px, py, 6, obs)) {
        return false;
      }
    }
  }
  return true;
}
