import { memo, useState } from 'react';
import { KNIGHT_ATTACKS, getAttackStats } from '../game/attacks';
import { formatKeyCode } from '../game/controls';
import { AttackIndex } from '../game/types';
import { AttackIcon } from './AttackIcon';

interface SkillBarProps {
  cooldowns: number[];
  stamina: number;
  attackLevels: number[];
  lastUsedAttack: AttackIndex | null;
  onTriggerAttack: (index: AttackIndex) => void;
  customKeyCodes?: string[];
  compact?: boolean;
  playerBadge?: 'Г1' | 'Г2';
}

export const SkillBar = memo(function SkillBar({
  cooldowns,
  stamina,
  attackLevels,
  lastUsedAttack,
  onTriggerAttack,
  customKeyCodes,
  compact = false,
  playerBadge,
}: SkillBarProps) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const hoveredAttack = hoveredIdx !== null ? KNIGHT_ATTACKS[hoveredIdx] : null;
  const hoveredStats =
    hoveredAttack !== null
      ? getAttackStats(hoveredAttack.index, attackLevels[hoveredAttack.index] ?? 1)
      : null;

  return (
    <div className="pointer-events-auto relative flex flex-col items-center">
      {hoveredAttack && hoveredStats && (
        <div className="mb-2.5 w-80 rounded-lg border border-white/10 bg-[#141923]/95 px-3.5 py-2.5 text-left shadow-xl">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-semibold text-slate-100">
              {hoveredAttack.name}{' '}
              <span className="font-mono-tabular text-xs text-amber-400">
                (Рів. {hoveredStats.level})
              </span>
            </span>
            <span className="font-mono-tabular text-xs text-slate-300">
              {customKeyCodes
                ? formatKeyCode(customKeyCodes[hoveredAttack.index])
                : `${hoveredAttack.keyLabel} / ${hoveredAttack.altKeyLabel}`}
            </span>
          </div>
          <p className="mt-1 text-xs leading-relaxed text-slate-300">{hoveredAttack.description}</p>
          <div className="mt-2 flex items-center gap-3 text-[11px] text-slate-400 font-mono-tabular">
            <span>Шкода: {hoveredStats.damage}</span>
            <span aria-hidden="true">·</span>
            <span>Перезарядка: {hoveredStats.cooldown}с</span>
            <span aria-hidden="true">·</span>
            <span>Сила: {hoveredStats.staminaCost}</span>
          </div>
        </div>
      )}

      <div
        className={`flex items-center rounded-xl border border-white/10 bg-[#11161F]/95 shadow-2xl ${
          compact ? 'gap-1 p-1.5' : 'gap-1.5 p-2'
        }`}
      >
        {playerBadge && (
          <div
            className={`px-2 font-mono-tabular text-xs font-bold ${
              playerBadge === 'Г2' ? 'text-sky-300' : 'text-amber-300'
            }`}
          >
            {playerBadge}
          </div>
        )}

        {KNIGHT_ATTACKS.map((atk) => {
          const lv = attackLevels[atk.index] ?? 1;
          const stats = getAttackStats(atk.index, lv);
          const cd = cooldowns[atk.index] ?? 0;
          const onCooldown = cd > 0.01;
          const enoughStamina = stamina >= stats.staminaCost;
          const cdPct = onCooldown ? Math.min(100, (cd / stats.cooldown) * 100) : 0;
          const isRecent = lastUsedAttack === atk.index;
          const keyText = customKeyCodes
            ? formatKeyCode(customKeyCodes[atk.index])
            : atk.keyLabel;

          return (
            <button
              key={atk.id}
              type="button"
              onClick={() => onTriggerAttack(atk.index)}
              onMouseEnter={() => setHoveredIdx(atk.index)}
              onMouseLeave={() => setHoveredIdx((prev) => (prev === atk.index ? null : prev))}
              className={`group relative flex flex-col items-center justify-between overflow-hidden rounded-lg border transition-transform duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 active:scale-95 ${
                compact ? 'h-14 w-[48px] px-1 py-1' : 'h-16 w-[68px] px-1.5 py-1.5'
              } ${
                !enoughStamina
                  ? 'border-white/5 bg-[#19202B]/70 opacity-55'
                  : isRecent
                    ? 'border-amber-400/70 bg-[#1E2635]'
                    : 'border-white/10 bg-[#181F2B] hover:border-amber-400/50 hover:bg-[#1F2837]'
              }`}
            >
              {onCooldown && (
                <div
                  className="pointer-events-none absolute inset-x-0 bottom-0 bg-slate-950/75"
                  style={{ height: `${cdPct}%` }}
                />
              )}

              <div className="relative z-10 flex w-full items-center justify-between text-[9px] leading-none font-mono-tabular">
                <span
                  className={`truncate font-semibold ${
                    playerBadge === 'Г2' ? 'text-sky-300' : 'text-amber-300'
                  }`}
                >
                  {keyText}
                </span>
                {!compact && (
                  <span className={enoughStamina ? 'text-sky-300' : 'text-rose-400'}>
                    {stats.staminaCost > 0 ? stats.staminaCost : lv > 1 ? `Р${lv}` : '—'}
                  </span>
                )}
              </div>

              <div className="relative z-10 flex items-center justify-center">
                {onCooldown ? (
                  <span className="font-mono-tabular text-[11px] font-semibold text-slate-100">
                    {cd.toFixed(1)}
                  </span>
                ) : (
                  <AttackIcon
                    iconKey={atk.iconKey}
                    className={compact ? 'h-4 w-4' : 'h-5 w-5'}
                    color={atk.accentColor}
                  />
                )}
              </div>

              <span className="relative z-10 w-full truncate text-center text-[9px] font-medium leading-none text-slate-300">
                {atk.shortName}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
});
