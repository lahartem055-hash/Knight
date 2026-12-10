import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Keyboard,
  LogOut,
  Pause,
  Play,
  RotateCcw,
  Smartphone,
  Swords,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { ControlsCustomizer } from './components/ControlsCustomizer';
import { MobileControls } from './components/MobileControls';
import { SkillBar } from './components/SkillBar';
import { TitleScreen } from './components/TitleScreen';
import { UpgradeForge } from './components/UpgradeForge';
import { ARENAS } from './game/arenas';
import {
  DEFAULT_UPGRADES,
  MAX_UPGRADE_LEVEL,
  PASSIVE_UPGRADES,
  getAttackUpgradeCost,
  getPassiveUpgradeCost,
} from './game/attacks';
import { PRESET_LAPTOP_CONTROLS, sanitizeControls } from './game/controls';
import { ArenaGameEngine } from './game/engine';
import {
  fetchLeaderboard,
  signInWithGoogle,
  signOutPlayer,
  subscribeAuth,
  syncLeaderboardStats,
  type LeaderboardEntry,
} from './game/firebase';
import { OnlineClient } from './game/onlineClient';
import type {
  InGameInvite,
  OnlineGameSnapshot,
  OnlineMode,
  OnlinePlayerPresence,
  RoomInfo,
} from './game/onlineProtocol';
import { renderGame } from './game/renderer';
import { sound } from './game/sound';
import { useMobileLayout } from './game/useMobileLayout';
import {
  AttackIndex,
  GameMode,
  GameState,
  HudSnapshot,
  Particle,
  SavedProgress,
  TwoPlayerControls,
  UpgradeProfile,
} from './game/types';

const STORAGE_KEY = 'iron_arena_knight_save_v3';
const NAME_STORAGE_KEY = 'iron_arena_player_name';
const GUEST_ID_STORAGE_KEY = 'iron_arena_guest_id';

function getOrCreateGuestId(): string {
  try {
    const existing = localStorage.getItem(GUEST_ID_STORAGE_KEY);
    if (existing && existing.trim().length > 0) return existing;
    const created = `guest_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36).slice(-4)}`;
    localStorage.setItem(GUEST_ID_STORAGE_KEY, created);
    return created;
  } catch {
    return `guest_${Math.random().toString(36).slice(2, 10)}`;
  }
}

const DEFAULT_SAVE: SavedProgress = {
  bestScore: 0,
  totalKills: 0,
  highestArena: 0,
  duelWins: 0,
  gold: 100,
  upgrades: {
    attackLevels: [...DEFAULT_UPGRADES.attackLevels],
    passives: { ...DEFAULT_UPGRADES.passives },
  },
  controls: PRESET_LAPTOP_CONTROLS,
  muted: false,
};

function sanitizeUpgrades(raw?: Partial<UpgradeProfile>): UpgradeProfile {
  const levels = Array.isArray(raw?.attackLevels)
    ? Array.from({ length: 10 }, (_, i) => {
        const val = Number(raw.attackLevels?.[i]);
        return Number.isFinite(val) ? Math.max(1, Math.min(MAX_UPGRADE_LEVEL, Math.round(val))) : 1;
      })
    : [...DEFAULT_UPGRADES.attackLevels];

  const clampPassive = (v: unknown) => {
    const num = Number(v);
    return Number.isFinite(num) ? Math.max(1, Math.min(MAX_UPGRADE_LEVEL, Math.round(num))) : 1;
  };

  return {
    attackLevels: levels,
    passives: {
      vitality: clampPassive(raw?.passives?.vitality),
      endurance: clampPassive(raw?.passives?.endurance),
      agility: clampPassive(raw?.passives?.agility),
    },
  };
}

function loadProgress(): SavedProgress {
  try {
    const raw =
      localStorage.getItem(STORAGE_KEY) ||
      localStorage.getItem('iron_arena_knight_save_v2') ||
      localStorage.getItem('iron_arena_knight_save_v1');
    if (!raw) return DEFAULT_SAVE;
    const parsed = JSON.parse(raw) as Partial<SavedProgress>;
    return {
      bestScore: typeof parsed.bestScore === 'number' ? parsed.bestScore : 0,
      totalKills: typeof parsed.totalKills === 'number' ? parsed.totalKills : 0,
      highestArena: typeof parsed.highestArena === 'number' ? parsed.highestArena : 0,
      duelWins: typeof parsed.duelWins === 'number' ? parsed.duelWins : 0,
      gold: typeof parsed.gold === 'number' ? parsed.gold : 100,
      upgrades: sanitizeUpgrades(parsed.upgrades),
      controls: sanitizeControls(parsed.controls),
      muted: Boolean(parsed.muted),
    };
  } catch {
    return DEFAULT_SAVE;
  }
}

function saveProgress(data: SavedProgress): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore quota errors
  }
}

const SOLO_KEY_TO_ATTACK: Record<string, AttackIndex> = {
  Digit1: 0,
  Digit2: 1,
  Digit3: 2,
  Space: 2,
  KeyQ: 3,
  Digit4: 3,
  KeyE: 4,
  Digit5: 4,
  KeyR: 5,
  Digit6: 5,
  KeyF: 6,
  Digit7: 6,
  KeyZ: 7,
  Digit8: 7,
  KeyX: 8,
  Digit9: 8,
  KeyC: 9,
  Digit0: 9,
};

