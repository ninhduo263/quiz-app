import { create } from 'zustand';
import type {
  AppView,
  BackupPayload,
  DeckData,
  DeckSlot,
  ExamAttempt,
  ManifestEntry,
  OptionKey,
  PreparedQuestion,
  UserMastery,
} from '../types/quiz';
import {
  deleteCustomDeck,
  loadCustomDecks,
  loadUserState,
  saveCustomDeck,
  saveExamHistoryState,
  saveMasteryState,
} from '../lib/db';
import { normalizeVietnamese, prepareQuestions } from '../lib/shuffle';

export interface PracticeSession {
  title: string;
  deckId: string;
  questions: PreparedQuestion[];
  currentIndex: number;
  answers: Record<string, OptionKey>;
  autoAdvance: boolean;
  isMistakeReview?: boolean;
}

export interface ExamSession {
  deckId: string;
  deckTitle: string;
  questions: PreparedQuestion[];
  currentIndex: number;
  answers: Record<string, OptionKey>;
  flagged: Record<string, boolean>;
  timeLimitSeconds: number;
  remainingSeconds: number;
  startedAt: number;
  submitted: boolean;
  result?: ExamAttempt;
}

interface QuizStore {
  initialized: boolean;
  loading: boolean;
  darkMode: boolean;
  view: AppView;
  decks: Record<string, DeckData>;
  builtinDecks: Record<string, DeckData>;
  mastery: Record<string, UserMastery>;
  examHistory: ExamAttempt[];
  practiceSession: PracticeSession | null;
  examSession: ExamSession | null;
  examSetupDeckId: string;

  initApp: () => Promise<void>;
  setView: (view: AppView) => void;
  toggleDarkMode: () => void;

  uploadCustomDeck: (deck: DeckData) => Promise<void>;
  removeCustomDeck: (deckId: string) => Promise<void>;

  recordAnswer: (canonicalId: string, selectedKey: OptionKey, isCorrect: boolean) => void;
  toggleBookmark: (canonicalId: string) => void;
  removeFromMistakeBank: (canonicalId: string) => void;

  startPractice: (params: {
    deckId: string;
    title: string;
    questions: PreparedQuestion[];
    isMistakeReview?: boolean;
  }) => void;
  answerPractice: (questionIndex: number, displayKey: OptionKey) => void;
  setPracticeIndex: (idx: number) => void;
  togglePracticeAutoAdvance: () => void;

  openExamSetup: (deckId: string) => void;
  startExam: (params: {
    deckId: string;
    deckTitle: string;
    questions: PreparedQuestion[];
    timeLimitSeconds: number;
  }) => void;
  selectExamAnswer: (canonicalId: string, displayKey: OptionKey) => void;
  toggleExamFlag: (canonicalId: string) => void;
  setExamIndex: (idx: number) => void;
  tickExamTimer: () => void;
  submitExam: () => void;

  exportBackup: () => BackupPayload;
  importBackup: (payload: BackupPayload) => Promise<void>;
  resetAllProgress: () => Promise<void>;
}

const SLOT_ORDER: DeckSlot[] = ['chapter_1', 'chapter_2', 'chapter_3', 'mixed'];

export function getSortedDecks(decks: Record<string, DeckData>): DeckData[] {
  return Object.values(decks).sort(
    (a, b) => SLOT_ORDER.indexOf(a.slot) - SLOT_ORDER.indexOf(b.slot)
  );
}

