import { RotateCcw, ShieldCheck, Zap, Footprints } from 'lucide-react';
import {
  KNIGHT_ATTACKS,
  MAX_UPGRADE_LEVEL,
  PASSIVE_UPGRADES,
  getAttackStats,
  getAttackUpgradeCost,
  getPassiveUpgradeCost,
} from '../game/attacks';
import { AttackIndex, UpgradeProfile } from '../game/types';
import { AttackIcon } from './AttackIcon';

interface UpgradeForgeProps {
  gold: number;
  upgrades: UpgradeProfile;
  onUpgradeAttack: (index: AttackIndex) => void;
  onUpgradePassive: (id: 'vitality' | 'endurance' | 'agility') => void;
  onResetUpgrades: () => void;
  onClose?: () => void;
  closeLabel?: string;
}

export function UpgradeForge({
  gold,
  upgrades,
  onUpgradeAttack,
  onUpgradePassive,
  onResetUpgrades,
  onClose,
  closeLabel = 'Назад до арен',
}: UpgradeForgeProps) {
  const hasAnyUpgrade =
    upgrades.attackLevels.some((lv) => lv > 1) ||
    upgrades.passives.vitality > 1 ||
    upgrades.passives.endurance > 1 ||
    upgrades.passives.agility > 1;

  return (
    <div className="rounded-xl border border-white/10 bg-[#141A24]/95 p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-slate-100 sm:text-3xl">
            Кузня прокачки лицаря
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            Витрачай золото, здобуте в боях, на посилення здібностей та броні.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="rounded-lg border border-amber-400/30 bg-[#1B2230] px-4 py-2 text-sm font-semibold text-amber-300 font-mono-tabular">
            Золото: {gold}
          </div>

          {hasAnyUpgrade && (
            <button
              type="button"
              onClick={onResetUpgrades}
              className="flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#1B2331] px-3.5 py-2 text-xs font-medium text-slate-300 transition-colors hover:bg-[#232D3F] hover:text-white whitespace-nowrap shrink-0"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Скинути</span>
            </button>
          )}

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg bg-amber-500 px-4 py-2 text-sm font-semibold text-slate-950 transition-colors hover:bg-amber-400 whitespace-nowrap shrink-0"
            >
              {closeLabel}
            </button>
          )}
        </div>
      </div>

      {/* Knight Passive Masteries */}
      <div className="mt-5">
        <h3 className="text-sm font-semibold text-slate-200">Характеристики лицаря</h3>
        <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-3">
          {PASSIVE_UPGRADES.map((item) => {
            const level = upgrades.passives[item.id];
            const isMax = level >= item.maxLevel;
            const cost = getPassiveUpgradeCost(item.baseCost, level);
            const canAfford = gold >= cost;

            return (
              <div
                key={item.id}
                className="flex flex-col justify-between rounded-lg border border-white/10 bg-[#18202D] p-4"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      {item.id === 'vitality' && <ShieldCheck className="h-4 w-4 text-rose-400" />}
                      {item.id === 'endurance' && <Zap className="h-4 w-4 text-sky-400" />}
                      {item.id === 'agility' && <Footprints className="h-4 w-4 text-emerald-400" />}
                      <span className="text-sm font-semibold text-slate-100">{item.name}</span>
                    </div>
                    <span className="font-mono-tabular text-xs font-semibold text-amber-300">
                      Рів. {level}/{item.maxLevel}
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-400">{item.description}</p>
                </div>

                <div className="mt-3 flex items-center justify-between border-t border-white/5 pt-2.5">
                  <div className="flex gap-1">
                    {Array.from({ length: item.maxLevel }).map((_, i) => (
                      <span
                        key={i}
                        className={`h-1.5 w-4 rounded-sm ${
                          i < level ? 'bg-amber-400' : 'bg-slate-700'
                        }`}
                      />
                    ))}
                  </div>

                  <button
                    type="button"
                    disabled={isMax || !canAfford}
                    onClick={() => onUpgradePassive(item.id)}
                    className={`rounded-md px-3 py-1.5 text-xs font-semibold font-mono-tabular transition-colors whitespace-nowrap shrink-0 ${
                      isMax
                        ? 'bg-emerald-950/60 text-emerald-300 cursor-default'
                        : canAfford
                          ? 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                          : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    {isMax ? 'Максимум' : `Покращити · ${cost}`}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 10 Attacks Upgrades */}
      <div className="mt-6">
        <h3 className="text-sm font-semibold text-slate-200">Прокачка 10 бойових атак</h3>
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {KNIGHT_ATTACKS.map((atk) => {
            const lv = upgrades.attackLevels[atk.index] ?? 1;
            const isMax = lv >= MAX_UPGRADE_LEVEL;
            const current = getAttackStats(atk.index, lv);
            const next = isMax ? current : getAttackStats(atk.index, lv + 1);
            const cost = getAttackUpgradeCost(atk.index, lv);
            const canAfford = gold >= cost;

            return (
              <div
                key={atk.id}
                className="flex flex-col justify-between rounded-lg border border-white/10 bg-[#18202D] p-3.5"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex h-8 w-8 items-center justify-center rounded-md bg-[#11161F]">
                      <AttackIcon iconKey={atk.iconKey} className="h-4 w-4" color={atk.accentColor} />
                    </div>
                    <span className="font-mono-tabular text-xs font-semibold text-amber-300">
                      Рів. {lv}/{MAX_UPGRADE_LEVEL}
                    </span>
                  </div>

                  <div className="mt-2 flex items-center justify-between gap-1">
                    <h4 className="text-sm font-semibold text-slate-100 truncate">{atk.name}</h4>
                    <span className="font-mono-tabular text-[11px] text-slate-400">{atk.keyLabel}</span>
                  </div>

                  <p className="mt-1 text-[11px] leading-relaxed text-slate-400">{atk.upgradeNote}</p>

                  <div className="mt-2.5 space-y-1 text-[11px] font-mono-tabular text-slate-300">
                    <div className="flex justify-between">
                      <span className="text-slate-400">Шкода:</span>
                      <span>
                        {current.damage}
                        {!isMax && <span className="text-emerald-400"> → {next.damage}</span>}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Затримка:</span>
                      <span>
                        {current.cooldown}с
                        {!isMax && <span className="text-emerald-400"> → {next.cooldown}с</span>}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="mt-3 border-t border-white/5 pt-2.5">
                  <button
                    type="button"
                    disabled={isMax || !canAfford}
                    onClick={() => onUpgradeAttack(atk.index)}
                    className={`w-full rounded-md px-3 py-1.5 text-xs font-semibold font-mono-tabular transition-colors whitespace-nowrap ${
                      isMax
                        ? 'bg-emerald-950/60 text-emerald-300 cursor-default'
                        : canAfford
                          ? 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                          : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    {isMax ? 'Макс. рівень' : `Прокачати · ${cost} зол.`}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
