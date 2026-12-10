import { memo, useRef, useState } from 'react';
import { KNIGHT_ATTACKS, getAttackStats } from '../game/attacks';
import { AttackIndex } from '../game/types';
import { AttackIcon } from './AttackIcon';

interface MobileControlsProps {
  cooldowns: number[];
  stamina: number;
  attackLevels: number[];
  lastUsedAttack: AttackIndex | null;
  onMoveChange: (mx: number, my: number) => void;
  onAimChange: (angle: number | null) => void;
  onSwordHoldChange: (holding: boolean) => void;
  onTriggerAttack: (index: AttackIndex) => void;
  isLandscape?: boolean;
}

const TACTICAL_INDICES: AttackIndex[] = [2, 3, 4, 5, 6, 7, 8, 9];

export const MobileControls = memo(function MobileControls({
  cooldowns,
  stamina,
  attackLevels,
  lastUsedAttack,
  onMoveChange,
  onAimChange,
  onSwordHoldChange,
  onTriggerAttack,
  isLandscape = false,
}: MobileControlsProps) {
  const joyRef = useRef<HTMLDivElement | null>(null);
  const joyKnobRef = useRef<HTMLDivElement | null>(null);
  const joyPointerIdRef = useRef<number | null>(null);
  const [joyActive, setJoyActive] = useState(false);

  const swordPointerIdRef = useRef<number | null>(null);
  const swordKnobRef = useRef<HTMLDivElement | null>(null);
  const swordOriginRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const [swordHolding, setSwordHolding] = useState(false);

  const joySize = isLandscape ? 124 : 114;
  const maxJoyDist = isLandscape ? 42 : 38;

  const setKnobTransform = (x: number, y: number) => {
    if (joyKnobRef.current) {
      joyKnobRef.current.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    }
  };

  const setSwordKnobTransform = (x: number, y: number) => {
    if (swordKnobRef.current) {
      swordKnobRef.current.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    }
  };

  const updateJoystickFromEvent = (clientX: number, clientY: number) => {
    const el = joyRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = clientX - cx;
    const dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, maxJoyDist);
    const angle = Math.atan2(dy, dx);
    const kx = dist > 0.5 ? Math.cos(angle) * clamped : 0;
    const ky = dist > 0.5 ? Math.sin(angle) * clamped : 0;
    setKnobTransform(kx, ky);

    if (dist < 6) {
      onMoveChange(0, 0);
    } else {
      const strength = Math.min(1, clamped / maxJoyDist);
      onMoveChange(Math.cos(angle) * strength, Math.sin(angle) * strength);
    }
  };

  const resetJoystick = () => {
    joyPointerIdRef.current = null;
    setJoyActive(false);
    setKnobTransform(0, 0);
    onMoveChange(0, 0);
  };

  const resetSword = () => {
    swordPointerIdRef.current = null;
    setSwordHolding(false);
    setSwordKnobTransform(0, 0);
    onSwordHoldChange(false);
    onAimChange(null);
  };

  const renderSkillButton = (idx: AttackIndex, large = false) => {
    const atk = KNIGHT_ATTACKS[idx];
    const lv = attackLevels[idx] ?? 1;
    const stats = getAttackStats(idx, lv);
    const cd = cooldowns[idx] ?? 0;
    const onCooldown = cd > 0.01;
    const enoughStamina = stamina >= stats.staminaCost;
    const cdPct = onCooldown ? Math.min(100, (cd / stats.cooldown) * 100) : 0;
    const isRecent = lastUsedAttack === idx;

    return (
      <button
        key={atk.id}
        type="button"
        onPointerDown={(e) => {
          e.preventDefault();
          e.stopPropagation();
          onTriggerAttack(atk.index);
        }}
        className={`relative flex touch-none select-none flex-col items-center justify-center overflow-hidden rounded-xl border transition-transform duration-100 active:scale-95 ${
          large ? 'h-[50px] w-[54px]' : 'h-[45px] w-[45px]'
        } ${
          !enoughStamina
            ? 'border-white/10 bg-[#141A24]/85 opacity-55'
            : isRecent
              ? 'border-amber-400/80 bg-[#1F293A]/95'
              : 'border-white/15 bg-[#121822]/90'
        }`}
      >
        {onCooldown && (
          <div
            className="pointer-events-none absolute inset-x-0 bottom-0 bg-slate-950/80"
            style={{ height: `${cdPct}%` }}
          />
        )}
        <div className="relative z-10 flex items-center justify-center">
          {onCooldown ? (
            <span className="font-mono-tabular text-[11px] font-bold text-slate-100">
              {cd.toFixed(1)}
            </span>
          ) : (
            <AttackIcon iconKey={atk.iconKey} className="h-4 w-4" color={atk.accentColor} />
          )}
        </div>
        <span className="relative z-10 mt-0.5 max-w-[42px] truncate text-[9px] font-medium leading-none text-slate-200">
          {atk.shortName}
        </span>
      </button>
    );
  };

  const swordAtk = KNIGHT_ATTACKS[0];
  const swordCd = cooldowns[0] ?? 0;
  const shieldIdx: AttackIndex = 1;

  return (
    <>
      {/* Left Thumb: Virtual Movement Joystick */}
      <div
        ref={joyRef}
        style={{ width: joySize, height: joySize }}
        onPointerDown={(e) => {
          e.preventDefault();
          e.stopPropagation();
          joyPointerIdRef.current = e.pointerId;
          e.currentTarget.setPointerCapture(e.pointerId);
          setJoyActive(true);
          updateJoystickFromEvent(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (joyPointerIdRef.current !== e.pointerId) return;
          e.preventDefault();
          updateJoystickFromEvent(e.clientX, e.clientY);
        }}
        onPointerUp={(e) => {
          if (joyPointerIdRef.current !== e.pointerId) return;
          resetJoystick();
        }}
        onPointerCancel={(e) => {
          if (joyPointerIdRef.current !== e.pointerId) return;
          resetJoystick();
        }}
        className={`pointer-events-auto fixed bottom-3 left-3 z-20 flex touch-none select-none items-center justify-center rounded-full border transition-colors ${
          joyActive
            ? 'border-amber-400/60 bg-[#141A24]/85'
            : 'border-white/20 bg-[#11161F]/70'
        }`}
      >
        <div className="pointer-events-none h-14 w-14 rounded-full border border-white/10" />
        <div
          ref={joyKnobRef}
          className={`pointer-events-none absolute flex h-12 w-12 items-center justify-center rounded-full border shadow-lg will-change-transform ${
            joyActive
              ? 'border-amber-300 bg-amber-500/85 text-slate-950'
              : 'border-amber-400/50 bg-[#1F293A]/95 text-amber-300'
          }`}
        >
          <div className="h-2.5 w-2.5 rounded-full bg-current opacity-85" />
        </div>
      </div>

      {/* Right Thumb: 10-Attack Ergonomic Pad (adapts between Portrait & Landscape) */}
      <div
        className={`pointer-events-auto fixed bottom-3 right-3 z-20 flex touch-none select-none items-end gap-2 ${
          isLandscape ? 'flex-row' : 'flex-col'
        }`}
      >
        <div className="grid grid-cols-4 gap-1.5">
          {TACTICAL_INDICES.map((idx) => renderSkillButton(idx))}
        </div>

        <div className={`flex items-center gap-2 ${isLandscape ? 'flex-col' : 'flex-row'}`}>
          {renderSkillButton(shieldIdx, !isLandscape)}

          {/* Primary Sword Slash Button (tap/hold or drag to aim) */}
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              swordPointerIdRef.current = e.pointerId;
              e.currentTarget.setPointerCapture(e.pointerId);
              swordOriginRef.current = { x: e.clientX, y: e.clientY };
              setSwordHolding(true);
              onSwordHoldChange(true);
              onTriggerAttack(0);
            }}
            onPointerMove={(e) => {
              if (swordPointerIdRef.current !== e.pointerId) return;
              const dx = e.clientX - swordOriginRef.current.x;
              const dy = e.clientY - swordOriginRef.current.y;
              const dist = Math.hypot(dx, dy);
              const clamped = Math.min(dist, 22);
              const ang = Math.atan2(dy, dx);
              const kx = dist > 1 ? Math.cos(ang) * clamped : 0;
              const ky = dist > 1 ? Math.sin(ang) * clamped : 0;
              setSwordKnobTransform(kx * 0.35, ky * 0.35);
              if (dist > 14) {
                onAimChange(ang);
              } else {
                onAimChange(null);
              }
            }}
            onPointerUp={(e) => {
              if (swordPointerIdRef.current !== e.pointerId) return;
              resetSword();
            }}
            onPointerCancel={(e) => {
              if (swordPointerIdRef.current !== e.pointerId) return;
              resetSword();
            }}
            className={`relative flex touch-none select-none items-center justify-center gap-1.5 overflow-hidden rounded-2xl border shadow-xl transition-colors ${
              isLandscape ? 'h-[50px] w-[78px]' : 'h-[54px] w-[78px]'
            } ${
              swordHolding
                ? 'border-amber-300 bg-amber-500 text-slate-950'
                : 'border-amber-400/70 bg-[#1B2433]/95 text-amber-300'
            }`}
          >
            <div
              ref={swordKnobRef}
              className="pointer-events-none flex items-center gap-1.5 will-change-transform"
            >
              {swordCd > 0.05 ? (
                <span className="font-mono-tabular text-xs font-bold">
                  {swordCd.toFixed(1)}
                </span>
              ) : (
                <AttackIcon
                  iconKey={swordAtk.iconKey}
                  className="h-5 w-5"
                  color={swordHolding ? '#0F131A' : swordAtk.accentColor}
                />
              )}
              <span className="text-xs font-bold">Меч</span>
            </div>
          </button>
        </div>
      </div>
    </>
  );
});
