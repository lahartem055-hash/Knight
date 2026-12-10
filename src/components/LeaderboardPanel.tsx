import { useMemo, useState } from 'react';
import { RefreshCw, Send, Swords, Trophy, Users, Wifi, WifiOff } from 'lucide-react';
import { ARENAS } from '../game/arenas';
import type { LeaderboardEntry } from '../game/firebase';
import type { OnlineMode, OnlinePlayerPresence } from '../game/onlineProtocol';

interface LeaderboardPanelProps {
  leaderboard: LeaderboardEntry[];
  onlinePlayers: OnlinePlayerPresence[];
  loading: boolean;
  error: string | null;
  authUid: string | null;
  authEmail: string | null;
  localPlayerId: string;
  playerName: string;
  onChangePlayerName: (name: string) => void;
  onSignInGoogle: () => void;
  onSignOut: () => void;
  onRefresh: () => void;
  onInvitePlayer: (targetPlayerId: string, mode: OnlineMode) => void;
  onClose: () => void;
}

interface MergedKnightRow {
  key: string;
  uid: string | null;
  onlinePlayerId: string | null;
  displayName: string;
  bestScore: number;
  totalKills: number;
  highestArena: number;
  duelWins: number;
  onlineStatus: OnlinePlayerPresence['status'] | null;
  isSelf: boolean;
}

