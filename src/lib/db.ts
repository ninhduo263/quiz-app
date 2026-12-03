import type { DeckData, ExamAttempt, UserMastery } from '../types/quiz';

const DB_NAME = 'lsd_quiz_db_v1';
const DB_VERSION = 1;
const STORE_DECKS = 'custom_decks';
const STORE_META = 'user_state';

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB không khả dụng trên trình duyệt này.'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_DECKS)) {
        db.createObjectStore(STORE_DECKS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_META)) {
        db.createObjectStore(STORE_META);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function loadCustomDecks(): Promise<DeckData[]> {
  try {
    const db = await openDB();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_DECKS, 'readonly');
      const req = tx.objectStore(STORE_DECKS).getAll();
      req.onsuccess = () => resolve((req.result as DeckData[]) || []);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function saveCustomDeck(deck: DeckData): Promise<void> {
  const db = await openDB();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_DECKS, 'readwrite');
    tx.objectStore(STORE_DECKS).put(deck);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function deleteCustomDeck(deckId: string): Promise<void> {
  const db = await openDB();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_DECKS, 'readwrite');
    tx.objectStore(STORE_DECKS).delete(deckId);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function loadUserState(): Promise<{
  mastery: Record<string, UserMastery>;
  examHistory: ExamAttempt[];
}> {
  try {
    const db = await openDB();
    const mastery = await new Promise<Record<string, UserMastery>>((resolve) => {
      const tx = db.transaction(STORE_META, 'readonly');
      const req = tx.objectStore(STORE_META).get('mastery');
      req.onsuccess = () => resolve((req.result as Record<string, UserMastery>) || {});
      req.onerror = () => resolve({});
    });
    const examHistory = await new Promise<ExamAttempt[]>((resolve) => {
      const tx = db.transaction(STORE_META, 'readonly');
      const req = tx.objectStore(STORE_META).get('examHistory');
      req.onsuccess = () => resolve((req.result as ExamAttempt[]) || []);
      req.onerror = () => resolve([]);
    });
    return { mastery, examHistory };
  } catch {
    return { mastery: {}, examHistory: [] };
  }
}

export async function saveMasteryState(mastery: Record<string, UserMastery>): Promise<void> {
  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_META, 'readwrite');
      tx.objectStore(STORE_META).put(mastery, 'mastery');
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    localStorage.setItem('lsd_mastery_fallback', JSON.stringify(mastery));
  }
}

export async function saveExamHistoryState(examHistory: ExamAttempt[]): Promise<void> {
  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_META, 'readwrite');
      tx.objectStore(STORE_META).put(examHistory, 'examHistory');
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    localStorage.setItem('lsd_history_fallback', JSON.stringify(examHistory));
  }
}
