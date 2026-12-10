import type { AttackDefinition, AttackIndex, PassiveUpgradeDef, UpgradeProfile } from './types.ts';

export const MAX_UPGRADE_LEVEL = 5;

export const DEFAULT_UPGRADES: UpgradeProfile = {
  attackLevels: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
  passives: {
    vitality: 1,
    endurance: 1,
    agility: 1,
  },
};

export const PASSIVE_UPGRADES: PassiveUpgradeDef[] = [
  {
    id: 'vitality',
    name: 'Гартовані лати',
    description: '+25 максимального здоров’я за кожен рівень прокачки.',
    maxLevel: MAX_UPGRADE_LEVEL,
    baseCost: 70,
  },
  {
    id: 'endurance',
    name: 'Невтомне серце',
    description: '+15 макс. витривалості та +3/с її відновлення за кожен рівень.',
    maxLevel: MAX_UPGRADE_LEVEL,
    baseCost: 65,
  },
  {
    id: 'agility',
    name: 'Легкий крок',
    description: '+18 швидкості бігу лицаря за кожен рівень прокачки.',
    maxLevel: MAX_UPGRADE_LEVEL,
    baseCost: 60,
  },
];

export const KNIGHT_ATTACKS: AttackDefinition[] = [
  {
    index: 0,
    id: 'sword_slash',
    name: 'Рублячий удар',
    shortName: 'Меч',
    keyLabel: 'ЛКМ',
    altKeyLabel: '1',
    cooldown: 0.28,
    staminaCost: 0,
    damage: 28,
    range: 86,
    description: 'Швидкий широкий замах мечем. Відновлює +6 витривалості при влучанні.',
    upgradeNote: '+22% шкоди, -8% затримки; на 3+ рівні ширший радіус.',
    accentColor: '#F59E0B',
    iconKey: 'sword',
  },
  {
    index: 1,
    id: 'shield_bash',
    name: 'Таран щитом',
    shortName: 'Щит',
    keyLabel: 'ПКМ',
    altKeyLabel: '2',
    cooldown: 2.5,
    staminaCost: 15,
    damage: 22,
    range: 92,
    description: 'Ривок вперед із блоком щита. Пробиває щити ворогів і оглушує на 1.2 с.',
    upgradeNote: '+22% шкоди, -8% перезарядки; на 3+ рівні оглушення 1.6 с.',
    accentColor: '#38BDF8',
    iconKey: 'shield',
  },
  {
    index: 2,
    id: 'lance_charge',
    name: 'Ривок списом',
    shortName: 'Спис',
    keyLabel: 'Space',
    altKeyLabel: '3',
    cooldown: 3.5,
    staminaCost: 20,
    damage: 42,
    range: 250,
    description: 'Стрімкий прорив крізь ряди лицарів у напрямку курсора.',
    upgradeNote: '+22% шкоди, -8% перезарядки; на 3+ рівні вищий пробивний імпульс.',
    accentColor: '#E2E8F0',
    iconKey: 'lance',
  },
  {
    index: 3,
    id: 'whirlwind',
    name: 'Вихор клинка',
    shortName: 'Вихор',
    keyLabel: 'Q',
    altKeyLabel: '4',
    cooldown: 4.5,
    staminaCost: 25,
    damage: 50,
    range: 105,
    description: 'Подвійний круговий розмах на 360°, що вражає всіх ворогів навколо.',
    upgradeNote: '+22% шкоди, -8% перезарядки; на 3+ рівні +22% радіусу вихору.',
    accentColor: '#FBBF24',
    iconKey: 'whirlwind',
  },
  {
    index: 4,
    id: 'dagger_volley',
    name: 'Залп кинджалів',
    shortName: 'Кинджали',
    keyLabel: 'E',
    altKeyLabel: '5',
    cooldown: 2.0,
    staminaCost: 12,
    damage: 54,
    range: 520,
    description: 'Кидає сталеві кинджали віялом у бік прицілу.',
    upgradeNote: '+22% шкоди; на 3+ рівні кидає 5 кинджалів замість 3!',
    accentColor: '#94A3B8',
    iconKey: 'dagger',
  },
  {
    index: 5,
    id: 'warhammer_smash',
    name: 'Удар молотом',
    shortName: 'Молот',
    keyLabel: 'R',
    altKeyLabel: '6',
    cooldown: 6.0,
    staminaCost: 30,
    damage: 58,
    range: 135,
    description: 'Потужний удар об землю. Сповільнює ворогів та пробиває щитоносців.',
    upgradeNote: '+22% шкоди, -8% перезарядки; на 3+ рівні більша зона удару.',
    accentColor: '#FB923C',
    iconKey: 'hammer',
  },
  {
    index: 6,
    id: 'flame_wave',
    name: 'Вогняна хвиля',
    shortName: 'Полум’я',
    keyLabel: 'F',
    altKeyLabel: '7',
    cooldown: 5.5,
    staminaCost: 25,
    damage: 44,
    range: 460,
    description: 'Випускає палаючий серп, що пробиває щити й ворогів та підпалює їх.',
    upgradeNote: '+22% шкоди та сильніше горіння на 4+ рівні.',
    accentColor: '#F97316',
    iconKey: 'flame',
  },
  {
    index: 7,
    id: 'chain_hook',
    name: 'Ланцюговий гак',
    shortName: 'Гак',
    keyLabel: 'Z',
    altKeyLabel: '8',
    cooldown: 6.0,
    staminaCost: 20,
    damage: 26,
    range: 440,
    description: 'Вистрілює залізний ланцюг, що притягує ворожого лицаря та оглушує його.',
    upgradeNote: '+22% шкоди, -8% перезарядки та довший ланцюг.',
    accentColor: '#CBD5E1',
    iconKey: 'chain',
  },
  {
    index: 8,
    id: 'arrow_barrage',
    name: 'Град стріл',
    shortName: 'Стріли',
    keyLabel: 'X',
    altKeyLabel: '9',
    cooldown: 7.5,
    staminaCost: 35,
    damage: 64,
    range: 420,
    description: 'Викликає залп стріл у точку курсора, накриваючи велику площу.',
    upgradeNote: '+22% шкоди; на 3+ рівні +25% площі обстрілу.',
    accentColor: '#4ADE80',
    iconKey: 'arrows',
  },
  {
    index: 9,
    id: 'holy_judgment',
    name: 'Кара небесна',
    shortName: 'Кара',
    keyLabel: 'C',
    altKeyLabel: '0',
    cooldown: 12.0,
    staminaCost: 50,
    damage: 90,
    range: 185,
    description: 'Золотий вибух клинка: пробиває будь-який захист і зцілює за влучання.',
    upgradeNote: '+22% шкоди, -8% перезарядки; на 4+ рівні зцілення +24 HP за ворога.',
    accentColor: '#FDE047',
    iconKey: 'judgment',
  },
];

