export type DeckSlot = 'chapter_1' | 'chapter_2' | 'chapter_3' | 'mixed';

export type OptionKey = 'A' | 'B' | 'C' | 'D';

export interface OptionItem {
  key: OptionKey;
  text: string;
}

export interface Question {
  canonicalId: string;
  externalId?: string | null;
  sourceQuestionNo: number;
  orderIndex: number;
  content: string;
  options: OptionItem[];
  correctKey: OptionKey;
  lockOptionOrder: boolean;
}

export interface DeckData {
  id: string;
  title: string;
  slot: DeckSlot;
  sourceType: 'builtin' | 'uploaded';
  sourceFileName: string;
  questionCount: number;
  updatedAt: string;
  questions: Question[];
}

export interface ManifestEntry {
  id: string;
  title: string;
  slot: DeckSlot;
  file: string;
  sourceFileName: string;
  questionCount: number;
  updatedAt: string;
}

export interface UserMastery {
  canonicalId: string;
  correctStreak: number;
  totalCorrect: number;
  totalWrong: number;
  inMistakeBank: boolean;
  bookmarked: boolean;
  lastAnsweredAt: string;
  lastSelectedKey?: OptionKey;
}

export interface ExamAnswerRecord {
  canonicalId: string;
  selectedKey: OptionKey | null;
  correctKey: OptionKey;
  isCorrect: boolean;
}

export interface ExamAttempt {
  attemptId: string;
  deckId: string;
  deckTitle: string;
  totalQuestions: number;
  correctCount: number;
  score10: number;
  durationSeconds: number;
  timeLimitSeconds: number;
  createdAt: string;
  answers: ExamAnswerRecord[];
}

export interface PreparedQuestion extends Question {
  /** Options after optional shuffling (still labeled A, B, C, D visually) */
  displayOptions: Array<{
    displayKey: OptionKey;
    originalKey: OptionKey;
    text: string;
  }>;
  displayCorrectKey: OptionKey;
  deckId?: string;
  deckTitle?: string;
}

export type AppView =
  | 'dashboard'
  | 'practice'
  | 'exam-setup'
  | 'exam'
  | 'mistakes'
  | 'search';

export interface BackupPayload {
  version: number;
  exportedAt: string;
  mastery: Record<string, UserMastery>;
  examHistory: ExamAttempt[];
}
