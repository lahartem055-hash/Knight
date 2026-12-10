import { useEffect, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { KNIGHT_ATTACKS } from '../game/attacks';
import {
  PRESET_LAPTOP_CONTROLS,
  PRESET_LETTERS_CONTROLS,
  PRESET_NUMPAD_CONTROLS,
  formatKeyCode,
} from '../game/controls';
import { TwoPlayerControls } from '../game/types';
import { AttackIcon } from './AttackIcon';

interface ControlsCustomizerProps {
  controls: TwoPlayerControls;
  onChange: (next: TwoPlayerControls) => void;
  onClose?: () => void;
  closeLabel?: string;
}

type BindingTarget =
  | { player: 'p1' | 'p2'; kind: 'move'; dir: 'up' | 'down' | 'left' | 'right' }
  | { player: 'p1' | 'p2'; kind: 'attack'; index: number };

export function ControlsCustomizer({
  controls,
  onChange,
  onClose,
  closeLabel = 'Готово',
}: ControlsCustomizerProps) {
  const [listening, setListening] = useState<BindingTarget | null>(null);

  useEffect(() => {
    if (!listening) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.code === 'Escape') {
        setListening(null);
        return;
      }

      const next: TwoPlayerControls = {
        p1AimMode: controls.p1AimMode,
        p1: { ...controls.p1, attacks: [...controls.p1.attacks] },
        p2: { ...controls.p2, attacks: [...controls.p2.attacks] },
      };

      const targetPlayer = listening.player === 'p1' ? next.p1 : next.p2;
      if (listening.kind === 'move') {
        targetPlayer[listening.dir] = e.code;
      } else {
        targetPlayer.attacks[listening.index] = e.code;
      }

      onChange(next);
      setListening(null);
    };

    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [listening, controls, onChange]);

  // Detect duplicate key bindings across P1 & P2
  const keyCounts = new Map<string, number>();
  const register = (code: string) => keyCounts.set(code, (keyCounts.get(code) ?? 0) + 1);
  [controls.p1.up, controls.p1.down, controls.p1.left, controls.p1.right, ...controls.p1.attacks].forEach(register);
  [controls.p2.up, controls.p2.down, controls.p2.left, controls.p2.right, ...controls.p2.attacks].forEach(register);

  const isDuplicate = (code: string) => (keyCounts.get(code) ?? 0) > 1;

  const renderPlayerColumn = (playerKey: 'p1' | 'p2') => {
    const cfg = playerKey === 'p1' ? controls.p1 : controls.p2;
    const isP1 = playerKey === 'p1';
    const title = isP1 ? 'Гравець 1 (Золотий лицар)' : 'Гравець 2 (Лазурний лицар)';
    const badgeColor = isP1 ? 'text-amber-300' : 'text-sky-300';

    const dirs: Array<{ dir: 'up' | 'down' | 'left' | 'right'; label: string }> = [
      { dir: 'up', label: 'Вгору' },
      { dir: 'down', label: 'Вниз' },
      { dir: 'left', label: 'Ліворуч' },
      { dir: 'right', label: 'Праворуч' },
    ];

    return (
      <div className="rounded-lg border border-white/10 bg-[#18202D] p-4">
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <h3 className={`text-base font-semibold ${badgeColor}`}>{title}</h3>
          {isP1 && (
            <div className="flex items-center gap-1 rounded-md bg-[#11161F] p-1 text-[11px]">
              <button
                type="button"
                onClick={() => onChange({ ...controls, p1AimMode: 'keyboard' })}
                className={`rounded px-2 py-1 font-medium transition-colors whitespace-nowrap ${
                  controls.p1AimMode === 'keyboard'
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Приціл: Рух
              </button>
              <button
                type="button"
                onClick={() => onChange({ ...controls, p1AimMode: 'mouse' })}
                className={`rounded px-2 py-1 font-medium transition-colors whitespace-nowrap ${
                  controls.p1AimMode === 'mouse'
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Приціл: Миша
              </button>
            </div>
          )}
        </div>

        {/* Movement */}
        <div className="mt-3">
          <div className="text-xs font-medium text-slate-400">Переміщення</div>
          <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {dirs.map(({ dir, label }) => {
              const code = cfg[dir];
              const active =
                listening?.player === playerKey &&
                listening.kind === 'move' &&
                listening.dir === dir;
              const dup = isDuplicate(code);

              return (
                <button
                  key={dir}
                  type="button"
                  onClick={() => setListening({ player: playerKey, kind: 'move', dir })}
                  className={`flex flex-col items-center rounded-md border px-2 py-2 text-center transition-colors ${
                    active
                      ? 'border-amber-400 bg-amber-500/20'
                      : dup
                        ? 'border-rose-500/70 bg-rose-950/30'
                        : 'border-white/10 bg-[#11161F] hover:border-white/25'
                  }`}
                >
                  <span className="text-[10px] text-slate-400">{label}</span>
                  <span className="mt-1 font-mono-tabular text-xs font-semibold text-slate-100">
                    {active ? 'Клавіша...' : formatKeyCode(code)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 10 Attacks */}
        <div className="mt-4">
          <div className="text-xs font-medium text-slate-400">10 бойових атак (натисніть для зміни)</div>
          <div className="mt-2 grid grid-cols-2 gap-1.5">
            {KNIGHT_ATTACKS.map((atk) => {
              const code = cfg.attacks[atk.index];
              const active =
                listening?.player === playerKey &&
                listening.kind === 'attack' &&
                listening.index === atk.index;
              const dup = isDuplicate(code);

              return (
                <button
                  key={atk.id}
                  type="button"
                  onClick={() =>
                    setListening({ player: playerKey, kind: 'attack', index: atk.index })
                  }
                  className={`flex items-center justify-between gap-2 rounded-md border px-2.5 py-2 text-left transition-colors ${
                    active
                      ? 'border-amber-400 bg-amber-500/20'
                      : dup
                        ? 'border-rose-500/70 bg-rose-950/30'
                        : 'border-white/10 bg-[#11161F] hover:border-white/25'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <AttackIcon
                      iconKey={atk.iconKey}
                      className="h-3.5 w-3.5 shrink-0"
                      color={atk.accentColor}
                    />
                    <span className="truncate text-xs text-slate-200">{atk.shortName}</span>
                  </div>
                  <span
                    className={`font-mono-tabular text-xs font-semibold shrink-0 ${
                      active ? 'text-amber-300' : dup ? 'text-rose-300' : badgeColor
                    }`}
                  >
                    {active ? '...' : formatKeyCode(code)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="rounded-xl border border-white/10 bg-[#141A24]/95 p-6 backdrop-blur-md">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
        <div>
          <h2 className="font-display text-3xl font-bold text-slate-100">
            Змінне керування для гри вдвох
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            Натисніть на будь-яку кнопку та вкажіть зручну клавішу (Esc скасовує вибір). Червоним підсвічуються однакові клавіші.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onChange(PRESET_LAPTOP_CONTROLS)}
            className="rounded-lg border border-white/15 bg-[#1B2331] px-3 py-2 text-xs font-medium text-slate-200 transition-colors hover:bg-[#232D3F] whitespace-nowrap"
          >
            Ноутбук (WASD + Стрілки)
          </button>
          <button
            type="button"
            onClick={() => onChange(PRESET_NUMPAD_CONTROLS)}
            className="rounded-lg border border-white/15 bg-[#1B2331] px-3 py-2 text-xs font-medium text-slate-200 transition-colors hover:bg-[#232D3F] whitespace-nowrap"
          >
            ПК з NumPad
          </button>
          <button
            type="button"
            onClick={() => onChange(PRESET_LETTERS_CONTROLS)}
            className="rounded-lg border border-white/15 bg-[#1B2331] px-3 py-2 text-xs font-medium text-slate-200 transition-colors hover:bg-[#232D3F] whitespace-nowrap"
          >
            WASD vs IJKL
          </button>
          <button
            type="button"
            onClick={() => onChange(PRESET_LAPTOP_CONTROLS)}
            aria-label="Скинути за замовчуванням"
            className="flex items-center gap-1 rounded-lg border border-white/15 bg-[#1B2331] px-3 py-2 text-xs font-medium text-slate-300 transition-colors hover:bg-[#232D3F]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Скинути</span>
          </button>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg bg-amber-500 px-4 py-2 text-sm font-semibold text-slate-950 transition-colors hover:bg-amber-400 whitespace-nowrap"
            >
              {closeLabel}
            </button>
          )}
        </div>
      </div>

      <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-2">
        {renderPlayerColumn('p1')}
        {renderPlayerColumn('p2')}
      </div>
    </div>
  );
}