export interface ComputedAttackStats {
  damage: number;
  cooldown: number;
  staminaCost: number;
  range: number;
  level: number;
}

export function getAttackStats(index: AttackIndex, level = 1): ComputedAttackStats {
  const def = KNIGHT_ATTACKS[index];
  const lv = Math.max(1, Math.min(MAX_UPGRADE_LEVEL, level));
  const dmgMult = 1 + (lv - 1) * 0.22;
  const cdMult = Math.pow(0.92, lv - 1);
  const stamMult = Math.pow(0.95, lv - 1);
  const rangeBonus = lv >= 3 ? (index === 0 || index === 3 || index === 5 ? 1.2 : 1.1) : 1;

  return {
    level: lv,
    damage: Math.round(def.damage * dmgMult),
    cooldown: Number((def.cooldown * cdMult).toFixed(2)),
    staminaCost: def.staminaCost === 0 ? 0 : Math.max(5, Math.round(def.staminaCost * stamMult)),
    range: Math.round(def.range * rangeBonus),
  };
}

export function getAttackUpgradeCost(index: AttackIndex, currentLevel: number): number {
  const base = 45 + index * 7;
  return Math.round(base * Math.pow(1.55, currentLevel - 1));
}

export function getPassiveUpgradeCost(baseCost: number, currentLevel: number): number {
  return Math.round(baseCost * Math.pow(1.6, currentLevel - 1));
}