export default function App() {
  const [saved, setSaved] = useState<SavedProgress>(() => {
    const loaded = loadProgress();
    sound.setMuted(loaded.muted);
    return loaded;
  });
  const [playerName, setPlayerName] = useState<string>(() => {
    try {
      return localStorage.getItem(NAME_STORAGE_KEY) || 'Лицар';
    } catch {
      return 'Лицар';
    }
  });
  const initialJoinCode = useMemo(() => {
    try {
      return new URLSearchParams(window.location.search).get('room')?.trim().toUpperCase() || '';
    } catch {
      return '';
    }
  }, []);

  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [selectedMode, setSelectedMode] = useState<GameMode>('solo');
  const [selectedArena, setSelectedArena] = useState(0);
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [showClearForge, setShowClearForge] = useState(false);
  const [showPauseControls, setShowPauseControls] = useState(false);
  const [duelOverFlag, setDuelOverFlag] = useState(false);
  const mobileLayout = useMobileLayout();
  const [touchControlsOverride, setTouchControlsOverride] = useState<boolean | null>(null);
  const touchControlsEnabled = touchControlsOverride ?? mobileLayout.isMobileMode;

  // Online multiplayer & leaderboard state
  const [guestId] = useState<string>(() => getOrCreateGuestId());
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [leaderboardLoading, setLeaderboardLoading] = useState(false);
  const [leaderboardError, setLeaderboardError] = useState<string | null>(null);
  const [onlinePlayers, setOnlinePlayers] = useState<OnlinePlayerPresence[]>([]);
  const [pendingInvite, setPendingInvite] = useState<InGameInvite | null>(null);
  const [inviteToast, setInviteToast] = useState<{ text: string; tone: 'info' | 'warn' } | null>(
    null
  );

  const [onlineRoom, setOnlineRoom] = useState<RoomInfo | null>(null);
  const [onlinePlayerNum, setOnlinePlayerNum] = useState<1 | 2 | null>(null);
  const [onlineConnected, setOnlineConnected] = useState(false);
  const [onlineError, setOnlineError] = useState<string | null>(null);

  const localPlayerId = authUser?.uid ?? guestId;

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<ArenaGameEngine>(new ArenaGameEngine(0));
  const onlineClientRef = useRef<OnlineClient>(new OnlineClient());
  const onlineSnapshotRef = useRef<OnlineGameSnapshot | null>(null);
  const onlineParticlesRef = useRef<Particle[]>([]);
  const onlineCamRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const onlineAwardedTickRef = useRef<string | null>(null);
  const lastOnlineStatusRef = useRef<string | null>(null);
  const lastOnlineHudAtRef = useRef<number>(0);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const duelAttackLevels = useMemo(() => new Array(10).fill(1), []);

  const stateRef = useRef<GameState>(gameState);
  stateRef.current = gameState;
  const savedRef = useRef<SavedProgress>(saved);
  savedRef.current = saved;
  const onlineRoomRef = useRef<RoomInfo | null>(onlineRoom);
  onlineRoomRef.current = onlineRoom;
  const onlinePlayerNumRef = useRef<1 | 2 | null>(onlinePlayerNum);
  onlinePlayerNumRef.current = onlinePlayerNum;
  const authUserRef = useRef<User | null>(authUser);
  authUserRef.current = authUser;
  const playerNameRef = useRef<string>(playerName);
  playerNameRef.current = playerName;

  const isOnlineMatch = onlineRoom !== null && gameState !== 'TITLE_MENU';
  const isOnlineRef = useRef(isOnlineMatch);
  isOnlineRef.current = isOnlineMatch;
  const touchControlsRef = useRef(touchControlsEnabled);
  touchControlsRef.current = touchControlsEnabled;

  useEffect(() => {
    const engine = engineRef.current;
    engine.touchActive = touchControlsEnabled;
    if (!touchControlsEnabled) {
      engine.touchMoveX = 0;
      engine.touchMoveY = 0;
      engine.touchAimAngle = null;
      engine.touchAttackHold = false;
    }
  }, [touchControlsEnabled]);

  const showToast = useCallback((text: string, tone: 'info' | 'warn' = 'info') => {
    setInviteToast({ text, tone });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setInviteToast(null), 4200);
  }, []);

  const refreshLeaderboard = useCallback(async () => {
    setLeaderboardLoading(true);
    setLeaderboardError(null);
    try {
      const rows = await fetchLeaderboard(100);
      setLeaderboard(rows);
    } catch (err) {
      console.error(err);
      setLeaderboardError('Не вдалося завантажити спільний рейтинг.');
    } finally {
      setLeaderboardLoading(false);
    }
  }, []);

  const syncUserToCloud = useCallback(
    async (nextSave: SavedProgress, overrideName?: string) => {
      const user = authUserRef.current;
      if (!user || !user.emailVerified) return;
      try {
        await syncLeaderboardStats({
          displayName: overrideName ?? playerNameRef.current,
          bestScore: nextSave.bestScore,
          totalKills: nextSave.totalKills,
          highestArena: nextSave.highestArena,
          duelWins: nextSave.duelWins,
        });
        const rows = await fetchLeaderboard(100);
        setLeaderboard(rows);
      } catch (err) {
        console.error(err);
      }
    },
    []
  );

  const persistRunStats = useCallback(
    (
      runScore: number,
      runKills: number,
      arenaIdx: number,
      latestTotalGold: number,
      duelWon = false
    ) => {
      setSaved((prev) => {
        const next: SavedProgress = {
          ...prev,
          bestScore: Math.max(prev.bestScore, runScore),
          totalKills: prev.totalKills + runKills,
          highestArena: Math.max(prev.highestArena, arenaIdx),
          duelWins: prev.duelWins + (duelWon ? 1 : 0),
          gold: latestTotalGold,
        };
        saveProgress(next);
        void syncUserToCloud(next);
        return next;
      });
    },
    [syncUserToCloud]
  );

  const handleChangePlayerName = useCallback((name: string) => {
    setPlayerName(name);
    try {
      localStorage.setItem(NAME_STORAGE_KEY, name);
    } catch {
      // Ignore storage errors
    }
  }, []);

  // Subscribe to Firebase Auth & initial leaderboard fetch
  useEffect(() => {
    void refreshLeaderboard();
    const unsub = subscribeAuth((user) => {
      setAuthUser(user);
      authUserRef.current = user;
      if (user && user.emailVerified) {
        let activeName = playerNameRef.current;
        if (activeName === 'Лицар' && user.displayName) {
          activeName = user.displayName.trim().slice(0, 20) || 'Лицар';
          setPlayerName(activeName);
          playerNameRef.current = activeName;
          try {
            localStorage.setItem(NAME_STORAGE_KEY, activeName);
          } catch {
            // Ignore storage errors
          }
        }
        void syncUserToCloud(savedRef.current, activeName);
      }
    });
    return () => unsub();
  }, [refreshLeaderboard, syncUserToCloud]);

  // Debounced displayName update in Firestore when signed in
  useEffect(() => {
    if (!authUser || !authUser.emailVerified) return;
    const timer = setTimeout(() => {
      void syncUserToCloud(savedRef.current, playerName);
    }, 800);
    return () => clearTimeout(timer);
  }, [authUser, playerName, syncUserToCloud]);

  // Keep WebSocket presence updated live
  useEffect(() => {
    const status: 'menu' | 'lobby' | 'playing' =
      gameState !== 'TITLE_MENU' ? 'playing' : onlineRoom ? 'lobby' : 'menu';
    onlineClientRef.current.registerPresence({
      playerId: localPlayerId,
      uid: authUser?.uid ?? null,
      displayName: playerName.trim() || 'Лицар',
      bestScore: saved.bestScore,
      totalKills: saved.totalKills,
      duelWins: saved.duelWins,
      status,
    });
  }, [
    localPlayerId,
    authUser?.uid,
    playerName,
    saved.bestScore,
    saved.totalKills,
    saved.duelWins,
    gameState,
    onlineRoom,
  ]);

  // Wire OnlineClient handlers once and keep socket connected for presence & invites
  useEffect(() => {
    const client = onlineClientRef.current;
    client.setHandlers({
      onConnectionChange: (conn) => setOnlineConnected(conn),
      onPresenceUpdate: (players) => setOnlinePlayers(players),
      onInviteReceived: (invite) => setPendingInvite(invite),
      onInviteSent: (toName, roomCode) =>
        showToast(`Запрошення надіслано гравцю ${toName} (кімната ${roomCode})`, 'info'),
      onInviteDeclined: (byName) =>
        showToast(`${byName} відхилив(-ла) запрошення в бій`, 'warn'),
      onJoined: (pNum, room) => {
        setOnlineError(null);
        setOnlinePlayerNum(pNum);
        setOnlineRoom(room);
      },
      onRoomState: (room) => {
        setOnlineRoom(room);
      },
      onPeerStatus: () => {
        // Reflected in room:state
      },
      onError: (message) => {
        setOnlineError(message);
      },
      onSnapshot: (snap) => {
        onlineSnapshotRef.current = snap;

        if (snap.sounds.length > 0) {
          for (const ev of snap.sounds) {
            sound.playByName(ev);
          }
        }
        if (snap.bursts.length > 0) {
          const pts = onlineParticlesRef.current;
          for (const b of snap.bursts) {
            for (let i = 0; i < b.count; i++) {
              const a = Math.random() * Math.PI * 2;
              const spd = b.speed * (0.4 + Math.random() * 0.7);
              const life = 0.25 + Math.random() * 0.25;
              pts.push({
                x: b.x,
                y: b.y,
                vx: Math.cos(a) * spd,
                vy: Math.sin(a) * spd,
                size: 2.5 + Math.random() * 3.5,
                color: b.color,
                alpha: 0.95,
                life,
                maxLife: life,
              });
            }
          }
          const maxParticles = 180;
          if (pts.length > maxParticles) {
            pts.splice(0, pts.length - maxParticles);
          }
        }

        const prevStatus = lastOnlineStatusRef.current;
        const nowMs = performance.now();
        if (snap.status !== prevStatus || nowMs - lastOnlineHudAtRef.current >= 90) {
          lastOnlineHudAtRef.current = nowMs;
          setHud(snap.hud);
        }

        lastOnlineStatusRef.current = snap.status;

        if (snap.status === 'PLAYING' && prevStatus !== 'PLAYING') {
          onlineAwardedTickRef.current = null;
          onlineParticlesRef.current = [];
          const pNum = onlinePlayerNumRef.current;
          const me = pNum === 2 ? snap.p2 : snap.p1;
          const arena = ARENAS[snap.arenaIndex] ?? ARENAS[0];
          onlineCamRef.current = {
            x: Math.max(0, Math.min(arena.width - 1280, me.x - 640)),
            y: Math.max(0, Math.min(arena.height - 720, me.y - 360)),
          };
          setDuelOverFlag(false);
          setShowClearForge(false);
          setShowPauseControls(false);
          setGameState('PLAYING');
        } else if (snap.status !== 'PLAYING' && prevStatus !== snap.status) {
          const awardKey = `${snap.arenaIndex}:${snap.status}:${snap.tick}`;
          if (onlineAwardedTickRef.current !== awardKey) {
            onlineAwardedTickRef.current = awardKey;
            const wonDuel =
              snap.status === 'DUEL_OVER' && snap.hud.duelWinner === onlinePlayerNumRef.current;
            setSaved((prev) => {
              const next: SavedProgress = {
                ...prev,
                bestScore: Math.max(prev.bestScore, snap.hud.score),
                totalKills: prev.totalKills + (snap.status === 'ARENA_CLEAR' ? 0 : snap.hud.kills),
                highestArena: Math.max(prev.highestArena, snap.arenaIndex),
                duelWins: prev.duelWins + (wonDuel ? 1 : 0),
                gold: prev.gold + snap.hud.runGold,
              };
              saveProgress(next);
              void syncUserToCloud(next);
              return next;
            });
          }

          if (snap.status === 'ARENA_CLEAR') {
            setGameState('ARENA_CLEAR');
          } else if (snap.status === 'GAME_OVER') {
            setGameState('GAME_OVER');
          } else if (snap.status === 'DUEL_OVER') {
            setDuelOverFlag(true);
            setGameState('VICTORY');
          } else if (snap.status === 'VICTORY') {
            setDuelOverFlag(false);
            setGameState('VICTORY');
          }
        }
      },
    });

    client.connect();

    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      client.disconnect();
    };
  }, [showToast, syncUserToCloud]);

  const handleToggleMute = useCallback(() => {
    setSaved((prev) => {
      const nextMuted = !prev.muted;
      sound.setMuted(nextMuted);
      const next = { ...prev, muted: nextMuted };
      saveProgress(next);
      return next;
    });
  }, []);

  const handleUpdateControls = useCallback((nextControls: TwoPlayerControls) => {
    setSaved((prev) => {
      const next: SavedProgress = { ...prev, controls: nextControls };
      saveProgress(next);
      engineRef.current.syncProgression(next.upgrades, next.gold, nextControls);
      return next;
    });
  }, []);

  const handleUpgradeAttack = useCallback((index: AttackIndex) => {
    setSaved((prev) => {
      const lv = prev.upgrades.attackLevels[index] ?? 1;
      if (lv >= MAX_UPGRADE_LEVEL) return prev;
      const cost = getAttackUpgradeCost(index, lv);
      if (prev.gold < cost) return prev;

      const nextLevels = [...prev.upgrades.attackLevels];
      nextLevels[index] = lv + 1;
      const nextUpgrades: UpgradeProfile = { ...prev.upgrades, attackLevels: nextLevels };
      const next: SavedProgress = { ...prev, gold: prev.gold - cost, upgrades: nextUpgrades };
      sound.playPickup();
      saveProgress(next);
      engineRef.current.syncProgression(nextUpgrades, next.gold, next.controls);
      setHud(engineRef.current.getHudSnapshot());
      return next;
    });
  }, []);

  const handleUpgradePassive = useCallback((id: 'vitality' | 'endurance' | 'agility') => {
    setSaved((prev) => {
      const def = PASSIVE_UPGRADES.find((p) => p.id === id);
      if (!def) return prev;
      const lv = prev.upgrades.passives[id];
      if (lv >= def.maxLevel) return prev;
      const cost = getPassiveUpgradeCost(def.baseCost, lv);
      if (prev.gold < cost) return prev;

      const nextUpgrades: UpgradeProfile = {
        ...prev.upgrades,
        passives: { ...prev.upgrades.passives, [id]: lv + 1 },
      };
      const next: SavedProgress = { ...prev, gold: prev.gold - cost, upgrades: nextUpgrades };
      sound.playPickup();
      saveProgress(next);
      engineRef.current.syncProgression(nextUpgrades, next.gold, next.controls);
      setHud(engineRef.current.getHudSnapshot());
      return next;
    });
  }, []);

  const handleResetUpgrades = useCallback(() => {
    setSaved((prev) => {
      let refunded = 0;
      prev.upgrades.attackLevels.forEach((lv, idx) => {
        for (let l = 1; l < lv; l++) {
          refunded += getAttackUpgradeCost(idx as AttackIndex, l);
        }
      });
      for (const def of PASSIVE_UPGRADES) {
        const lv = prev.upgrades.passives[def.id];
        for (let l = 1; l < lv; l++) {
          refunded += getPassiveUpgradeCost(def.baseCost, l);
        }
      }
      const freshUpgrades: UpgradeProfile = {
        attackLevels: [...DEFAULT_UPGRADES.attackLevels],
        passives: { ...DEFAULT_UPGRADES.passives },
      };
      const next: SavedProgress = { ...prev, gold: prev.gold + refunded, upgrades: freshUpgrades };
      sound.playChain();
      saveProgress(next);
      engineRef.current.syncProgression(freshUpgrades, next.gold, next.controls);
      setHud(engineRef.current.getHudSnapshot());
      return next;
    });
  }, []);

  const handleCreateOnlineRoom = useCallback(
    (mode: OnlineMode, arenaIdx: number) => {
      setOnlineError(null);
      onlineClientRef.current.createRoom(mode, arenaIdx, playerName, savedRef.current.upgrades);
    },
    [playerName]
  );

  const handleJoinOnlineRoom = useCallback(
    (code: string) => {
      setOnlineError(null);
      onlineClientRef.current.joinRoom(code, playerName, savedRef.current.upgrades);
    },
    [playerName]
  );

  const handleInvitePlayer = useCallback(
    (targetPlayerId: string, mode: OnlineMode) => {
      setOnlineError(null);
      onlineClientRef.current.sendInvite(
        targetPlayerId,
        mode,
        selectedArena,
        playerName,
        savedRef.current.upgrades
      );
    },
    [playerName, selectedArena]
  );

  const handleAcceptInvite = useCallback(() => {
    if (!pendingInvite) return;
    const inv = pendingInvite;
    setPendingInvite(null);
    setOnlineError(null);
    setGameState('TITLE_MENU');
    onlineClientRef.current.joinRoom(inv.roomCode, playerName, savedRef.current.upgrades);
  }, [pendingInvite, playerName]);

  const handleDeclineInvite = useCallback(() => {
    if (!pendingInvite) return;
    onlineClientRef.current.declineInvite(pendingInvite.inviteId, pendingInvite.fromPlayerId);
    setPendingInvite(null);
  }, [pendingInvite]);

  const handleSignInGoogle = useCallback(async () => {
    setLeaderboardError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      console.error(err);
      setLeaderboardError('Не вдалося виконати вхід через Google.');
    }
  }, []);

  const handleSignOut = useCallback(async () => {
    setLeaderboardError(null);
    try {
      await signOutPlayer();
    } catch (err) {
      console.error(err);
      setLeaderboardError('Не вдалося вийти з акаунта Google.');
    }
  }, []);

  const handleLeaveOnlineRoom = useCallback(() => {
    onlineClientRef.current.leaveRoom();
    onlineSnapshotRef.current = null;
    lastOnlineStatusRef.current = null;
    setOnlineRoom(null);
    setOnlinePlayerNum(null);
    setOnlineError(null);
    setDuelOverFlag(false);
    setGameState('TITLE_MENU');
  }, []);

  const startArenaMatch = useCallback(
    (mode: GameMode, arenaIdx: number, keepScore = false) => {
      const engine = engineRef.current;
      engine.setOnlineMode(false);
      engine.keys.clear();
      engine.mouseLeftDown = false;
      engine.touchMoveX = 0;
      engine.touchMoveY = 0;
      engine.touchAimAngle = null;
      engine.touchAttackHold = false;
      setShowClearForge(false);
      setShowPauseControls(false);
      setDuelOverFlag(false);
      engine.startMatch(
        mode,
        arenaIdx,
        keepScore,
        savedRef.current.upgrades,
        savedRef.current.gold,
        savedRef.current.controls
      );
      setHud(engine.getHudSnapshot());
      setGameState('PLAYING');
    },
    []
  );

  const handleNextArena = useCallback(() => {
    if (isOnlineRef.current) {
      onlineClientRef.current.nextArena();
      return;
    }
    const nextIdx = engineRef.current.arena.index + 1;
    if (nextIdx < ARENAS.length) {
      startArenaMatch(engineRef.current.mode, nextIdx, true);
    }
  }, [startArenaMatch]);

  const handleTriggerAttack = useCallback((idx: AttackIndex, playerNum: 1 | 2 = 1) => {
    if (stateRef.current !== 'PLAYING') return;
    if (isOnlineRef.current) {
      onlineClientRef.current.sendAttack(idx);
      return;
    }
    engineRef.current.triggerAttack(idx, playerNum);
  }, []);

  const handleMobileMove = useCallback((mx: number, my: number) => {
    engineRef.current.touchMoveX = mx;
    engineRef.current.touchMoveY = my;
  }, []);

  const handleMobileAim = useCallback((ang: number | null) => {
    engineRef.current.touchAimAngle = ang;
  }, []);

  const handleMobileSwordHold = useCallback((holding: boolean) => {
    engineRef.current.touchAttackHold = holding;
  }, []);

  const handleTriggerP1 = useCallback(
    (idx: AttackIndex) => handleTriggerAttack(idx, 1),
    [handleTriggerAttack]
  );
  const handleTriggerP2 = useCallback(
    (idx: AttackIndex) => handleTriggerAttack(idx, 2),
    [handleTriggerAttack]
  );
  const handleTriggerLocal = useCallback(
    (idx: AttackIndex) => handleTriggerAttack(idx, onlinePlayerNumRef.current ?? 1),
    [handleTriggerAttack]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (stateRef.current === 'TITLE_MENU') return;

      if (e.code === 'Escape') {
        if (stateRef.current === 'PLAYING') {
          engineRef.current.keys.clear();
          engineRef.current.mouseLeftDown = false;
          setShowPauseControls(false);
          setGameState('PAUSED');
        } else if (stateRef.current === 'PAUSED') {
          setShowPauseControls(false);
          setGameState('PLAYING');
        }
        return;
      }

      if (stateRef.current !== 'PLAYING') return;

      if (
        e.code === 'Space' ||
        e.code.startsWith('Arrow') ||
        e.code === 'Slash' ||
        e.code === 'Enter'
      ) {
        e.preventDefault();
      }

      const engine = engineRef.current;
      engine.keys.add(e.code);

      if (e.repeat) return;

      if (isOnlineRef.current) {
        const atkIdx = SOLO_KEY_TO_ATTACK[e.code];
        if (atkIdx !== undefined) {
          onlineClientRef.current.sendAttack(atkIdx);
        }
        return;
      }

      if (engine.mode === 'solo') {
        const atkIdx = SOLO_KEY_TO_ATTACK[e.code];
        if (atkIdx !== undefined) {
          engine.triggerAttack(atkIdx, 1);
        }
      } else {
        const ctrl = savedRef.current.controls;
        const p1Idx = ctrl.p1.attacks.indexOf(e.code);
        if (p1Idx !== -1) {
          engine.triggerAttack(p1Idx as AttackIndex, 1);
        }
        const p2Idx = ctrl.p2.attacks.indexOf(e.code);
        if (p2Idx !== -1) {
          engine.triggerAttack(p2Idx as AttackIndex, 2);
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      engineRef.current.keys.delete(e.code);
    };

    const onBlur = () => {
      engineRef.current.keys.clear();
      engineRef.current.mouseLeftDown = false;
      engineRef.current.touchMoveX = 0;
      engineRef.current.touchMoveY = 0;
      engineRef.current.touchAttackHold = false;
      engineRef.current.touchAimAngle = null;
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, []);

  useEffect(() => {
    if (gameState === 'TITLE_MENU') return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    let rafId = 0;
    let lastTime = performance.now();
    let hudAccumulator = 0;
    let netInputAccumulator = 0;
    let viewW = window.innerWidth;
    let viewH = window.innerHeight;

    let orientTimer: ReturnType<typeof setTimeout> | null = null;
    const resize = () => {
      const maxDpr = touchControlsRef.current ? 1.5 : 1.75;
      const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
      const rect = canvas.getBoundingClientRect();
      viewW = rect.width || window.innerWidth;
      viewH = rect.height || window.innerHeight;
      canvas.width = Math.max(1, Math.floor(viewW * dpr));
      canvas.height = Math.max(1, Math.floor(viewH * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    const handleOrientationResize = () => {
      resize();
      if (orientTimer) clearTimeout(orientTimer);
      orientTimer = setTimeout(resize, 120);
    };

    resize();
    window.addEventListener('resize', resize);
    window.addEventListener('orientationchange', handleOrientationResize);

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const engine = engineRef.current;

      if (isOnlineRef.current) {
        const snap = onlineSnapshotRef.current;
        if (snap) {
          const arena = ARENAS[snap.arenaIndex] ?? ARENAS[0];
          const pNum = onlinePlayerNumRef.current === 2 ? 2 : 1;
          const me = pNum === 2 ? snap.p2 : snap.p1;
          const useTouch = touchControlsRef.current;
          const onlineZoom =
            useTouch || viewW < 900 || viewH < 560
              ? Math.max(0.55, Math.min(1, Math.min(viewW / 920, viewH / 560)))
              : 1;
          const worldW = viewW / onlineZoom;
          const worldH = viewH / onlineZoom;

          const lerp = 1 - Math.pow(0.001, dt);
          const targetCamX = Math.max(
            0,
            Math.min(Math.max(0, arena.width - worldW), me.x - worldW / 2)
          );
          const targetCamY = Math.max(
            0,
            Math.min(Math.max(0, arena.height - worldH), me.y - worldH / 2)
          );
          onlineCamRef.current.x += (targetCamX - onlineCamRef.current.x) * lerp;
          onlineCamRef.current.y += (targetCamY - onlineCamRef.current.y) * lerp;

          let mx = 0;
          let my = 0;
          if (engine.keys.has('KeyW') || engine.keys.has('ArrowUp')) my -= 1;
          if (engine.keys.has('KeyS') || engine.keys.has('ArrowDown')) my += 1;
          if (engine.keys.has('KeyA') || engine.keys.has('ArrowLeft')) mx -= 1;
          if (engine.keys.has('KeyD') || engine.keys.has('ArrowRight')) mx += 1;
          if (useTouch) {
            mx += engine.touchMoveX;
            my += engine.touchMoveY;
          }
          const mLen = Math.hypot(mx, my);
          if (mLen > 1) {
            mx /= mLen;
            my /= mLen;
          }

          let mouseWorldX = engine.mouseScreenX / onlineZoom + onlineCamRef.current.x;
          let mouseWorldY = engine.mouseScreenY / onlineZoom + onlineCamRef.current.y;
          let aimAngle = Math.atan2(mouseWorldY - me.y, mouseWorldX - me.x);

          if (useTouch) {
            if (engine.touchAimAngle !== null) {
              aimAngle = engine.touchAimAngle;
            } else {
              let bestDist = 620;
              let foundAngle: number | null = null;
              for (const e of snap.enemies) {
                if (e.hp <= 0) continue;
                const d = Math.hypot(e.x - me.x, e.y - me.y);
                if (d < bestDist) {
                  bestDist = d;
                  foundAngle = Math.atan2(e.y - me.y, e.x - me.x);
                }
              }
              if (foundAngle === null && snap.mode === 'duel') {
                const rival = pNum === 2 ? snap.p1 : snap.p2;
                if (rival.alive) {
                  const d = Math.hypot(rival.x - me.x, rival.y - me.y);
                  if (d < 850) {
                    foundAngle = Math.atan2(rival.y - me.y, rival.x - me.x);
                  }
                }
              }
              if (foundAngle !== null) {
                aimAngle = foundAngle;
              } else if (mLen > 0.15) {
                aimAngle = Math.atan2(my, mx);
              } else {
                aimAngle = me.angle;
              }
            }
            const aimDist = 220;
            mouseWorldX = me.x + Math.cos(aimAngle) * aimDist;
            mouseWorldY = me.y + Math.sin(aimAngle) * aimDist;
          }

          if (stateRef.current === 'PLAYING') {
            netInputAccumulator += dt;
            if (netInputAccumulator >= 1 / 30) {
              netInputAccumulator = 0;
              onlineClientRef.current.sendInput({
                mx,
                my,
                aimAngle,
                mouseWorldX,
                mouseWorldY,
                mouseLeftDown: engine.mouseLeftDown || (useTouch && engine.touchAttackHold),
              });
            }
          }

          const pts = onlineParticlesRef.current;
          for (let i = pts.length - 1; i >= 0; i--) {
            const pt = pts[i];
            pt.x += pt.vx * dt;
            pt.y += pt.vy * dt;
            pt.vx *= 0.92;
            pt.vy *= 0.92;
            pt.life -= dt;
            if (pt.life <= 0) pts.splice(i, 1);
          }

          renderGame(ctx, viewW, viewH, {
            mode: snap.mode,
            arena,
            player: snap.p1,
            player2: snap.p2,
            p1KeyboardAim: useTouch && engine.touchAimAngle === null,
            localPlayerNum: pNum,
            isOnline: true,
            enemies: snap.enemies,
            projectiles: snap.projectiles,
            zones: snap.zones,
            slashes: snap.slashes,
            particles: pts,
            floatingTexts: snap.floatingTexts,
            pickups: snap.pickups,
            camX: onlineCamRef.current.x,
            camY: onlineCamRef.current.y,
            camZoom: onlineZoom,
            mouseWorldX,
            mouseWorldY,
            time: snap.time,
          });
        }

        rafId = requestAnimationFrame(frame);
        return;
      }

      if (stateRef.current === 'PLAYING') {
        const result = engine.update(dt, viewW, viewH);
        if (result === 'ARENA_CLEAR') {
          persistRunStats(engine.score, engine.kills, engine.arena.index + 1, engine.totalGold);
          setHud(engine.getHudSnapshot());
          setGameState('ARENA_CLEAR');
        } else if (result === 'VICTORY') {
          persistRunStats(engine.score, engine.kills, ARENAS.length, engine.totalGold);
          setHud(engine.getHudSnapshot());
          setGameState('VICTORY');
        } else if (result === 'DUEL_OVER') {
          const snapHud = engine.getHudSnapshot();
          persistRunStats(
            engine.score,
            engine.kills,
            engine.arena.index,
            engine.totalGold,
            snapHud.duelWinner === 1
          );
          setHud(snapHud);
          setDuelOverFlag(true);
          setGameState('VICTORY');
        } else if (result === 'GAME_OVER') {
          persistRunStats(engine.score, engine.kills, engine.arena.index, engine.totalGold);
          setHud(engine.getHudSnapshot());
          setGameState('GAME_OVER');
        } else {
          hudAccumulator += dt;
          if (hudAccumulator >= 0.095) {
            hudAccumulator = 0;
            setHud(engine.getHudSnapshot());
          }
        }
      }

      renderGame(ctx, viewW, viewH, engine.getRenderState());
      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(rafId);
      if (orientTimer) clearTimeout(orientTimer);
      window.removeEventListener('resize', resize);
      window.removeEventListener('orientationchange', handleOrientationResize);
    };
  }, [gameState, persistRunStats]);

  const inviteOverlay = (
    <>
      {inviteToast && (
        <div className="fixed bottom-16 left-3 right-3 z-50 flex items-center justify-between gap-3 rounded-xl border border-white/15 bg-[#151B25]/95 px-4 py-3 text-xs font-medium text-slate-100 shadow-2xl sm:bottom-5 sm:left-auto sm:right-5 sm:max-w-sm">
          <span className={inviteToast.tone === 'warn' ? 'text-amber-300' : 'text-emerald-300'}>
            {inviteToast.text}
          </span>
          <button
            type="button"
            onClick={() => setInviteToast(null)}
            aria-label="Закрити сповіщення"
            className="shrink-0 text-slate-400 transition-colors hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {pendingInvite && (() => {
        const invArena = ARENAS[pendingInvite.arenaIndex] ?? ARENAS[0];
        return (
          <div className="fixed left-3 right-3 top-3 z-50 rounded-xl border border-amber-400/50 bg-[#141A24]/95 p-4 shadow-2xl sm:left-auto sm:right-5 sm:top-5 sm:w-full sm:max-w-sm">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-amber-400/35 bg-[#1E2636] shrink-0">
                  {pendingInvite.mode === 'duel' ? (
                    <Swords className="h-4 w-4 text-rose-400" />
                  ) : (
                    <Users className="h-4 w-4 text-sky-400" />
                  )}
                </div>
                <div>
                  <div className="text-xs font-semibold text-amber-300">
                    Запрошення у бій · Кімната {pendingInvite.roomCode}
                  </div>
                  <div className="text-sm font-bold text-slate-100">
                    {pendingInvite.fromName} кличе тебе!
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={handleDeclineInvite}
                aria-label="Відхилити"
                className="text-slate-400 transition-colors hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-2.5 text-xs text-slate-300">
              Режим: <span className="font-semibold text-slate-100">
                {pendingInvite.mode === 'duel' ? 'Дуель 1 на 1' : 'Кооператив'}
              </span> · Арена: <span className="text-slate-100">{invArena.name}</span>
            </div>

            <div className="mt-3.5 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={handleDeclineInvite}
                className="rounded-lg border border-white/15 bg-[#1B2331] px-3.5 py-2 text-xs font-semibold text-slate-300 transition-colors hover:bg-[#242F42] whitespace-nowrap"
              >
                Відхилити
              </button>
              <button
                type="button"
                onClick={handleAcceptInvite}
                className="rounded-lg bg-amber-500 px-4 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-amber-400 whitespace-nowrap"
              >
                Прийняти і зайти
              </button>
            </div>
          </div>
        );
      })()}
    </>
  );

  if (gameState === 'TITLE_MENU') {
    return (
      <div className="relative h-full w-full">
        <TitleScreen
          selectedMode={selectedMode}
          onSelectMode={setSelectedMode}
          selectedArena={selectedArena}
          onSelectArena={setSelectedArena}
          onStartGame={() => startArenaMatch(selectedMode, selectedArena, false)}
          saved={saved}
          onToggleMute={handleToggleMute}
          onUpgradeAttack={handleUpgradeAttack}
          onUpgradePassive={handleUpgradePassive}
          onResetUpgrades={handleResetUpgrades}
          onUpdateControls={handleUpdateControls}
          onlineRoom={onlineRoom}
          onlinePlayerNum={onlinePlayerNum}
          onlineConnected={onlineConnected}
          onlineError={onlineError}
          initialJoinCode={initialJoinCode}
          playerName={playerName}
          onChangePlayerName={handleChangePlayerName}
          onCreateOnlineRoom={handleCreateOnlineRoom}
          onJoinOnlineRoom={handleJoinOnlineRoom}
          onUpdateOnlineConfig={(mode, idx) => onlineClientRef.current.updateConfig(mode, idx)}
          onStartOnlineMatch={() => onlineClientRef.current.startMatch()}
          onLeaveOnlineRoom={handleLeaveOnlineRoom}
          leaderboard={leaderboard}
          leaderboardLoading={leaderboardLoading}
          leaderboardError={leaderboardError}
          onlinePlayers={onlinePlayers}
          authUid={authUser?.uid ?? null}
          authEmail={authUser?.email ?? null}
          localPlayerId={localPlayerId}
          onSignInGoogle={handleSignInGoogle}
          onSignOut={handleSignOut}
          onRefreshLeaderboard={refreshLeaderboard}
          onInvitePlayer={handleInvitePlayer}
          isMobileMode={mobileLayout.isMobileMode}
          isLandscapePhone={mobileLayout.isLandscapePhone}
        />
        {inviteOverlay}
      </div>
    );
  }

  const p1HpPct = hud ? Math.max(0, Math.min(100, (hud.p1.hp / hud.p1.maxHp) * 100)) : 100;
  const p1StamPct = hud
    ? Math.max(0, Math.min(100, (hud.p1.stamina / hud.p1.maxStamina) * 100))
    : 100;
  const p2HpPct = hud?.p2
    ? Math.max(0, Math.min(100, (hud.p2.hp / hud.p2.maxHp) * 100))
    : 100;
  const p2StamPct = hud?.p2
    ? Math.max(0, Math.min(100, (hud.p2.stamina / hud.p2.maxStamina) * 100))
    : 100;

  const isTwoPlayer = hud !== null && hud.mode !== 'solo' && hud.p2 !== null;
  const p1UsesMouse = isOnlineMatch || !isTwoPlayer || saved.controls.p1AimMode === 'mouse';
  const myOnlineHud = isOnlineMatch && hud ? (onlinePlayerNum === 2 && hud.p2 ? hud.p2 : hud.p1) : null;
  const p1Label = isOnlineMatch && onlineRoom ? `${onlineRoom.hostName} (Г1)` : 'Гравець 1 (Золотий)';
  const p2Label = isOnlineMatch && onlineRoom ? `${onlineRoom.guestName} (Г2)` : 'Гравець 2 (Лазурний)';

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#0A0D12] select-none">
      <canvas
        ref={canvasRef}
        onContextMenu={(e) => e.preventDefault()}
        onMouseMove={(e) => {
          if (touchControlsEnabled) return;
          const rect = e.currentTarget.getBoundingClientRect();
          engineRef.current.mouseScreenX = e.clientX - rect.left;
          engineRef.current.mouseScreenY = e.clientY - rect.top;
        }}
        onMouseDown={(e) => {
          if (touchControlsEnabled) return;
          if (stateRef.current !== 'PLAYING' || !p1UsesMouse) return;
          const rect = e.currentTarget.getBoundingClientRect();
          engineRef.current.mouseScreenX = e.clientX - rect.left;
          engineRef.current.mouseScreenY = e.clientY - rect.top;

          if (isOnlineRef.current) {
            const snap = onlineSnapshotRef.current;
            if (snap) {
              const pNum = onlinePlayerNumRef.current === 2 ? 2 : 1;
              const me = pNum === 2 ? snap.p2 : snap.p1;
              const mouseWorldX = engineRef.current.mouseScreenX + onlineCamRef.current.x;
              const mouseWorldY = engineRef.current.mouseScreenY + onlineCamRef.current.y;
              const aimAngle = Math.atan2(mouseWorldY - me.y, mouseWorldX - me.x);
              if (e.button === 0) engineRef.current.mouseLeftDown = true;
              onlineClientRef.current.sendInput({
                mx: 0,
                my: 0,
                aimAngle,
                mouseWorldX,
                mouseWorldY,
                mouseLeftDown: e.button === 0 ? true : engineRef.current.mouseLeftDown,
              });
            }
            if (e.button === 0) onlineClientRef.current.sendAttack(0);
            else if (e.button === 2) onlineClientRef.current.sendAttack(1);
            return;
          }

          engineRef.current.mouseWorldX =
            engineRef.current.mouseScreenX / engineRef.current.camZoom + engineRef.current.camX;
          engineRef.current.mouseWorldY =
            engineRef.current.mouseScreenY / engineRef.current.camZoom + engineRef.current.camY;

          if (e.button === 0) {
            engineRef.current.mouseLeftDown = true;
            engineRef.current.triggerAttack(0, 1);
          } else if (e.button === 2) {
            engineRef.current.triggerAttack(1, 1);
          }
        }}
        onMouseUp={(e) => {
          if (e.button === 0) {
            engineRef.current.mouseLeftDown = false;
          }
        }}
        className={`block h-full w-full touch-none ${
          !touchControlsEnabled && p1UsesMouse ? 'cursor-crosshair' : 'cursor-default'
        }`}
      />

      {/* Top HUD */}
      {hud && (
        <>
          {/* Compact Mobile HUD (Portrait & Landscape phones) */}
          <header className="pointer-events-none fixed inset-x-0 top-0 z-20 flex items-start justify-between gap-2 px-2.5 pt-2 md:hidden">
            {/* Compact Player Bars */}
            <div className="pointer-events-auto flex w-[138px] shrink-0 flex-col gap-1 rounded-xl border border-white/10 bg-[#11161F]/95 p-2 shadow-xl">
              <div className="flex items-center justify-between text-[10px] font-mono-tabular">
                <span className="font-semibold text-rose-300">
                  HP {hud.p1.hp}/{hud.p1.maxHp}
                </span>
                <span className="text-amber-300">{hud.p1.stamina}</span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full bg-rose-500 transition-[width] duration-100"
                  style={{ width: `${p1HpPct}%` }}
                />
              </div>
              <div className="h-1 w-full overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full bg-amber-400 transition-[width] duration-75"
                  style={{ width: `${p1StamPct}%` }}
                />
              </div>
              {isTwoPlayer && hud.p2 && (
                <div className="mt-0.5 flex items-center gap-1.5">
                  <span className="text-[9px] font-semibold text-sky-300">Г2</span>
                  <div className="h-1 flex-1 overflow-hidden rounded-full bg-slate-800">
                    <div
                      className="h-full bg-sky-400 transition-[width] duration-100"
                      style={{ width: `${p2HpPct}%` }}
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Compact Arena / Wave / Score */}
            <div className="flex min-w-0 flex-col items-center rounded-xl border border-white/10 bg-[#11161F]/95 px-2.5 py-1.5 shadow-xl">
              <span className="max-w-[140px] truncate font-display text-xs font-bold text-slate-100">
                {hud.arenaIndex + 1}/{ARENAS.length} · {hud.arenaName}
              </span>
              {hud.mode === 'duel' ? (
                <div className="flex items-center gap-1.5 text-[10px] font-mono-tabular">
                  <span className="font-semibold text-amber-300">{hud.duelScoreP1}</span>
                  <span className="text-slate-400">
                    Р{hud.duelRound}/{hud.duelMaxRounds}
                  </span>
                  <span className="font-semibold text-sky-300">{hud.duelScoreP2}</span>
                </div>
              ) : (
                <div className="flex items-center gap-1.5 text-[10px] font-mono-tabular text-slate-300">
                  <span>
                    Хв {hud.waveIndex + 1}/{hud.totalWaves}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>Вор: {hud.enemiesRemaining}</span>
                  <span aria-hidden="true">·</span>
                  <span className="text-yellow-300">{hud.gold}з</span>
                </div>
              )}
            </div>

            {/* Compact Utility Controls */}
            <div className="pointer-events-auto flex shrink-0 items-center gap-1.5 rounded-xl border border-white/10 bg-[#11161F]/95 p-1.5 shadow-xl">
              <button
                type="button"
                onClick={handleToggleMute}
                aria-label={saved.muted ? 'Увімкнути звук' : 'Вимкнути звук'}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-[#1A212E] text-slate-200"
              >
                {saved.muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowPauseControls(false);
                  setGameState((prev) => (prev === 'PLAYING' ? 'PAUSED' : 'PLAYING'));
                }}
                aria-label={isOnlineMatch ? 'Меню' : 'Пауза'}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-[#1A212E] text-slate-200"
              >
                {gameState === 'PAUSED' ? (
                  <Play className="h-3.5 w-3.5" />
                ) : (
                  <Pause className="h-3.5 w-3.5" />
                )}
              </button>
            </div>
          </header>

          {/* Desktop HUD */}
          <header className="pointer-events-none fixed inset-x-0 top-0 z-20 hidden items-start justify-between gap-4 px-5 pt-4 md:flex">
            {/* Player 1 Bars */}
            <div className="pointer-events-auto flex w-64 flex-col gap-1.5 rounded-xl border border-white/10 bg-[#11161F]/95 p-3 shadow-xl">
              {isTwoPlayer && (
                <div className="flex items-center justify-between text-[11px] font-semibold text-amber-300">
                  <span className="truncate">{p1Label}</span>
                  {!hud.p1.alive && <span className="text-rose-400">Повалений</span>}
                </div>
              )}
              <div>
                <div className="flex items-center justify-between text-xs font-medium">
                  <span className="text-slate-200">Здоров’я</span>
                  <span className="font-mono-tabular text-rose-300">
                    {hud.p1.hp} / {hud.p1.maxHp}
                  </span>
                </div>
                <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="h-full bg-rose-500 transition-[width] duration-100"
                    style={{ width: `${p1HpPct}%` }}
                  />
                </div>
              </div>
              <div>
                <div className="flex items-center justify-between text-xs font-medium">
                  <span className="text-slate-200">Витривалість</span>
                  <span className="font-mono-tabular text-sky-300">
                    {hud.p1.stamina} / {hud.p1.maxStamina}
                  </span>
                </div>
                <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="h-full bg-amber-400 transition-[width] duration-75"
                    style={{ width: `${p1StamPct}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Center Mode / Arena / Score */}
            <div className="flex flex-col items-center rounded-xl border border-white/10 bg-[#11161F]/95 px-5 py-2.5 shadow-xl">
              <span className="font-display text-lg font-bold tracking-wide text-slate-100">
                {hud.arenaIndex + 1}/{ARENAS.length} · {hud.arenaName}
                {isOnlineMatch && onlineRoom ? ` · Кімната ${onlineRoom.code}` : ''}
              </span>
              {hud.mode === 'duel' ? (
                <div className="mt-0.5 flex items-center gap-3 text-xs font-mono-tabular">
                  <span className="text-amber-300 font-semibold">Г1: {hud.duelScoreP1}</span>
                  <span className="text-slate-400">
                    Раунд {hud.duelRound}/{hud.duelMaxRounds}
                  </span>
                  <span className="text-sky-300 font-semibold">Г2: {hud.duelScoreP2}</span>
                </div>
              ) : (
                <div className="mt-0.5 flex items-center gap-2.5 text-xs text-slate-300 font-mono-tabular">
                  <span>
                    {isOnlineMatch
                      ? 'Онлайн Кооператив'
                      : hud.mode === 'coop'
                        ? 'Кооператив'
                        : 'Соло'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    Хвиля {hud.waveIndex + 1}/{hud.totalWaves}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>Ворогів: {hud.enemiesRemaining}</span>
                </div>
              )}
            </div>

            {/* Right: Player 2 Bars (in 2P) + Utility Controls */}
            <div className="pointer-events-auto flex items-start gap-3">
              {isTwoPlayer && hud.p2 ? (
                <div className="flex w-64 flex-col gap-1.5 rounded-xl border border-white/10 bg-[#11161F]/95 p-3 shadow-xl">
                  <div className="flex items-center justify-between text-[11px] font-semibold text-sky-300">
                    <span className="truncate">{p2Label}</span>
                    {!hud.p2.alive && <span className="text-rose-400">Повалений</span>}
                  </div>
                  <div>
                    <div className="flex items-center justify-between text-xs font-medium">
                      <span className="text-slate-200">Здоров’я</span>
                      <span className="font-mono-tabular text-rose-300">
                        {hud.p2.hp} / {hud.p2.maxHp}
                      </span>
                    </div>
                    <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-slate-800">
                      <div
                        className="h-full bg-rose-500 transition-[width] duration-100"
                        style={{ width: `${p2HpPct}%` }}
                      />
                    </div>
                  </div>
                  <div>
                    <div className="flex items-center justify-between text-xs font-medium">
                      <span className="text-slate-200">Витривалість</span>
                      <span className="font-mono-tabular text-sky-300">
                        {hud.p2.stamina} / {hud.p2.maxStamina}
                      </span>
                    </div>
                    <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                      <div
                        className="h-full bg-sky-400 transition-[width] duration-75"
                        style={{ width: `${p2StamPct}%` }}
                      />
                    </div>
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-4 rounded-xl border border-white/10 bg-[#11161F]/95 px-4 py-2.5 text-right font-mono-tabular shadow-xl">
                  <div>
                    <div className="text-[11px] text-slate-400">Золото</div>
                    <div className="text-sm font-semibold text-yellow-300">{hud.gold}</div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-400">Рахунок</div>
                    <div className="text-sm font-semibold text-amber-300">{hud.score}</div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-400">Вбито</div>
                    <div className="text-sm font-semibold text-slate-100">{hud.kills}</div>
                  </div>
                </div>
              )}

              <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-[#11161F]/95 p-2 shadow-xl">
                <button
                  type="button"
                  onClick={handleToggleMute}
                  aria-label={saved.muted ? 'Увімкнути звук' : 'Вимкнути звук'}
                  className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-[#1A212E] text-slate-200 transition-colors hover:bg-[#232D3F]"
                >
                  {saved.muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShowPauseControls(false);
                    setGameState((prev) => (prev === 'PLAYING' ? 'PAUSED' : 'PLAYING'));
                  }}
                  aria-label={isOnlineMatch ? 'Меню' : 'Пауза'}
                  className="flex h-9 items-center gap-1.5 rounded-lg border border-white/10 bg-[#1A212E] px-3 text-xs font-medium text-slate-200 transition-colors hover:bg-[#232D3F] whitespace-nowrap shrink-0"
                >
                  {gameState === 'PAUSED' ? (
                    <>
                      <Play className="h-3.5 w-3.5" />
                      <span>Далі</span>
                    </>
                  ) : (
                    <>
                      <Pause className="h-3.5 w-3.5" />
                      <span>{isOnlineMatch ? 'Меню' : 'Пауза'}</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </header>
        </>
      )}

      {hud && hud.waveBannerTimer > 0 && gameState === 'PLAYING' && (
        <div className="pointer-events-none fixed inset-x-0 top-16 z-20 flex justify-center md:top-24">
          <div className="rounded-lg border border-amber-400/30 bg-[#11161F]/95 px-4 py-1.5 shadow-xl md:px-6 md:py-2">
            <span className="font-display text-lg font-bold text-amber-300 md:text-2xl">
              {hud.waveBannerText}
            </span>
          </div>
        </div>
      )}

      {/* Bottom Controls: Mobile Touch Pad vs Desktop Skill Bar(s) */}
      {hud && touchControlsEnabled && gameState === 'PLAYING' && (
        <MobileControls
          cooldowns={isOnlineMatch && myOnlineHud ? myOnlineHud.cooldowns : hud.p1.cooldowns}
          stamina={isOnlineMatch && myOnlineHud ? myOnlineHud.stamina : hud.p1.stamina}
          attackLevels={hud.mode === 'duel' ? duelAttackLevels : saved.upgrades.attackLevels}
          lastUsedAttack={
            isOnlineMatch && myOnlineHud ? myOnlineHud.lastUsedAttack : hud.p1.lastUsedAttack
          }
          onMoveChange={handleMobileMove}
          onAimChange={handleMobileAim}
          onSwordHoldChange={handleMobileSwordHold}
          onTriggerAttack={handleTriggerLocal}
          isLandscape={!mobileLayout.isPortrait}
        />
      )}

      {hud && !touchControlsEnabled && (
        <div className="pointer-events-none fixed inset-x-0 bottom-3 z-20 flex flex-wrap items-end justify-center gap-3 px-4">
          {isOnlineMatch && myOnlineHud ? (
            <SkillBar
              cooldowns={myOnlineHud.cooldowns}
              stamina={myOnlineHud.stamina}
              attackLevels={hud.mode === 'duel' ? duelAttackLevels : saved.upgrades.attackLevels}
              lastUsedAttack={myOnlineHud.lastUsedAttack}
              onTriggerAttack={handleTriggerLocal}
              playerBadge={onlinePlayerNum === 2 ? 'Г2' : 'Г1'}
            />
          ) : isTwoPlayer && hud.p2 ? (
            <>
              <SkillBar
                cooldowns={hud.p1.cooldowns}
                stamina={hud.p1.stamina}
                attackLevels={hud.mode === 'duel' ? duelAttackLevels : saved.upgrades.attackLevels}
                lastUsedAttack={hud.p1.lastUsedAttack}
                onTriggerAttack={handleTriggerP1}
                customKeyCodes={saved.controls.p1.attacks}
                compact
                playerBadge="Г1"
              />
              <SkillBar
                cooldowns={hud.p2.cooldowns}
                stamina={hud.p2.stamina}
                attackLevels={hud.mode === 'duel' ? duelAttackLevels : saved.upgrades.attackLevels}
                lastUsedAttack={hud.p2.lastUsedAttack}
                onTriggerAttack={handleTriggerP2}
                customKeyCodes={saved.controls.p2.attacks}
                compact
                playerBadge="Г2"
              />
            </>
          ) : (
            <SkillBar
              cooldowns={hud.p1.cooldowns}
              stamina={hud.p1.stamina}
              attackLevels={saved.upgrades.attackLevels}
              lastUsedAttack={hud.p1.lastUsedAttack}
              onTriggerAttack={handleTriggerP1}
            />
          )}
        </div>
      )}

      {/* Modals */}
      {(gameState === 'PAUSED' ||
        gameState === 'ARENA_CLEAR' ||
        gameState === 'GAME_OVER' ||
        gameState === 'VICTORY') &&
        hud && (
          <div className="fixed inset-0 z-30 flex items-center justify-center overflow-y-auto bg-[#090C10]/85 p-4">
            {showClearForge && gameState === 'ARENA_CLEAR' && !isOnlineMatch ? (
              <div className="my-auto w-full max-w-6xl">
                <UpgradeForge
                  gold={saved.gold}
                  upgrades={saved.upgrades}
                  onUpgradeAttack={handleUpgradeAttack}
                  onUpgradePassive={handleUpgradePassive}
                  onResetUpgrades={handleResetUpgrades}
                  onClose={() => setShowClearForge(false)}
                  closeLabel="Готово"
                />
              </div>
            ) : showPauseControls && gameState === 'PAUSED' && !isOnlineMatch ? (
              <div className="my-auto w-full max-w-5xl">
                <ControlsCustomizer
                  controls={saved.controls}
                  onChange={handleUpdateControls}
                  onClose={() => setShowPauseControls(false)}
                  closeLabel="Повернутися до паузи"
                />
              </div>
            ) : (
              <div className="max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-xl border border-white/10 bg-[#151B25] p-5 shadow-2xl sm:p-6">
                <h2 className="font-display text-2xl font-bold text-slate-50 sm:text-3xl">
                  {gameState === 'PAUSED' && (isOnlineMatch ? 'Онлайн-бій триває' : 'Пауза бою')}
                  {gameState === 'ARENA_CLEAR' && `Арену «${hud.arenaName}» пройдено!`}
                  {gameState === 'GAME_OVER' &&
                    (hud.mode === 'coop' ? 'Обидва лицарі загинули' : 'Лицар загинув на арені')}
                  {gameState === 'VICTORY' &&
                    (duelOverFlag
                      ? `Переміг Гравець ${hud.duelWinner}!`
                      : 'Перемога в усіх 8 аренах!')}
                </h2>

                <p className="mt-2 text-sm text-slate-300">
                  {gameState === 'PAUSED' &&
                    (isOnlineMatch
                      ? 'В онлайн-матчі арена не ставиться на паузу. Повертайся в бій або покинь кімнату.'
                      : 'Перепочинь, налаштуй клавіші керування або повертайся до бою.')}
                  {gameState === 'ARENA_CLEAR' &&
                    (isOnlineMatch
                      ? 'Усі хвилі ворогів розбито! Золото зараховано до твого профілю.'
                      : 'Усі хвилі ворогів розбито. Витрать золото у кузні або переходь до наступної арени.')}
                  {gameState === 'GAME_OVER' &&
                    'Зібране золото збереглося — заглянь у кузню прокачки, щоб підсилити атаки й броню.'}
                  {gameState === 'VICTORY' &&
                    (duelOverFlag
                      ? `Рахунок дуелі ${hud.duelScoreP1} : ${hud.duelScoreP2}. Можна почати реванш або вийти в меню.`
                      : 'Усі вісім арен підкорено, а темний орден лицарів розгромлено!')}
                </p>

                <div className="mt-5 grid grid-cols-3 gap-3 border-y border-white/10 py-4 text-center font-mono-tabular">
                  {duelOverFlag ? (
                    <>
                      <div>
                        <div className="text-xs text-slate-400">Гравець 1</div>
                        <div className="mt-1 text-lg font-semibold text-amber-300">
                          {hud.duelScoreP1}
                        </div>
                      </div>
                      <div>
                        <div className="text-xs text-slate-400">Гравець 2</div>
                        <div className="mt-1 text-lg font-semibold text-sky-300">
                          {hud.duelScoreP2}
                        </div>
                      </div>
                      <div>
                        <div className="text-xs text-slate-400">Золото</div>
                        <div className="mt-1 text-lg font-semibold text-yellow-300">
                          +{hud.runGold}
                        </div>
                      </div>
                    </>
                  ) : (
                    <>
                      <div>
                        <div className="text-xs text-slate-400">Рахунок</div>
                        <div className="mt-1 text-lg font-semibold text-amber-300">{hud.score}</div>
                      </div>
                      <div>
                        <div className="text-xs text-slate-400">Золото (+за бій)</div>
                        <div className="mt-1 text-lg font-semibold text-yellow-300">
                          {saved.gold}{' '}
                          <span className="text-xs text-emerald-400">(+{hud.runGold})</span>
                        </div>
                      </div>
                      <div>
                        <div className="text-xs text-slate-400">Знищено</div>
                        <div className="mt-1 text-lg font-semibold text-slate-100">{hud.kills}</div>
                      </div>
                    </>
                  )}
                </div>

                <div className="mt-6 flex flex-wrap items-center justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      if (isOnlineMatch) {
                        handleLeaveOnlineRoom();
                        return;
                      }
                      if (gameState === 'PAUSED') {
                        persistRunStats(
                          hud.score,
                          hud.kills,
                          hud.arenaIndex,
                          engineRef.current.totalGold
                        );
                      }
                      setGameState('TITLE_MENU');
                    }}
                    className="flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#1D2534] px-4 py-2.5 text-sm font-medium text-slate-200 transition-colors hover:bg-[#273246] whitespace-nowrap shrink-0"
                  >
                    {isOnlineMatch && <LogOut className="h-4 w-4" />}
                    <span>{isOnlineMatch ? 'Вийти з кімнати' : 'Головне меню'}</span>
                  </button>

                  {gameState === 'PAUSED' && (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          setTouchControlsOverride((prev) =>
                            prev === null ? !mobileLayout.isMobileMode : !prev
                          )
                        }
                        className="flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#1D2534] px-3.5 py-2.5 text-sm font-medium text-slate-200 transition-colors hover:bg-[#273246] whitespace-nowrap shrink-0"
                      >
                        <Smartphone className="h-4 w-4 text-amber-300" />
                        <span>{touchControlsEnabled ? 'Сенсор: Увімк.' : 'Сенсор: Вимк.'}</span>
                      </button>
                      {isTwoPlayer && !isOnlineMatch && !touchControlsEnabled && (
                        <button
                          type="button"
                          onClick={() => setShowPauseControls(true)}
                          className="flex items-center gap-1.5 rounded-lg border border-sky-400/35 bg-[#1D2534] px-3.5 py-2.5 text-sm font-medium text-sky-300 transition-colors hover:bg-[#273246] whitespace-nowrap shrink-0"
                        >
                          <Keyboard className="h-4 w-4" />
                          <span>Клавіші 2П</span>
                        </button>
                      )}
                      {!isOnlineMatch && (
                        <button
                          type="button"
                          onClick={() => startArenaMatch(hud.mode, hud.arenaIndex, false)}
                          className="flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#1D2534] px-4 py-2.5 text-sm font-medium text-slate-200 transition-colors hover:bg-[#273246] whitespace-nowrap shrink-0"
                        >
                          <RotateCcw className="h-4 w-4" />
                          <span>Заново</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setGameState('PLAYING')}
                        className="rounded-lg bg-amber-500 px-5 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-amber-400 whitespace-nowrap shrink-0"
                      >
                        Продовжити
                      </button>
                    </>
                  )}

                  {gameState === 'ARENA_CLEAR' && (
                    <>
                      {!isOnlineMatch && (
                        <button
                          type="button"
                          onClick={() => setShowClearForge(true)}
                          className="rounded-lg border border-amber-400/40 bg-[#1D2534] px-4 py-2.5 text-sm font-semibold text-amber-300 transition-colors hover:bg-[#273246] whitespace-nowrap shrink-0"
                        >
                          Прокачати навички ({saved.gold})
                        </button>
                      )}
                      {(!isOnlineMatch || onlinePlayerNum === 1) ? (
                        <button
                          type="button"
                          onClick={handleNextArena}
                          className="rounded-lg bg-amber-500 px-5 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-amber-400 whitespace-nowrap shrink-0"
                        >
                          Наступна арена
                        </button>
                      ) : (
                        <span className="text-xs font-medium text-sky-300">
                          Очікуємо переходу хоста...
                        </span>
                      )}
                    </>
                  )}

                  {(gameState === 'GAME_OVER' || gameState === 'VICTORY') && (
                    <button
                      type="button"
                      onClick={() => {
                        if (isOnlineMatch) {
                          onlineClientRef.current.rematch();
                          return;
                        }
                        startArenaMatch(
                          hud.mode,
                          gameState === 'VICTORY' && !duelOverFlag ? 0 : hud.arenaIndex,
                          false
                        );
                      }}
                      className="rounded-lg bg-amber-500 px-5 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-amber-400 whitespace-nowrap shrink-0"
                    >
                      {duelOverFlag ? 'Реванш' : 'Грати знову'}
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

      {inviteOverlay}
    </div>
  );
}
