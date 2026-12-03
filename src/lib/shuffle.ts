import type { OptionKey, PreparedQuestion, Question } from '../types/quiz';

const DISPLAY_KEYS: OptionKey[] = ['A', 'B', 'C', 'D'];

export function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function normalizeVietnamese(str: string): string {
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/[^\w\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function prepareQuestions(
  questions: Array<Question & { deckId?: string; deckTitle?: string }>,
  options: {
    shuffleQuestions?: boolean;
    shuffleOptions?: boolean;
    limit?: number;
  } = {}
): PreparedQuestion[] {
  let pool = options.shuffleQuestions ? shuffleArray(questions) : [...questions];
  if (options.limit && options.limit > 0 && pool.length > options.limit) {
    pool = pool.slice(0, options.limit);
  }

  return pool.map((q) => {
    const shouldShuffleOpts = Boolean(options.shuffleOptions && !q.lockOptionOrder);
    const orderedOpts = shouldShuffleOpts ? shuffleArray(q.options) : [...q.options];

    let displayCorrectKey: OptionKey = q.correctKey;
    const displayOptions = orderedOpts.map((opt, idx) => {
      const displayKey = DISPLAY_KEYS[idx] ?? opt.key;
      if (opt.key === q.correctKey) {
        displayCorrectKey = displayKey;
      }
      return {
        displayKey,
        originalKey: opt.key,
        text: opt.text,
      };
    });

    return {
      ...q,
      displayOptions,
      displayCorrectKey,
    };
  });
}
