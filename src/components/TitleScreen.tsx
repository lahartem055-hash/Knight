import { useEffect, useState } from 'react';
import { Flame, Globe, Hammer, Map, Swords, Trophy, User, Users, Volume2, VolumeX } from 'lucide-react';
import { ARENAS } from '../game/arenas';
import { KNIGHT_ATTACKS, getAttackStats } from '../game/attacks';
import { formatKeyCode } from '../game/controls';
import type { LeaderboardEntry } from '../game/firebase';
import type { OnlineMode, OnlinePlayerPresence, RoomInfo } from '../game/onlineProtocol';
import { AttackIndex, GameMode, SavedProgress, TwoPlayerControls } from '../game/types';
import { AttackIcon } from './AttackIcon';
import { ControlsCustomizer } from './ControlsCustomizer';
import { LeaderboardPanel } from './LeaderboardPanel';
import { OnlineLobbyModal } from './OnlineLobbyModal';
import { UpgradeForge } from './UpgradeForge';

interface TitleScreenProps {
  selectedMode: GameMode;
  onSelectMode: (mode: GameMode) => void;
  selectedArena: number;
  onSelectArena: (idx: number) => void;
  onStartGame: () => void;
  saved: SavedProgress;
  onToggleMute: () => void;
  onUpgradeAttack: (index: AttackIndex) => void;
  onUpgradePassive: (id: 'vitality' | 'endurance' | 'agility') => void;
  onResetUpgrades: () => void;
  onUpdateControls: (next: TwoPlayerControls) => void;
  // Online multiplayer props
  onlineRoom: RoomInfo | null;
  onlinePlayerNum: 1 | 2 | null;
  onlineConnected: boolean;
  onlineError: string | null;
  initialJoinCode: string;
  playerName: string;
  onChangePlayerName: (name: string) => void;
  onCreateOnlineRoom: (mode: OnlineMode, arenaIndex: number) => void;
  onJoinOnlineRoom: (code: string) => void;
  onUpdateOnlineConfig: (mode: OnlineMode, arenaIndex: number) => void;
  onStartOnlineMatch: () => void;
  onLeaveOnlineRoom: () => void;
  // Leaderboard & live invite props
  leaderboard: LeaderboardEntry[];
  leaderboardLoading: boolean;
  leaderboardError: string | null;
  onlinePlayers: OnlinePlayerPresence[];
  authUid: string | null;
  authEmail: string | null;
  localPlayerId: string;
  onSignInGoogle: () => void;
  onSignOut: () => void;
  onRefreshLeaderboard: () => void;
  onInvitePlayer: (targetPlayerId: string, mode: OnlineMode) => void;
  isMobileMode?: boolean;
  isLandscapePhone?: boolean;
}

type MenuTab = 'arenas' | 'leaderboard' | 'online' | 'controls' | 'upgrades' | 'arsenal';

