import { useEffect, useState } from 'react';
import { Check, Copy, Globe, Link2, LogOut, Mail, Send, Swords, Users, Wifi, WifiOff } from 'lucide-react';
import { ARENAS } from '../game/arenas';
import type { OnlineMode, OnlinePlayerPresence, RoomInfo } from '../game/onlineProtocol';

interface OnlineLobbyModalProps {
  room: RoomInfo | null;
  playerNum: 1 | 2 | null;
  connected: boolean;
  error: string | null;
  initialJoinCode: string;
  defaultArenaIndex: number;
  playerName: string;
  onlinePlayers?: OnlinePlayerPresence[];
  localPlayerId?: string;
  onInvitePlayer?: (targetPlayerId: string, mode: OnlineMode) => void;
  onChangePlayerName: (name: string) => void;
  onCreateRoom: (mode: OnlineMode, arenaIndex: number) => void;
  onJoinRoom: (code: string) => void;
  onUpdateConfig: (mode: OnlineMode, arenaIndex: number) => void;
  onStartMatch: () => void;
  onLeaveRoom: () => void;
  onClose: () => void;
}

export function OnlineLobbyModal({
  room,
  playerNum,
  connected,
  error,
  initialJoinCode,
  defaultArenaIndex,
  playerName,
  onlinePlayers = [],
  localPlayerId = '',
  onInvitePlayer,
  onChangePlayerName,
  onCreateRoom,
  onJoinRoom,
  onUpdateConfig,
  onStartMatch,
  onLeaveRoom,
  onClose,
}: OnlineLobbyModalProps) {
  const [createMode, setCreateMode] = useState<OnlineMode>('duel');
  const [createArena, setCreateArena] = useState<number>(defaultArenaIndex);
  const [joinCode, setJoinCode] = useState<string>(initialJoinCode);
  const [friendEmail, setFriendEmail] = useState<string>('');
  const [copiedType, setCopiedType] = useState<'code' | 'link' | 'email' | null>(null);

  useEffect(() => {
    if (initialJoinCode) {
      setJoinCode(initialJoinCode.toUpperCase());
    }
  }, [initialJoinCode]);

  const copyText = (text: string, type: 'code' | 'link' | 'email') => {
    if (navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(text);
    }
    setCopiedType(type);
    setTimeout(() => setCopiedType(null), 1800);
  };

  const isHost = playerNum === 1;
  const activeArena = ARENAS[room ? room.arenaIndex : createArena] ?? ARENAS[0];

  return (
    <div className="rounded-xl border border-white/10 bg-[#141A24]/95 p-6 shadow-2xl backdrop-blur-md">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-sky-400/30 bg-[#1B2433]">
            <Globe className="h-5 w-5 text-sky-400" />
          </div>
          <div>
            <h2 className="font-display text-3xl font-bold text-slate-100">
              Онлайн-кімната з другом
            </h2>
            <p className="text-xs text-slate-400">
              Кожен грає на своєму ПК зі своєю мишею та клавіатурою (WASD + 10 атак).
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 text-xs font-mono-tabular text-slate-300">
            {connected ? (
              <>
                <Wifi className="h-3.5 w-3.5 text-emerald-400" />
                <span>Сервер на зв’язку</span>
              </>
            ) : (
              <>
                <WifiOff className="h-3.5 w-3.5 text-slate-400" />
                <span>Підключення за запитом</span>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-white/15 bg-[#1B2331] px-4 py-2 text-sm font-medium text-slate-200 transition-colors hover:bg-[#232D3F] whitespace-nowrap shrink-0"
          >
            До арен
          </button>
        </div>
      </div>

      {error && (
        <div className="mt-4 rounded-lg border border-rose-500/40 bg-rose-950/50 px-4 py-2.5 text-sm text-rose-200">
          {error}
        </div>
      )}

      {!room ? (
        <div className="mt-6 space-y-6">
          <div className="rounded-lg border border-white/10 bg-[#18202C] p-4">
            <label className="block text-xs font-medium text-slate-300">
              Твоє ім’я лицаря
            </label>
            <input
              type="text"
              maxLength={20}
              value={playerName}
              onChange={(e) => onChangePlayerName(e.target.value)}
              placeholder="Лицар"
              className="mt-1.5 w-full max-w-xs rounded-lg border border-white/15 bg-[#0F131A] px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* Create Room */}
            <div className="flex flex-col justify-between rounded-xl border border-amber-400/25 bg-[#18202C] p-5">
              <div>
                <h3 className="font-display text-2xl font-bold text-slate-100">
                  Створити кімнату
                </h3>
                <p className="mt-1 text-xs text-slate-400">
                  Отримай код або посилання-запрошення та надішли другу.
                </p>

                <div className="mt-4 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setCreateMode('duel')}
                    className={`flex items-center gap-2 rounded-lg border p-3 text-left transition-colors ${
                      createMode === 'duel'
                        ? 'border-amber-400 bg-[#222C3E]'
                        : 'border-white/10 bg-[#121720] hover:border-white/25'
                    }`}
                  >
                    <Swords className="h-4 w-4 text-rose-400 shrink-0" />
                    <div>
                      <div className="text-xs font-semibold text-slate-100">Дуель 1 на 1</div>
                      <div className="text-[11px] text-slate-400">До 2 перемог</div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setCreateMode('coop')}
                    className={`flex items-center gap-2 rounded-lg border p-3 text-left transition-colors ${
                      createMode === 'coop'
                        ? 'border-amber-400 bg-[#222C3E]'
                        : 'border-white/10 bg-[#121720] hover:border-white/25'
                    }`}
                  >
                    <Users className="h-4 w-4 text-sky-400 shrink-0" />
                    <div>
                      <div className="text-xs font-semibold text-slate-100">Кооператив</div>
                      <div className="text-[11px] text-slate-400">Разом проти орд</div>
                    </div>
                  </button>
                </div>

                <div className="mt-4">
                  <label className="block text-xs font-medium text-slate-300">
                    Стартова арена
                  </label>
                  <select
                    value={createArena}
                    onChange={(e) => setCreateArena(Number(e.target.value))}
                    className="mt-1.5 w-full rounded-lg border border-white/15 bg-[#0F131A] px-3 py-2 text-sm text-slate-100 focus:border-amber-400 focus:outline-none"
                  >
                    {ARENAS.map((a) => (
                      <option key={a.id} value={a.index}>
                        0{a.index + 1}. {a.name} ({a.difficultyLabel})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onCreateRoom(createMode, createArena)}
                className="mt-5 w-full rounded-lg bg-amber-500 px-5 py-3 text-sm font-semibold text-slate-950 transition-colors hover:bg-amber-400 whitespace-nowrap"
              >
                Створити кімнату
              </button>
            </div>

            {/* Join Room */}
            <div className="flex flex-col justify-between rounded-xl border border-sky-400/25 bg-[#18202C] p-5">
              <div>
                <h3 className="font-display text-2xl font-bold text-slate-100">
                  Приєднатися за кодом
                </h3>
                <p className="mt-1 text-xs text-slate-400">
                  Введи 4-значний код кімнати, який створив твій друг.
                </p>

                <div className="mt-5">
                  <label className="block text-xs font-medium text-slate-300">
                    Код кімнати
                  </label>
                  <input
                    type="text"
                    maxLength={6}
                    value={joinCode}
                    onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                    placeholder="Напр. A7K2"
                    className="mt-1.5 w-full rounded-lg border border-white/15 bg-[#0F131A] px-4 py-3 font-mono-tabular text-2xl font-bold tracking-[0.25em] text-sky-300 uppercase placeholder:text-base placeholder:tracking-normal placeholder:text-slate-600 focus:border-sky-400 focus:outline-none"
                  />
                </div>
              </div>

              <button
                type="button"
                disabled={joinCode.trim().length < 3}
                onClick={() => onJoinRoom(joinCode.trim().toUpperCase())}
                className="mt-5 w-full rounded-lg bg-sky-500 px-5 py-3 text-sm font-semibold text-slate-950 transition-colors hover:bg-sky-400 disabled:cursor-not-allowed disabled:opacity-45 whitespace-nowrap"
              >
                Увійти до кімнати
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="mt-6 space-y-5">
          {/* Code & Invite Share Bar */}
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-amber-400/30 bg-[#18202C] p-5">
            <div>
              <div className="text-xs text-slate-400">Код твоєї кімнати</div>
              <div className="mt-0.5 font-mono-tabular text-4xl font-bold tracking-[0.22em] text-amber-300">
                {room.code}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => copyText(room.code, 'code')}
                className="flex items-center gap-2 rounded-lg border border-white/15 bg-[#121720] px-4 py-2.5 text-xs font-semibold text-slate-200 transition-colors hover:bg-[#1E2636] whitespace-nowrap shrink-0"
              >
                {copiedType === 'code' ? (
                  <Check className="h-4 w-4 text-emerald-400" />
                ) : (
                  <Copy className="h-4 w-4 text-amber-400" />
                )}
                <span>{copiedType === 'code' ? 'Код скопійовано' : 'Скопіювати код'}</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  copyText(`${window.location.origin}/?room=${room.code}`, 'link')
                }
                className="flex items-center gap-2 rounded-lg border border-sky-400/35 bg-[#121720] px-4 py-2.5 text-xs font-semibold text-sky-300 transition-colors hover:bg-[#1E2636] whitespace-nowrap shrink-0"
              >
                {copiedType === 'link' ? (
                  <Check className="h-4 w-4 text-emerald-400" />
                ) : (
                  <Link2 className="h-4 w-4 text-sky-400" />
                )}
                <span>
                  {copiedType === 'link' ? 'Посилання скопійовано' : 'Скопіювати посилання'}
                </span>
              </button>
            </div>
          </div>

          {/* Quick Online Players Invite Bar */}
          {isHost && !room.guestConnected && onInvitePlayer && (() => {
            const invitablePlayers = onlinePlayers.filter(
              (p) => p.playerId !== localPlayerId && p.status !== 'playing'
            );
            return (
              <div className="rounded-xl border border-emerald-400/25 bg-[#18202C] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Users className="h-4 w-4 text-emerald-400 shrink-0" />
                    <h3 className="text-sm font-semibold text-slate-100">
                      Покликати гравця з мережі ({invitablePlayers.length})
                    </h3>
                  </div>
                  <span className="text-xs text-slate-400">
                    Запрошення миттєво з’явиться у гравця на екрані
                  </span>
                </div>

                {invitablePlayers.length === 0 ? (
                  <p className="mt-2.5 text-xs text-slate-400">
                    Поки немає вільних гравців онлайн. Передай другу код {room.code} або посилання вище.
                  </p>
                ) : (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {invitablePlayers.slice(0, 8).map((p) => (
                      <button
                        key={p.playerId}
                        type="button"
                        onClick={() => onInvitePlayer(p.playerId, room.mode)}
                        className="flex items-center gap-2 rounded-lg border border-white/10 bg-[#121720] px-3 py-2 text-xs font-medium text-slate-100 transition-colors hover:border-amber-400/50 hover:bg-[#1E2636] whitespace-nowrap"
                      >
                        <Send className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                        <span>{p.displayName}</span>
                        <span className="font-mono-tabular text-[11px] text-slate-400">
                          · {p.bestScore}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            );
          })()}

          {/* Email Invitation Bar */}
          {(() => {
            const inviteUrl = `${window.location.origin}/?room=${room.code}`;
            const modeLabel = room.mode === 'duel' ? 'Дуель 1 на 1' : 'Кооператив проти орд';
            const subject = `Запрошення в «Залізну Арену» — кімната ${room.code}`;
            const body = [
              `Привіт! ${room.hostName} запрошує тебе в онлайн-бій у грі «Залізна Арена».`,
              `Режим: ${modeLabel} · Арена: ${activeArena.name}`,
              `Код кімнати: ${room.code}`,
              `Пряме посилання: ${inviteUrl}`,
            ].join('\n\n');
            const trimmedEmail = friendEmail.trim();
            const isValidEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail);
            const mailtoHref = `mailto:${encodeURIComponent(trimmedEmail)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

            return (
              <div className="rounded-xl border border-white/10 bg-[#18202C] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Mail className="h-4 w-4 text-amber-400 shrink-0" />
                    <h3 className="text-sm font-semibold text-slate-100">
                      Запрошення на E-mail адресу
                    </h3>
                  </div>
                  <span className="text-xs text-slate-400">
                    Підготує лист із кодом {room.code} та посиланням
                  </span>
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-2.5">
                  <input
                    type="email"
                    value={friendEmail}
                    onChange={(e) => setFriendEmail(e.target.value)}
                    placeholder="friend@gmail.com"
                    className="min-w-[220px] flex-1 rounded-lg border border-white/15 bg-[#0F131A] px-3.5 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                  />

                  <a
                    href={isValidEmail ? mailtoHref : undefined}
                    onClick={(e) => {
                      if (!isValidEmail) e.preventDefault();
                    }}
                    aria-disabled={!isValidEmail}
                    className={`flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      isValidEmail
                        ? 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                        : 'cursor-not-allowed bg-amber-500/35 text-slate-400'
                    }`}
                  >
                    <Mail className="h-3.5 w-3.5" />
                    <span>Відкрити лист у пошті</span>
                  </a>

                  <button
                    type="button"
                    onClick={() => copyText(body, 'email')}
                    className="flex items-center gap-2 rounded-lg border border-white/15 bg-[#121720] px-4 py-2 text-xs font-semibold text-slate-200 transition-colors hover:bg-[#1E2636] whitespace-nowrap shrink-0"
                  >
                    {copiedType === 'email' ? (
                      <Check className="h-3.5 w-3.5 text-emerald-400" />
                    ) : (
                      <Copy className="h-3.5 w-3.5 text-amber-400" />
                    )}
                    <span>{copiedType === 'email' ? 'Текст скопійовано' : 'Скопіювати текст'}</span>
                  </button>
                </div>
              </div>
            );
          })()}

          {/* Players & Match Config */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <div className="rounded-xl border border-white/10 bg-[#18202C] p-5">
              <h3 className="text-sm font-semibold text-slate-200">Учасники бою</h3>
              <div className="mt-3 space-y-2.5">
                <div className="flex items-center justify-between rounded-lg border border-amber-400/25 bg-[#121720] px-4 py-3">
                  <div>
                    <div className="text-xs text-amber-300 font-semibold">
                      Гравець 1 (Золотий · Хост){playerNum === 1 ? ' · Ви' : ''}
                    </div>
                    <div className="mt-0.5 text-sm font-medium text-slate-100">
                      {room.hostName}
                    </div>
                  </div>
                  <span
                    className={`text-xs font-mono-tabular ${
                      room.hostConnected ? 'text-emerald-400' : 'text-rose-400'
                    }`}
                  >
                    {room.hostConnected ? 'У кімнаті' : 'Відключився'}
                  </span>
                </div>

                <div className="flex items-center justify-between rounded-lg border border-sky-400/25 bg-[#121720] px-4 py-3">
                  <div>
                    <div className="text-xs text-sky-300 font-semibold">
                      Гравець 2 (Лазурний · Гість){playerNum === 2 ? ' · Ви' : ''}
                    </div>
                    <div className="mt-0.5 text-sm font-medium text-slate-100">
                      {room.guestName}
                    </div>
                  </div>
                  <span
                    className={`text-xs font-mono-tabular ${
                      room.guestConnected ? 'text-emerald-400' : 'text-slate-400'
                    }`}
                  >
                    {room.guestConnected ? 'У кімнаті' : 'Очікування друга'}
                  </span>
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-white/10 bg-[#18202C] p-5">
              <h3 className="text-sm font-semibold text-slate-200">
                Налаштування бою {!isHost && '(керує хост)'}
              </h3>

              <div className="mt-3 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={!isHost}
                  onClick={() => onUpdateConfig('duel', room.arenaIndex)}
                  className={`flex items-center gap-2 rounded-lg border p-3 text-left transition-colors ${
                    room.mode === 'duel'
                      ? 'border-amber-400 bg-[#222C3E]'
                      : 'border-white/10 bg-[#121720]'
                  } ${!isHost ? 'cursor-default opacity-85' : 'hover:border-white/25'}`}
                >
                  <Swords className="h-4 w-4 text-rose-400 shrink-0" />
                  <span className="text-xs font-semibold text-slate-100">Дуель 1 на 1</span>
                </button>

                <button
                  type="button"
                  disabled={!isHost}
                  onClick={() => onUpdateConfig('coop', room.arenaIndex)}
                  className={`flex items-center gap-2 rounded-lg border p-3 text-left transition-colors ${
                    room.mode === 'coop'
                      ? 'border-amber-400 bg-[#222C3E]'
                      : 'border-white/10 bg-[#121720]'
                  } ${!isHost ? 'cursor-default opacity-85' : 'hover:border-white/25'}`}
                >
                  <Users className="h-4 w-4 text-sky-400 shrink-0" />
                  <span className="text-xs font-semibold text-slate-100">Кооператив</span>
                </button>
              </div>

              <div className="mt-4">
                <label className="block text-xs font-medium text-slate-300">
                  Обрана арена
                </label>
                {isHost ? (
                  <select
                    value={room.arenaIndex}
                    onChange={(e) => onUpdateConfig(room.mode, Number(e.target.value))}
                    className="mt-1.5 w-full rounded-lg border border-white/15 bg-[#0F131A] px-3 py-2 text-sm text-slate-100 focus:border-amber-400 focus:outline-none"
                  >
                    {ARENAS.map((a) => (
                      <option key={a.id} value={a.index}>
                        0{a.index + 1}. {a.name} ({a.difficultyLabel})
                      </option>
                    ))}
                  </select>
                ) : (
                  <div className="mt-1.5 rounded-lg border border-white/10 bg-[#0F131A] px-3 py-2 text-sm text-slate-200">
                    0{activeArena.index + 1}. {activeArena.name} ({activeArena.difficultyLabel})
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4">
            <button
              type="button"
              onClick={onLeaveRoom}
              className="flex items-center gap-2 rounded-lg border border-white/15 bg-[#1B2331] px-4 py-2.5 text-sm font-medium text-slate-200 transition-colors hover:bg-[#232D3F] whitespace-nowrap shrink-0"
            >
              <LogOut className="h-4 w-4" />
              <span>Вийти з кімнати</span>
            </button>

            {isHost ? (
              <button
                type="button"
                disabled={!room.guestConnected}
                onClick={onStartMatch}
                className="rounded-lg bg-amber-500 px-7 py-3 text-sm font-semibold text-slate-950 transition-colors hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-45 whitespace-nowrap shrink-0"
              >
                {room.guestConnected ? 'Почати онлайн-бій' : 'Очікування другого гравця...'}
              </button>
            ) : (
              <div className="text-sm font-medium text-sky-300">
                Очікуємо запуску бою від хоста...
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
