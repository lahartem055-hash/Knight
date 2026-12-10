import type { TwoPlayerControls } from './types.ts';

export const PRESET_LAPTOP_CONTROLS: TwoPlayerControls = {
  p1AimMode: 'keyboard',
  p1: {
    up: 'KeyW',
    down: 'KeyS',
    left: 'KeyA',
    right: 'KeyD',
    attacks: [
      'KeyF',
      'KeyG',
      'Space',
      'KeyQ',
      'KeyE',
      'KeyR',
      'KeyT',
      'KeyZ',
      'KeyX',
      'KeyC',
    ],
  },
  p2: {
    up: 'ArrowUp',
    down: 'ArrowDown',
    left: 'ArrowLeft',
    right: 'ArrowRight',
    attacks: [
      'Enter',
      'ShiftRight',
      'Slash',
      'Period',
      'Comma',
      'KeyL',
      'KeyK',
      'KeyJ',
      'KeyP',
      'KeyO',
    ],
  },
};

export const PRESET_NUMPAD_CONTROLS: TwoPlayerControls = {
  p1AimMode: 'keyboard',
  p1: { ...PRESET_LAPTOP_CONTROLS.p1, attacks: [...PRESET_LAPTOP_CONTROLS.p1.attacks] },
  p2: {
    up: 'ArrowUp',
    down: 'ArrowDown',
    left: 'ArrowLeft',
    right: 'ArrowRight',
    attacks: [
      'Numpad0',
      'Numpad1',
      'Numpad2',
      'Numpad3',
      'Numpad4',
      'Numpad5',
      'Numpad6',
      'Numpad7',
      'Numpad8',
      'Numpad9',
    ],
  },
};

export const PRESET_LETTERS_CONTROLS: TwoPlayerControls = {
  p1AimMode: 'keyboard',
  p1: { ...PRESET_LAPTOP_CONTROLS.p1, attacks: [...PRESET_LAPTOP_CONTROLS.p1.attacks] },
  p2: {
    up: 'KeyI',
    down: 'KeyK',
    left: 'KeyJ',
    right: 'KeyL',
    attacks: [
      'KeyH',
      'KeyY',
      'KeyU',
      'KeyO',
      'KeyP',
      'KeyN',
      'KeyM',
      'Comma',
      'Period',
      'Slash',
    ],
  },
};

export function formatKeyCode(code: string): string {
  if (!code) return '—';
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code.startsWith('Numpad')) return `Num${code.slice(6)}`;
  switch (code) {
    case 'ArrowUp':
      return '↑';
    case 'ArrowDown':
      return '↓';
    case 'ArrowLeft':
      return '←';
    case 'ArrowRight':
      return '→';
    case 'Space':
      return 'Space';
    case 'Enter':
      return 'Enter';
    case 'ShiftLeft':
      return 'LShift';
    case 'ShiftRight':
      return 'RShift';
    case 'ControlLeft':
      return 'LCtrl';
    case 'ControlRight':
      return 'RCtrl';
    case 'Slash':
      return '/';
    case 'Period':
      return '.';
    case 'Comma':
      return ',';
    case 'Semicolon':
      return ';';
    case 'Quote':
      return "'";
    case 'BracketLeft':
      return '[';
    case 'BracketRight':
      return ']';
    case 'Backslash':
      return '\\';
    default:
      return code;
  }
}

export function sanitizeControls(raw?: Partial<TwoPlayerControls>): TwoPlayerControls {
  const fallback = PRESET_LAPTOP_CONTROLS;
  const p1Attacks =
    Array.isArray(raw?.p1?.attacks) && raw.p1.attacks.length === 10
      ? raw.p1.attacks.map((k, i) => (typeof k === 'string' && k ? k : fallback.p1.attacks[i]))
      : [...fallback.p1.attacks];

  const p2Attacks =
    Array.isArray(raw?.p2?.attacks) && raw.p2.attacks.length === 10
      ? raw.p2.attacks.map((k, i) => (typeof k === 'string' && k ? k : fallback.p2.attacks[i]))
      : [...fallback.p2.attacks];

  return {
    p1AimMode: raw?.p1AimMode === 'mouse' ? 'mouse' : 'keyboard',
    p1: {
      up: raw?.p1?.up || fallback.p1.up,
      down: raw?.p1?.down || fallback.p1.down,
      left: raw?.p1?.left || fallback.p1.left,
      right: raw?.p1?.right || fallback.p1.right,
      attacks: p1Attacks,
    },
    p2: {
      up: raw?.p2?.up || fallback.p2.up,
      down: raw?.p2?.down || fallback.p2.down,
      left: raw?.p2?.left || fallback.p2.left,
      right: raw?.p2?.right || fallback.p2.right,
      attacks: p2Attacks,
    },
  };
}