export function TitleScreen({
  selectedMode,
  onSelectMode,
  selectedArena,
  onSelectArena,
  onStartGame,
  saved,
  onToggleMute,
  onUpgradeAttack,
  onUpgradePassive,
  onResetUpgrades,
  onUpdateControls,
  onlineRoom,
  onlinePlayerNum,
  onlineConnected,
  onlineError,
  initialJoinCode,
  playerName,
  onChangePlayerName,
  onCreateOnlineRoom,
  onJoinOnlineRoom,
  onUpdateOnlineConfig,
  onStartOnlineMatch,
  onLeaveOnlineRoom,
  leaderboard,
  leaderboardLoading,
  leaderboardError,
  onlinePlayers,
  authUid,
  authEmail,
  localPlayerId,
  onSignInGoogle,
  onSignOut,
  onRefreshLeaderboard,
  onInvitePlayer,
  isMobileMode = false,
  isLandscapePhone = false,
}: TitleScreenProps) {
  const [tab, setTab] = useState<MenuTab>(() => (initialJoinCode ? 'online' : 'arenas'));
  const [bannerError, setBannerError] = useState(false);

  useEffect(() => {
    if (onlineRoom) {
      setTab('online');
    }
  }, [onlineRoom]);

  return (
    <div className="relative flex h-full w-full flex-col overflow-y-auto bg-[#0F131A] text-slate-100">
      <div className="pointer-events-none fixed inset-0 z-0">
        {!bannerError ? (
          <img
            src="/src/assets/images/arena_title_banner_1796847810755.jpg"
            alt="Лицарська арена турніру"
            referrerPolicy="no-referrer"
            onError={() => setBannerError(true)}
            className="h-full w-full object-cover object-center opacity-50"
          />
        ) : (
          <div className="h-full w-full bg-gradient-to-br from-[#18202C] via-[#11161F] to-[#0B0E14]" />
        )}
        <div className="absolute inset-0 bg-gradient-to-r from-[#0F131A] via-[#0F131A]/88 to-[#0F131A]/68" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0F131A] via-transparent to-[#0F131A]/75" />
      </div>

      {/* Top Navigation Bar */}
      <header className="relative z-10 mx-auto flex w-full max-w-[1320px] items-center justify-between gap-4 border-b border-white/10 px-4 py-3.5 md:gap-8 md:px-8 md:py-5">
        <span className="font-display text-xl font-bold tracking-wide text-slate-100 whitespace-nowrap shrink-0 md:text-2xl">
          Залізна Арена
        </span>

        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-300">
          <button
            type="button"
            onClick={() => setTab('arenas')}
            className={`whitespace-nowrap shrink-0 transition-colors hover:text-white ${
              tab === 'arenas' ? 'text-amber-400 underline underline-offset-4' : ''
            }`}
          >
            Режими та арени
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('leaderboard');
              onRefreshLeaderboard();
            }}
            className={`flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors hover:text-white ${
              tab === 'leaderboard' ? 'text-amber-400 underline underline-offset-4' : 'text-amber-300'
            }`}
          >
            <Trophy className="h-3.5 w-3.5" />
            <span>Лідерборд{onlinePlayers.length > 0 ? ` · ${onlinePlayers.length} онлайн` : ''}</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('online')}
            className={`flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors hover:text-white ${
              tab === 'online' ? 'text-sky-400 underline underline-offset-4' : 'text-sky-300'
            }`}
          >
            <Globe className="h-3.5 w-3.5" />
            <span>Онлайн {onlineRoom ? `(${onlineRoom.code})` : ''}</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('controls')}
            className={`whitespace-nowrap shrink-0 transition-colors hover:text-white ${
              tab === 'controls' ? 'text-amber-400 underline underline-offset-4' : ''
            }`}
          >
            Керування 2П
          </button>
          <button
            type="button"
            onClick={() => setTab('upgrades')}
            className={`whitespace-nowrap shrink-0 transition-colors hover:text-white ${
              tab === 'upgrades' ? 'text-amber-400 underline underline-offset-4' : ''
            }`}
          >
            Прокачка ({saved.gold} зол.)
          </button>
          <button
            type="button"
            onClick={() => setTab('arsenal')}
            className={`whitespace-nowrap shrink-0 transition-colors hover:text-white ${
              tab === 'arsenal' ? 'text-amber-400 underline underline-offset-4' : ''
            }`}
          >
            10 атак
          </button>
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={saved.muted ? 'Увімкнути звук' : 'Вимкнути звук'}
            className="flex items-center gap-2 whitespace-nowrap shrink-0 text-slate-300 transition-colors hover:text-white"
          >
            {saved.muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            <span>{saved.muted ? 'Звук вимк.' : 'Звук увімк.'}</span>
          </button>
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={saved.muted ? 'Увімкнути звук' : 'Вимкнути звук'}
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-white/15 bg-[#18202C] text-slate-200 transition-colors hover:bg-[#232D3F] md:hidden"
          >
            {saved.muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={onStartGame}
            className="rounded-lg bg-amber-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-amber-400 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 md:px-5"
          >
            Почати бій
          </button>
        </div>
      </header>

      <main className="relative z-10 mx-auto flex w-full max-w-[1320px] flex-1 flex-col justify-start px-4 pt-5 pb-24 md:justify-center md:px-8 md:py-8">
        {tab === 'arenas' && (
          <div className="grid grid-cols-1 items-start gap-7 lg:grid-cols-12 lg:gap-10">
            {/* Left Mode & Hero Column */}
            <div className="lg:col-span-5">
              <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-400 font-mono-tabular">
                <span>Рекорд: {saved.bestScore}</span>
                <span aria-hidden="true">·</span>
                <span>Вбито лицарів: {saved.totalKills}</span>
                <span aria-hidden="true">·</span>
                <span className="text-amber-300">Золото: {saved.gold}</span>
              </div>

              <h1 className="font-display mt-3 text-balance text-3xl font-bold leading-tight text-slate-50 sm:text-4xl lg:text-5xl">
                {isMobileMode
                  ? 'Бийся на арені з телефону або онлайн'
                  : 'Бийся сам або з другом на одному ПК'}
              </h1>

              {/* 3 Mode Selector */}
              <div className="mt-5 grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => onSelectMode('solo')}
                  className={`flex flex-col items-start rounded-lg border p-3 text-left transition-colors ${
                    selectedMode === 'solo'
                      ? 'border-amber-400 bg-[#1D2534]'
                      : 'border-white/10 bg-[#151B25]/85 hover:border-white/25'
                  }`}
                >
                  <User className="h-4 w-4 text-amber-400" />
                  <span className="mt-2 text-xs font-semibold text-slate-100">Соло</span>
                  <span className="mt-0.5 text-[11px] text-slate-400">1 гравець vs орди</span>
                </button>

                <button
                  type="button"
                  onClick={() => onSelectMode('duel')}
                  className={`flex flex-col items-start rounded-lg border p-3 text-left transition-colors ${
                    selectedMode === 'duel'
                      ? 'border-amber-400 bg-[#1D2534]'
                      : 'border-white/10 bg-[#151B25]/85 hover:border-white/25'
                  }`}
                >
                  <Swords className="h-4 w-4 text-rose-400" />
                  <span className="mt-2 text-xs font-semibold text-slate-100">Дуель 1 на 1</span>
                  <span className="mt-0.5 text-[11px] text-slate-400">Г1 проти Г2</span>
                </button>

                <button
                  type="button"
                  onClick={() => onSelectMode('coop')}
                  className={`flex flex-col items-start rounded-lg border p-3 text-left transition-colors ${
                    selectedMode === 'coop'
                      ? 'border-amber-400 bg-[#1D2534]'
                      : 'border-white/10 bg-[#151B25]/85 hover:border-white/25'
                  }`}
                >
                  <Users className="h-4 w-4 text-sky-400" />
                  <span className="mt-2 text-xs font-semibold text-slate-100">Кооператив</span>
                  <span className="mt-0.5 text-[11px] text-slate-400">Разом проти орд</span>
                </button>
              </div>

              <div className="mt-6 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={onStartGame}
                  className="rounded-lg bg-amber-500 px-7 py-3.5 text-base font-semibold text-slate-950 shadow-lg transition-colors hover:bg-amber-400 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
                >
                  {selectedMode === 'duel'
                    ? 'Почати дуель (до 2 перемог)'
                    : selectedMode === 'coop'
                      ? 'Почати бій удвох'
                      : 'Почати бій'}
                </button>

                <button
                  type="button"
                  onClick={() => setTab('online')}
                  className="flex items-center gap-2 rounded-lg border border-sky-400/45 bg-[#18202C]/90 px-5 py-3.5 text-sm font-semibold text-sky-300 transition-colors hover:border-sky-400 hover:bg-[#1E2837] whitespace-nowrap shrink-0"
                >
                  <Globe className="h-4 w-4" />
                  <span>Онлайн з другом</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setTab('leaderboard');
                    onRefreshLeaderboard();
                  }}
                  className="flex items-center gap-2 rounded-lg border border-amber-400/35 bg-[#18202C]/90 px-4 py-3.5 text-sm font-semibold text-amber-300 transition-colors hover:border-amber-400 hover:bg-[#1E2837] whitespace-nowrap shrink-0"
                >
                  <Trophy className="h-4 w-4" />
                  <span>Гравці та рейтинг</span>
                </button>

                {selectedMode !== 'solo' ? (
                  <button
                    type="button"
                    onClick={() => setTab('controls')}
                    className="rounded-lg border border-white/15 bg-[#18202C]/90 px-4 py-3.5 text-sm font-semibold text-slate-200 transition-colors hover:border-white/30 hover:bg-[#1E2837] whitespace-nowrap shrink-0"
                  >
                    Клавіші 2П
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setTab('upgrades')}
                    className="rounded-lg border border-amber-400/35 bg-[#18202C]/90 px-4 py-3.5 text-sm font-semibold text-amber-300 transition-colors hover:border-amber-400 hover:bg-[#1E2837] whitespace-nowrap shrink-0"
                  >
                    Кузня ({saved.gold})
                  </button>
                )}
              </div>

              <div className="mt-7 border-t border-white/10 pt-5">
                <h2 className="text-sm font-semibold text-slate-200">
                  {selectedMode === 'solo'
                    ? isMobileMode
                      ? 'Телефонне керування (Соло та Онлайн)'
                      : 'Керування (Соло)'
                    : 'Поточне керування для гри вдвох'}
                </h2>

                {selectedMode === 'solo' ? (
                  isMobileMode ? (
                    <div className="mt-3 grid grid-cols-1 gap-y-2 text-xs text-slate-300">
                      <div className="flex items-center justify-between gap-3 border-b border-white/5 pb-1.5">
                        <span>Рух та орієнтація</span>
                        <span className="text-right font-semibold text-amber-300">
                          Лівий джойстик · портрет і альбомний екран
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-3 border-b border-white/5 pb-1.5">
                        <span>10 атак і приціл</span>
                        <span className="text-right font-semibold text-amber-300">
                          Кнопки праворуч · авто-наведення або свайп по «Меч»
                        </span>
                      </div>
                    </div>
                  ) : (
                    <div className="mt-3 grid grid-cols-1 gap-y-2 text-xs text-slate-300">
                      <div className="flex items-center justify-between border-b border-white/5 pb-1.5">
                        <span>Рух / Приціл</span>
                        <span className="font-mono-tabular font-semibold text-amber-300">
                          WASD (Стрілки) · Миша
                        </span>
                      </div>
                      <div className="flex items-center justify-between border-b border-white/5 pb-1.5">
                        <span>10 атак лицаря</span>
                        <span className="font-mono-tabular font-semibold text-amber-300">
                          ЛКМ, ПКМ, Space, Q E R F Z X C / 1–0
                        </span>
                      </div>
                    </div>
                  )
                ) : (
                  <div className="mt-3 grid grid-cols-1 gap-y-2 text-xs text-slate-300">
                    <div className="flex items-center justify-between border-b border-white/5 pb-1.5">
                      <span>Гравець 1 (Золотий)</span>
                      <span className="font-mono-tabular font-semibold text-amber-300">
                        {formatKeyCode(saved.controls.p1.up)}
                        {formatKeyCode(saved.controls.p1.left)}
                        {formatKeyCode(saved.controls.p1.down)}
                        {formatKeyCode(saved.controls.p1.right)} · Меч:{' '}
                        {formatKeyCode(saved.controls.p1.attacks[0])} · Спис:{' '}
                        {formatKeyCode(saved.controls.p1.attacks[2])}
                      </span>
                    </div>
                    <div className="flex items-center justify-between border-b border-white/5 pb-1.5">
                      <span>Гравець 2 (Лазурний)</span>
                      <span className="font-mono-tabular font-semibold text-sky-300">
                        {formatKeyCode(saved.controls.p2.up)}
                        {formatKeyCode(saved.controls.p2.left)}
                        {formatKeyCode(saved.controls.p2.down)}
                        {formatKeyCode(saved.controls.p2.right)} · Меч:{' '}
                        {formatKeyCode(saved.controls.p2.attacks[0])} · Спис:{' '}
                        {formatKeyCode(saved.controls.p2.attacks[2])}
                      </span>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Right 8-Arena Selector Grid */}
            <div className="lg:col-span-7">
              <div className="rounded-xl border border-white/10 bg-[#141A24]/95 p-5">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-2xl font-bold text-slate-100">
                    Вибір арени ({ARENAS.length})
                  </h2>
                  <span className="text-xs text-slate-400 font-mono-tabular">
                    {selectedMode === 'duel' ? 'Арена дуелі' : '3 хвилі на кожній'}
                  </span>
                </div>

                <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {ARENAS.map((arena) => {
                    const isSelected = selectedArena === arena.index;
                    return (
                      <button
                        key={arena.id}
                        type="button"
                        onClick={() => onSelectArena(arena.index)}
                        className={`flex flex-col items-start rounded-lg border p-3.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                          isSelected
                            ? 'border-amber-400 bg-[#1D2534]'
                            : 'border-white/10 bg-[#171E2A]/85 hover:border-white/25 hover:bg-[#1A2230]'
                        }`}
                      >
                        <div className="flex w-full items-center justify-between gap-2">
                          <span className="text-sm font-semibold text-slate-100">
                            0{arena.index + 1}. {arena.name}
                          </span>
                          <span className="font-mono-tabular text-[11px] text-amber-400">
                            {arena.difficultyLabel}
                          </span>
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-slate-400">
                          {arena.subtitle}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        )}

        {tab === 'leaderboard' && (
          <LeaderboardPanel
            leaderboard={leaderboard}
            onlinePlayers={onlinePlayers}
            loading={leaderboardLoading}
            error={leaderboardError}
            authUid={authUid}
            authEmail={authEmail}
            localPlayerId={localPlayerId}
            playerName={playerName}
            onChangePlayerName={onChangePlayerName}
            onSignInGoogle={onSignInGoogle}
            onSignOut={onSignOut}
            onRefresh={onRefreshLeaderboard}
            onInvitePlayer={onInvitePlayer}
            onClose={() => setTab('arenas')}
          />
        )}

        {tab === 'online' && (
          <OnlineLobbyModal
            room={onlineRoom}
            playerNum={onlinePlayerNum}
            connected={onlineConnected}
            error={onlineError}
            initialJoinCode={initialJoinCode}
            defaultArenaIndex={selectedArena}
            playerName={playerName}
            onlinePlayers={onlinePlayers}
            localPlayerId={localPlayerId}
            onInvitePlayer={onInvitePlayer}
            onChangePlayerName={onChangePlayerName}
            onCreateRoom={onCreateOnlineRoom}
            onJoinRoom={onJoinOnlineRoom}
            onUpdateConfig={onUpdateOnlineConfig}
            onStartMatch={onStartOnlineMatch}
            onLeaveRoom={onLeaveOnlineRoom}
            onClose={() => setTab('arenas')}
          />
        )}

        {tab === 'controls' && (
          <ControlsCustomizer
            controls={saved.controls}
            onChange={onUpdateControls}
            onClose={() => setTab('arenas')}
            closeLabel="До вибору арен"
          />
        )}

        {tab === 'upgrades' && (
          <UpgradeForge
            gold={saved.gold}
            upgrades={saved.upgrades}
            onUpgradeAttack={onUpgradeAttack}
            onUpgradePassive={onUpgradePassive}
            onResetUpgrades={onResetUpgrades}
            onClose={() => setTab('arenas')}
            closeLabel="До вибору арен"
          />
        )}

        {tab === 'arsenal' && (
          <div className="rounded-xl border border-white/10 bg-[#141A24]/95 p-4 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
              <div>
                <h2 className="font-display text-3xl font-bold text-slate-100">
                  Арсенал лицаря — 10 бойових атак
                </h2>
                <p className="mt-1 text-sm text-slate-400">
                  Наведені значення враховують твій поточний рівень прокачки в кузні.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setTab('arenas')}
                className="rounded-lg border border-white/15 bg-[#1B2331] px-4 py-2 text-sm font-medium text-slate-200 transition-colors hover:bg-[#232D3F] whitespace-nowrap shrink-0"
              >
                Назад до арен
              </button>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-5">
              {KNIGHT_ATTACKS.map((atk) => {
                const lv = saved.upgrades.attackLevels[atk.index] ?? 1;
                const stats = getAttackStats(atk.index, lv);
                return (
                  <div
                    key={atk.id}
                    className="flex flex-col justify-between rounded-lg border border-white/10 bg-[#19202D] p-3.5"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex h-8 w-8 items-center justify-center rounded-md bg-[#11161F]">
                          <AttackIcon iconKey={atk.iconKey} className="h-4 w-4" color={atk.accentColor} />
                        </div>
                        <span className="font-mono-tabular text-xs font-semibold text-amber-300">
                          {atk.keyLabel} / {atk.altKeyLabel}
                        </span>
                      </div>
                      <div className="mt-2.5 flex items-center justify-between gap-1">
                        <h3 className="text-sm font-semibold text-slate-100">{atk.name}</h3>
                        <span className="font-mono-tabular text-[11px] text-amber-400">Рів. {lv}</span>
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-slate-400">{atk.description}</p>
                    </div>
                    <div className="mt-3 flex items-center gap-2 border-t border-white/5 pt-2 text-[11px] text-slate-300 font-mono-tabular">
                      <span>Шкода: {stats.damage}</span>
                      <span aria-hidden="true">·</span>
                      <span>{stats.cooldown}с</span>
                      <span aria-hidden="true">·</span>
                      <span className="text-sky-300">{stats.staminaCost} сил</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </main>

      {/* Mobile Bottom Thumb Navigation Bar */}
      <nav
        aria-label="Мобільна навігація"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-white/10 bg-[#0F131A]/95 pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        <div
          className={`mx-auto grid max-w-lg grid-cols-5 items-center ${
            isLandscapePhone ? 'h-12' : 'h-14'
          }`}
        >
          <button
            type="button"
            onClick={() => setTab('arenas')}
            className={`flex h-full flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors ${
              tab === 'arenas' ? 'text-amber-400' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Map className="h-4 w-4" />
            <span>Арени</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setTab('leaderboard');
              onRefreshLeaderboard();
            }}
            className={`flex h-full flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors ${
              tab === 'leaderboard' ? 'text-amber-400' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Trophy className="h-4 w-4" />
            <span>Рейтинг</span>
          </button>

          <button
            type="button"
            onClick={() => setTab('online')}
            className={`flex h-full flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors ${
              tab === 'online' ? 'text-sky-400' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Globe className="h-4 w-4" />
            <span>Онлайн</span>
          </button>

          <button
            type="button"
            onClick={() => setTab('upgrades')}
            className={`flex h-full flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors ${
              tab === 'upgrades' ? 'text-amber-400' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Hammer className="h-4 w-4" />
            <span>Кузня</span>
          </button>

          <button
            type="button"
            onClick={() => setTab('arsenal')}
            className={`flex h-full flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors ${
              tab === 'arsenal' ? 'text-amber-400' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Flame className="h-4 w-4" />
            <span>10 атак</span>
          </button>
        </div>
      </nav>
    </div>
  );
}
