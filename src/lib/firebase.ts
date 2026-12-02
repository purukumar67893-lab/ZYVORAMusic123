import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDocFromServer,
  getFirestore,
  limit,
  onSnapshot,
  query,
  Timestamp,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import { FIXED_DAILY_AI_LIMIT, getDailyPeriodWindow } from './dailyReset';
import type { AiGenerationMode, AiGenerationRecord, UsageStatus } from '../types/music';

export const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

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

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();

export async function signInWithGoogle(): Promise<User> {
  const cred = await signInWithPopup(auth, googleProvider);
  return cred.user;
}

export async function signOutUser(): Promise<void> {
  await signOut(auth);
}

export async function getFreshIdToken(forceRefresh = false): Promise<string | null> {
  const currentUser = auth.currentUser;
  if (!currentUser) return null;
  return currentUser.getIdToken(forceRefresh);
}

function toIsoString(value: unknown): string | null {
  if (!value) return null;
  if (value instanceof Timestamp) return value.toDate().toISOString();
  if (typeof value === 'object' && value !== null && 'toDate' in value && typeof (value as { toDate: () => Date }).toDate === 'function') {
    return (value as { toDate: () => Date }).toDate().toISOString();
  }
  if (typeof value === 'string') return value;
  return null;
}

export function subscribeUserUsage(
  uid: string,
  onUsage: (usage: UsageStatus | null) => void
): Unsubscribe {
  const path = `user_usage/${uid}`;
  return onSnapshot(
    doc(db, 'user_usage', uid),
    (snapshot) => {
      if (!snapshot.exists()) {
        onUsage(null);
        return;
      }
      const data = snapshot.data();
      const nowMs = Date.now();
      const timezone = typeof data.timezone === 'string' ? data.timezone : 'America/Los_Angeles';
      const dailyLimit =
        typeof data.dailyLimit === 'number' && data.dailyLimit > 0
          ? data.dailyLimit
          : FIXED_DAILY_AI_LIMIT;
      const storedPeriodKey = typeof data.periodKey === 'string' ? data.periodKey : '';
      const storedNextResetAtMs =
        typeof data.nextResetAtMs === 'number' ? data.nextResetAtMs : 0;
      const currentWindow = getDailyPeriodWindow(nowMs, timezone);
      const needsReset =
        storedPeriodKey !== currentWindow.periodKey ||
        (storedNextResetAtMs > 0 && nowMs >= storedNextResetAtMs);

      const usedCredits = needsReset
        ? 0
        : Math.max(0, Math.min(dailyLimit, Number(data.usedCredits || 0)));
      const remainingCredits = Math.max(0, dailyLimit - usedCredits);

      onUsage({
        uid,
        dailyLimit,
        usedCredits,
        remainingCredits,
        periodKey: needsReset ? currentWindow.periodKey : storedPeriodKey,
        timezone: currentWindow.timeZone,
        nextResetAtMs: needsReset ? currentWindow.nextResetAtMs : storedNextResetAtMs || currentWindow.nextResetAtMs,
        serverNowMs: nowMs,
        totalLifetimeGenerations: Number(data.totalLifetimeGenerations || 0),
        lastResetAtIso: toIsoString(data.lastResetAt),
        limitReached: remainingCredits <= 0,
        wasAutoReset: needsReset,
      });
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, path);
    }
  );
}

export function subscribeAiHistory(
  uid: string,
  onRecords: (records: AiGenerationRecord[]) => void
): Unsubscribe {
  const q = query(
    collection(db, 'ai_generations'),
    where('uid', '==', uid),
    limit(30)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const list: AiGenerationRecord[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: typeof data.id === 'string' ? data.id : d.id,
          uid: typeof data.uid === 'string' ? data.uid : uid,
          mode: (data.mode as AiGenerationMode) || 'playlist',
          prompt: String(data.prompt || ''),
          title: String(data.title || 'AI Generation'),
          content: String(data.content || ''),
          periodKey: String(data.periodKey || ''),
          createdAtIso: toIsoString(data.createdAt) || new Date().toISOString(),
        };
      });

      list.sort((a, b) => new Date(b.createdAtIso).getTime() - new Date(a.createdAtIso).getTime());
      onRecords(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'ai_generations');
    }
  );
}

export async function deleteAiGenerationDoc(generationId: string): Promise<void> {
  const path = `ai_generations/${generationId}`;
  try {
    await deleteDoc(doc(db, 'ai_generations', generationId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