export function LeaderboardPanel({
  leaderboard,
  onlinePlayers,
  loading,
  error,
  authUid,
  authEmail,
  localPlayerId,
  playerName,
  onChangePlayerName,
  onSignInGoogle,
  onSignOut,
  onRefresh,
  onInvitePlayer,
  onClose,
}: LeaderboardPanelProps) {
  const [filterMode, setFilterMode] = useState<'all' | 'online'>('all');
  const [inviteMode, setInviteMode] = useState<OnlineMode>('duel');

  const mergedRows = useMemo<MergedKnightRow[]>(() => {
    const byKey = new Map<string, MergedKnightRow>();

    for (const entry of leaderboard) {
      byKey.set(`uid:${entry.uid}`, {
        key: `uid:${entry.uid}`,
        uid: entry.uid,
        onlinePlayerId: null,
        displayName: entry.displayName,
        bestScore: entry.bestScore,
        totalKills: entry.totalKills,
        highestArena: entry.highestArena,
        duelWins: entry.duelWins,
        onlineStatus: null,
        isSelf: authUid !== null && entry.uid === authUid,
      });
    }

    for (const op of onlinePlayers) {
      const matchKey = op.uid ? `uid:${op.uid}` : `guest:${op.playerId}`;
      const existing = byKey.get(matchKey);
      const isSelf = op.playerId === localPlayerId || (authUid !== null && op.uid === authUid);
      if (existing) {
        existing.onlinePlayerId = op.playerId;
        existing.onlineStatus = op.status;
        existing.displayName = op.displayName || existing.displayName;
        existing.bestScore = Math.max(existing.bestScore, op.bestScore);
        existing.totalKills = Math.max(existing.totalKills, op.totalKills);
        existing.duelWins = Math.max(existing.duelWins, op.duelWins);
        existing.isSelf = existing.isSelf || isSelf;
      } else {
        byKey.set(matchKey, {
          key: matchKey,
          uid: op.uid,
          onlinePlayerId: op.playerId,
          displayName: op.displayName,
          bestScore: op.bestScore,
          totalKills: op.totalKills,
          highestArena: 0,
          duelWins: op.duelWins,
          onlineStatus: op.status,
          isSelf,
        });
      }
    }

    const list = Array.from(byKey.values());
    list.sort((a, b) => {
      const aOnline = a.onlineStatus !== null ? 1 : 0;
      const bOnline = b.onlineStatus !== null ? 1 : 0;
      if (filterMode === 'all' && aOnline !== bOnline) {
        return bOnline - aOnline;
      }
      if (b.bestScore !== a.bestScore) return b.bestScore - a.bestScore;
      if (b.duelWins !== a.duelWins) return b.duelWins - a.duelWins;
      return b.totalKills - a.totalKills;
    });

    return filterMode === 'online' ? list.filter((r) => r.onlineStatus !== null) : list;
  }, [leaderboard, onlinePlayers, authUid, localPlayerId, filterMode]);

  const onlineCount = onlinePlayers.length;

  return (
    <div className="rounded-xl border border-white/10 bg-[#141A24]/95 p-6 shadow-2xl backdrop-blur-md">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-amber-400/35 bg-[#1B2433]">
            <Trophy className="h-5 w-5 text-amber-400" />
          </div>
          <div>
            <h2 className="font-display text-3xl font-bold text-slate-100">
              Лідерборд та гравці в мережі
            </h2>
            <p className="text-xs text-slate-400">
              Спільний рейтинг усіх лицарів · Натисніть «Покликати в бій» біля гравця онлайн, щоб запросити його прямо у грі.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            className="flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#1B2331] px-3.5 py-2 text-xs font-semibold text-slate-200 transition-colors hover:bg-[#232D3F] disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Оновити</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-white/15 bg-[#1B2331] px-4 py-2 text-sm font-medium text-slate-200 transition-colors hover:bg-[#232D3F] whitespace-nowrap shrink-0"
          >
            До арен
          </button>
        </div>
      </div>

      {/* Account & Invite Settings Bar */}
      <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#18202C] p-4 lg:col-span-7">
          <div className="flex flex-wrap items-center gap-3">
            <div>
              <label className="block text-[11px] font-medium text-slate-400">
                Твоє ім’я у рейтингу
              </label>
              <input
                type="text"
                maxLength={24}
                value={playerName}
                onChange={(e) => onChangePlayerName(e.target.value)}
                placeholder="Лицар"
                className="mt-1 w-44 rounded-lg border border-white/15 bg-[#0F131A] px-3 py-1.5 text-sm text-slate-100 focus:border-amber-400 focus:outline-none"
              />
            </div>

            {authUid ? (
              <div className="text-xs">
                <div className="font-semibold text-emerald-400">Профіль синхронізовано</div>
                <div className="text-slate-400">{authEmail ?? 'Google акаунт'}</div>
              </div>
            ) : (
              <div className="max-w-xs text-xs text-slate-400">
                Увійдіть через Google, щоб ваш рекорд назавжди зберігся в таблиці лідерів.
              </div>
            )}
          </div>

          {authUid ? (
            <button
              type="button"
              onClick={onSignOut}
              className="rounded-lg border border-white/15 bg-[#121720] px-3.5 py-2 text-xs font-semibold text-slate-300 transition-colors hover:bg-[#1E2636] whitespace-nowrap shrink-0"
            >
              Вийти з Google
            </button>
          ) : (
            <button
              type="button"
              onClick={onSignInGoogle}
              className="flex items-center gap-2.5 rounded-lg border border-slate-300/30 bg-white px-4 py-2 text-xs font-semibold text-slate-900 shadow-sm transition-colors hover:bg-slate-100 whitespace-nowrap shrink-0"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 48 48"
                className="h-4 w-4 shrink-0"
                aria-hidden="true"
              >
                <path
                  fill="#EA4335"
                  d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                />
                <path
                  fill="#4285F4"
                  d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                />
                <path
                  fill="#FBBC05"
                  d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                />
                <path
                  fill="#34A853"
                  d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                />
              </svg>
              <span>Увійти через Google</span>
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#18202C] p-4 lg:col-span-5">
          <div>
            <div className="text-[11px] font-medium text-slate-400">
              Режим для швидкого запрошення
            </div>
            <div className="mt-1.5 flex items-center gap-2">
              <button
                type="button"
                onClick={() => setInviteMode('duel')}
                className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  inviteMode === 'duel'
                    ? 'border-amber-400 bg-[#222C3E] text-amber-300'
                    : 'border-white/10 bg-[#121720] text-slate-300 hover:border-white/25'
                }`}
              >
                <Swords className="h-3.5 w-3.5" />
                <span>Дуель</span>
              </button>
              <button
                type="button"
                onClick={() => setInviteMode('coop')}
                className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  inviteMode === 'coop'
                    ? 'border-sky-400 bg-[#222C3E] text-sky-300'
                    : 'border-white/10 bg-[#121720] text-slate-300 hover:border-white/25'
                }`}
              >
                <Users className="h-3.5 w-3.5" />
                <span>Кооператив</span>
              </button>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setFilterMode('all')}
              className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                filterMode === 'all'
                  ? 'border-amber-400 bg-[#222C3E] text-slate-100'
                  : 'border-white/10 bg-[#121720] text-slate-400 hover:text-slate-200'
              }`}
            >
              Усі ({mergedRows.length})
            </button>
            <button
              type="button"
              onClick={() => setFilterMode('online')}
              className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                filterMode === 'online'
                  ? 'border-emerald-400 bg-[#222C3E] text-emerald-300'
                  : 'border-white/10 bg-[#121720] text-slate-400 hover:text-slate-200'
              }`}
            >
              В мережі ({onlineCount})
            </button>
          </div>
        </div>
      </div>

      {error && (
        <div className="mt-4 rounded-lg border border-rose-500/40 bg-rose-950/50 px-4 py-2.5 text-sm text-rose-200">
          {error}
        </div>
      )}

      {/* Players Table */}
      <div className="mt-5 overflow-x-auto rounded-xl border border-white/10 bg-[#121720]">
        <table className="w-full min-w-[680px] text-left text-sm">
          <thead className="border-b border-white/10 bg-[#18202C] text-xs font-semibold text-slate-400">
            <tr>
              <th className="px-4 py-3">#</th>
              <th className="px-4 py-3">Лицар</th>
              <th className="px-4 py-3">Статус</th>
              <th className="px-4 py-3 text-right">Рекорд</th>
              <th className="px-4 py-3 text-right">Вбито</th>
              <th className="px-4 py-3 text-right">Дуелі</th>
              <th className="px-4 py-3 text-right">Арена</th>
              <th className="px-4 py-3 text-right">Виклик</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {mergedRows.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-4 py-8 text-center text-sm text-slate-400">
                  {loading
                    ? 'Завантаження рейтингу...'
                    : 'Поки що немає записів. Пройдіть бій або увійдіть через Google, щоб очолити таблицю!'}
                </td>
              </tr>
            ) : (
              mergedRows.map((row, idx) => {
                const isOnline = row.onlineStatus !== null;
                const canInvite = isOnline && !row.isSelf && row.onlineStatus !== 'playing';
                const arenaLabel =
                  row.highestArena > 0
                    ? ARENAS[Math.min(ARENAS.length - 1, row.highestArena - 1)]?.name ?? `Арена ${row.highestArena}`
                    : '—';

                return (
                  <tr
                    key={row.key}
                    className={`transition-colors hover:bg-[#19212E] ${
                      row.isSelf ? 'bg-[#1A2332]/70' : ''
                    }`}
                  >
                    <td className="px-4 py-3 font-mono-tabular text-xs font-semibold text-slate-400">
                      {idx + 1}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-slate-100">{row.displayName}</span>
                        {row.isSelf && (
                          <span className="text-[11px] font-semibold text-amber-300">· Ви</span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      {isOnline ? (
                        <span className="inline-flex items-center gap-1.5 font-medium text-emerald-400">
                          <Wifi className="h-3.5 w-3.5" />
                          <span>
                            {row.onlineStatus === 'playing'
                              ? 'У бою'
                              : row.onlineStatus === 'lobby'
                                ? 'У кімнаті'
                                : 'В мережі'}
                          </span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-slate-500">
                          <WifiOff className="h-3.5 w-3.5" />
                          <span>Офлайн</span>
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right font-mono-tabular font-semibold text-amber-300">
                      {row.bestScore}
                    </td>
                    <td className="px-4 py-3 text-right font-mono-tabular text-slate-200">
                      {row.totalKills}
                    </td>
                    <td className="px-4 py-3 text-right font-mono-tabular text-sky-300">
                      {row.duelWins}
                    </td>
                    <td className="px-4 py-3 text-right text-xs text-slate-300">{arenaLabel}</td>
                    <td className="px-4 py-3 text-right">
                      {row.isSelf ? (
                        <span className="text-xs text-slate-500">—</span>
                      ) : canInvite && row.onlinePlayerId ? (
                        <button
                          type="button"
                          onClick={() => onInvitePlayer(row.onlinePlayerId!, inviteMode)}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-semibold text-slate-950 transition-colors hover:bg-amber-400 whitespace-nowrap"
                        >
                          <Send className="h-3 w-3" />
                          <span>Покликати в бій</span>
                        </button>
                      ) : isOnline ? (
                        <span className="text-xs text-slate-400">Зайнятий</span>
                      ) : (
                        <span className="text-xs text-slate-500">Не в мережі</span>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
