import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

export interface LeaderboardEntry {
  uid: string;
  displayName: string;
  bestScore: number;
  totalKills: number;
  highestArena: number;
  duelWins: number;
}

const googleProvider = new GoogleAuthProvider();

export function subscribeAuth(cb: (user: User | null) => void): () => void {
  return onAuthStateChanged(auth, cb);
}

export async function signInWithGoogle(): Promise<User | null> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function signOutPlayer(): Promise<void> {
  await signOut(auth);
}

function sanitizeDisplayName(name: string): string {
  const trimmed = name.trim().slice(0, 24);
  return trimmed.length > 0 ? trimmed : 'Лицар';
}

function clampInt(val: number, max: number): number {
  if (!Number.isFinite(val)) return 0;
  return Math.max(0, Math.min(max, Math.round(val)));
}

export async function syncLeaderboardStats(stats: {
  displayName: string;
  bestScore: number;
  totalKills: number;
  highestArena: number;
  duelWins: number;
}): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return;

  const docPath = `players/${user.uid}`;
  const docRef = doc(db, 'players', user.uid);

  let existingData: Partial<LeaderboardEntry> | null = null;
  try {
    const snap = await getDoc(docRef);
    if (snap.exists()) {
      existingData = snap.data() as Partial<LeaderboardEntry>;
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, docPath);
  }

  const nextDisplayName = sanitizeDisplayName(stats.displayName);
  const nextBestScore = Math.max(
    clampInt(stats.bestScore, 100000000),
    clampInt(existingData?.bestScore ?? 0, 100000000)
  );
  const nextTotalKills = Math.max(
    clampInt(stats.totalKills, 10000000),
    clampInt(existingData?.totalKills ?? 0, 10000000)
  );
  const nextHighestArena = Math.max(
    clampInt(stats.highestArena, 8),
    clampInt(existingData?.highestArena ?? 0, 8)
  );
  const nextDuelWins = Math.max(
    clampInt(stats.duelWins, 1000000),
    clampInt(existingData?.duelWins ?? 0, 1000000)
  );

  if (
    existingData &&
    existingData.displayName === nextDisplayName &&
    existingData.bestScore === nextBestScore &&
    existingData.totalKills === nextTotalKills &&
    existingData.highestArena === nextHighestArena &&
    existingData.duelWins === nextDuelWins
  ) {
    return;
  }

  const payload = {
    uid: user.uid,
    displayName: nextDisplayName,
    bestScore: nextBestScore,
    totalKills: nextTotalKills,
    highestArena: nextHighestArena,
    duelWins: nextDuelWins,
    isPublic: true,
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(docRef, payload, { merge: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, docPath);
  }
}

export async function fetchLeaderboard(maxRows = 100): Promise<LeaderboardEntry[]> {
  const path = 'players';
  try {
    const q = query(
      collection(db, path),
      where('isPublic', '==', true),
      limit(maxRows)
    );
    const snap = await getDocs(q);
    const list: LeaderboardEntry[] = [];
    snap.forEach((docSnap) => {
      const d = docSnap.data();
      list.push({
        uid: String(d.uid ?? docSnap.id),
        displayName: String(d.displayName ?? 'Лицар'),
        bestScore: Number(d.bestScore ?? 0),
        totalKills: Number(d.totalKills ?? 0),
        highestArena: Number(d.highestArena ?? 0),
        duelWins: Number(d.duelWins ?? 0),
      });
    });
    list.sort((a, b) => {
      if (b.bestScore !== a.bestScore) return b.bestScore - a.bestScore;
      if (b.duelWins !== a.duelWins) return b.duelWins - a.duelWins;
      return b.totalKills - a.totalKills;
    });
    return list;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}