/** Tính số câu trùng nội dung giữa File Trộn LMS và 3 chương 1-2-3 */
export function computeMixedOverlap(decks: Record<string, DeckData>): {
  overlapIds: Set<string>;
  uniqueInMixed: number;
  overlapCount: number;
} {
  const mixed = decks['mixed-all'];
  const overlapIds = new Set<string>();
  if (!mixed) return { overlapIds, uniqueInMixed: 0, overlapCount: 0 };

  const chapterNormSet = new Set<string>();
  const chapterExtIds = new Set<string>();
  for (const id of ['chuong-1', 'chuong-2', 'chuong-3']) {
    const ch = decks[id];
    if (!ch) continue;
    for (const q of ch.questions) {
      if (q.externalId) chapterExtIds.add(q.externalId);
      chapterNormSet.add(normalizeVietnamese(q.content));
    }
  }

  for (const q of mixed.questions) {
    if ((q.externalId && chapterExtIds.has(q.externalId)) || chapterNormSet.has(normalizeVietnamese(q.content))) {
      overlapIds.add(q.canonicalId);
    }
  }

  return {
    overlapIds,
    overlapCount: overlapIds.size,
    uniqueInMixed: mixed.questions.length - overlapIds.size,
  };
}

export const useQuizStore = create<QuizStore>((set, get) => ({
  initialized: false,
  loading: true,
  darkMode:
    typeof window !== 'undefined' && localStorage.getItem('lsd_theme') === 'dark',
  view: 'dashboard',
  decks: {},
  builtinDecks: {},
  mastery: {},
  examHistory: [],
  practiceSession: null,
  examSession: null,
  examSetupDeckId: 'all-merged',

  initApp: async () => {
    if (get().initialized) return;
    set({ loading: true });

    // Apply saved theme
    if (get().darkMode) {
      document.documentElement.classList.add('dark');
    }

    const builtinDecks: Record<string, DeckData> = {};
    try {
      const res = await fetch('/data/manifest.json', { cache: 'no-cache' });
      if (res.ok) {
        const manifest: { decks: ManifestEntry[] } = await res.json();
        await Promise.all(
          manifest.decks.map(async (entry) => {
            const dres = await fetch(entry.file, { cache: 'no-cache' });
            if (dres.ok) {
              const data: DeckData = await dres.json();
              builtinDecks[data.id] = data;
            }
          })
        );
      }
    } catch (e) {
      console.error('Không thể tải dữ liệu mặc định:', e);
    }

    const [customList, userState] = await Promise.all([
      loadCustomDecks(),
      loadUserState(),
    ]);

    const mergedDecks: Record<string, DeckData> = { ...builtinDecks };
    for (const cd of customList) {
      mergedDecks[cd.id] = cd;
    }

    set({
      initialized: true,
      loading: false,
      builtinDecks,
      decks: mergedDecks,
      mastery: userState.mastery,
      examHistory: userState.examHistory,
    });
  },

  setView: (view) => set({ view }),

  toggleDarkMode: () => {
    const next = !get().darkMode;
    if (next) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('lsd_theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('lsd_theme', 'light');
    }
    set({ darkMode: next });
  },

  uploadCustomDeck: async (deck) => {
    await saveCustomDeck(deck);
    set((state) => ({
      decks: { ...state.decks, [deck.id]: deck },
    }));
  },

  removeCustomDeck: async (deckId) => {
    await deleteCustomDeck(deckId);
    set((state) => {
      const next = { ...state.decks };
      if (state.builtinDecks[deckId]) {
        next[deckId] = state.builtinDecks[deckId];
      } else {
        delete next[deckId];
      }
      return { decks: next };
    });
  },

  recordAnswer: (canonicalId, selectedKey, isCorrect) => {
    const prev = get().mastery[canonicalId];
    const nextStreak = isCorrect ? (prev?.correctStreak ?? 0) + 1 : 0;
    const stillInMistake = isCorrect
      ? (prev?.inMistakeBank ?? false) && nextStreak < 2
      : true;

    const updated: UserMastery = {
      canonicalId,
      correctStreak: nextStreak,
      totalCorrect: (prev?.totalCorrect ?? 0) + (isCorrect ? 1 : 0),
      totalWrong: (prev?.totalWrong ?? 0) + (isCorrect ? 0 : 1),
      inMistakeBank: stillInMistake,
      bookmarked: prev?.bookmarked ?? false,
      lastAnsweredAt: new Date().toISOString(),
      lastSelectedKey: selectedKey,
    };

    const nextMastery = { ...get().mastery, [canonicalId]: updated };
    set({ mastery: nextMastery });
    void saveMasteryState(nextMastery);
  },

  toggleBookmark: (canonicalId) => {
    const prev = get().mastery[canonicalId];
    const updated: UserMastery = {
      canonicalId,
      correctStreak: prev?.correctStreak ?? 0,
      totalCorrect: prev?.totalCorrect ?? 0,
      totalWrong: prev?.totalWrong ?? 0,
      inMistakeBank: prev?.inMistakeBank ?? false,
      bookmarked: !(prev?.bookmarked ?? false),
      lastAnsweredAt: prev?.lastAnsweredAt ?? new Date().toISOString(),
      lastSelectedKey: prev?.lastSelectedKey,
    };
    const nextMastery = { ...get().mastery, [canonicalId]: updated };
    set({ mastery: nextMastery });
    void saveMasteryState(nextMastery);
  },

  removeFromMistakeBank: (canonicalId) => {
    const prev = get().mastery[canonicalId];
    if (!prev) return;
    const nextMastery = {
      ...get().mastery,
      [canonicalId]: { ...prev, inMistakeBank: false },
    };
    set({ mastery: nextMastery });
    void saveMasteryState(nextMastery);
  },

  startPractice: ({ deckId, title, questions, isMistakeReview }) => {
    set({
      view: 'practice',
      practiceSession: {
        deckId,
        title,
        questions,
        currentIndex: 0,
        answers: {},
        autoAdvance: true,
        isMistakeReview,
      },
    });
  },

  answerPractice: (questionIndex, displayKey) => {
    const session = get().practiceSession;
    if (!session) return;
    const q = session.questions[questionIndex];
    if (!q || session.answers[q.canonicalId]) return;

    const isCorrect = displayKey === q.displayCorrectKey;
    const origOpt = q.displayOptions.find((o) => o.displayKey === displayKey);
    get().recordAnswer(q.canonicalId, origOpt?.originalKey ?? displayKey, isCorrect);

    set({
      practiceSession: {
        ...session,
        answers: { ...session.answers, [q.canonicalId]: displayKey },
      },
    });
  },

  setPracticeIndex: (idx) => {
    const session = get().practiceSession;
    if (!session) return;
    const clamped = Math.max(0, Math.min(idx, session.questions.length - 1));
    set({ practiceSession: { ...session, currentIndex: clamped } });
  },

  togglePracticeAutoAdvance: () => {
    const session = get().practiceSession;
    if (!session) return;
    set({ practiceSession: { ...session, autoAdvance: !session.autoAdvance } });
  },

  openExamSetup: (deckId) => {
    set({ examSetupDeckId: deckId, view: 'exam-setup' });
  },

  startExam: ({ deckId, deckTitle, questions, timeLimitSeconds }) => {
    set({
      view: 'exam',
      examSession: {
        deckId,
        deckTitle,
        questions,
        currentIndex: 0,
        answers: {},
        flagged: {},
        timeLimitSeconds,
        remainingSeconds: timeLimitSeconds,
        startedAt: Date.now(),
        submitted: false,
      },
    });
  },

  selectExamAnswer: (canonicalId, displayKey) => {
    const session = get().examSession;
    if (!session || session.submitted) return;
    set({
      examSession: {
        ...session,
        answers: { ...session.answers, [canonicalId]: displayKey },
      },
    });
  },

  toggleExamFlag: (canonicalId) => {
    const session = get().examSession;
    if (!session || session.submitted) return;
    set({
      examSession: {
        ...session,
        flagged: { ...session.flagged, [canonicalId]: !session.flagged[canonicalId] },
      },
    });
  },

  setExamIndex: (idx) => {
    const session = get().examSession;
    if (!session) return;
    const clamped = Math.max(0, Math.min(idx, session.questions.length - 1));
    set({ examSession: { ...session, currentIndex: clamped } });
  },

  tickExamTimer: () => {
    const session = get().examSession;
    if (!session || session.submitted) return;
    if (session.remainingSeconds <= 1) {
      get().submitExam();
      return;
    }
    set({
      examSession: { ...session, remainingSeconds: session.remainingSeconds - 1 },
    });
  },

  submitExam: () => {
    const session = get().examSession;
    if (!session || session.submitted) return;

    let correctCount = 0;
    const answerRecords = session.questions.map((q) => {
      const selected = session.answers[q.canonicalId] ?? null;
      const isCorrect = selected === q.displayCorrectKey;
      if (isCorrect) correctCount++;

      // Cập nhật tiến độ & sổ tay câu sai nếu thí sinh đã làm (hoặc bỏ trống = sai)
      const origOpt = q.displayOptions.find((o) => o.displayKey === selected);
      get().recordAnswer(q.canonicalId, origOpt?.originalKey ?? 'A', isCorrect);

      return {
        canonicalId: q.canonicalId,
        selectedKey: selected,
        correctKey: q.displayCorrectKey,
        isCorrect,
      };
    });

    const total = session.questions.length;
    const score10 = total > 0 ? Math.round((correctCount / total) * 1000) / 100 : 0;
    const durationSeconds = Math.min(
      session.timeLimitSeconds,
      Math.max(1, Math.round((Date.now() - session.startedAt) / 1000))
    );

    const attempt: ExamAttempt = {
      attemptId: `exam_${Date.now()}`,
      deckId: session.deckId,
      deckTitle: session.deckTitle,
      totalQuestions: total,
      correctCount,
      score10,
      durationSeconds,
      timeLimitSeconds: session.timeLimitSeconds,
      createdAt: new Date().toISOString(),
      answers: answerRecords,
    };

    const nextHistory = [attempt, ...get().examHistory].slice(0, 50);
    set({
      examHistory: nextHistory,
      examSession: {
        ...session,
        submitted: true,
        result: attempt,
      },
    });
    void saveExamHistoryState(nextHistory);
  },

  exportBackup: () => ({
    version: 1,
    exportedAt: new Date().toISOString(),
    mastery: get().mastery,
    examHistory: get().examHistory,
  }),

  importBackup: async (payload) => {
    if (!payload || typeof payload.mastery !== 'object') {
      throw new Error('File sao lưu JSON không hợp lệ.');
    }
    const mergedMastery = { ...get().mastery, ...payload.mastery };
    const mergedHistory = Array.isArray(payload.examHistory)
      ? payload.examHistory
      : get().examHistory;
    set({ mastery: mergedMastery, examHistory: mergedHistory });
    await Promise.all([
      saveMasteryState(mergedMastery),
      saveExamHistoryState(mergedHistory),
    ]);
  },

  resetAllProgress: async () => {
    set({ mastery: {}, examHistory: [] });
    await Promise.all([saveMasteryState({}), saveExamHistoryState([])]);
  },
}));

/** Tiện ích gom toàn bộ câu hỏi duy nhất từ danh sách các deckId */
export function buildMergedQuestionPool(
  decks: Record<string, DeckData>,
  deckIds: string[]
) {
  const seen = new Set<string>();
  const pool: Array<PreparedQuestion | (DeckData['questions'][number] & { deckId: string; deckTitle: string })> = [];

  for (const id of deckIds) {
    const deck = decks[id];
    if (!deck) continue;
    for (const q of deck.questions) {
      if (seen.has(q.canonicalId)) continue;
      seen.add(q.canonicalId);
      pool.push({ ...q, deckId: deck.id, deckTitle: deck.title });
    }
  }
  return pool;
}

export { prepareQuestions };
