import { useMemo, useState } from 'react';
import { Clock, Play, Shuffle, SlidersHorizontal } from 'lucide-react';
import {
  buildMergedQuestionPool,
  getSortedDecks,
  prepareQuestions,
  useQuizStore,
} from '../../store/useQuizStore';

export function ExamSetupView() {
  const { decks, examSetupDeckId, startExam, setView } = useQuizStore();
  const sortedDecks = useMemo(() => getSortedDecks(decks), [decks]);

  const initialSelected = useMemo(() => {
    if (examSetupDeckId === 'all-merged' || !decks[examSetupDeckId]) {
      return sortedDecks.map((d) => d.id);
    }
    return [examSetupDeckId];
  }, [examSetupDeckId, decks, sortedDecks]);

  const [selectedDeckIds, setSelectedDeckIds] = useState<string[]>(initialSelected);
  const [questionCount, setQuestionCount] = useState<number>(40);
  const [timeMinutes, setTimeMinutes] = useState<number>(45);
  const [shuffleQuestions, setShuffleQuestions] = useState<boolean>(true);
  const [shuffleOptions, setShuffleOptions] = useState<boolean>(true);

  const pool = useMemo(
    () => buildMergedQuestionPool(decks, selectedDeckIds),
    [decks, selectedDeckIds]
  );

  const toggleDeck = (id: string) => {
    setSelectedDeckIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleStart = () => {
    if (pool.length === 0) return;
    const actualLimit = Math.min(questionCount, pool.length);
    const prepared = prepareQuestions(pool, {
      shuffleQuestions,
      shuffleOptions,
      limit: actualLimit,
    });

    const title =
      selectedDeckIds.length === sortedDecks.length
        ? `Thi thử Tổng hợp (${actualLimit} câu)`
        : `Thi thử: ${selectedDeckIds.map((id) => decks[id]?.title).join(' + ')} (${actualLimit} câu)`;

    startExam({
      deckId: selectedDeckIds.length === 1 ? selectedDeckIds[0] : 'all-merged',
      deckTitle: title,
      questions: prepared,
      timeLimitSeconds: timeMinutes * 60,
    });
  };

  return (
    <div className="mx-auto max-w-2xl px-4 py-8">
      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300">
            <SlidersHorizontal className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-extrabold text-slate-900 dark:text-white">
              Cấu hình Phòng thi thử
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Mô phỏng phòng thi thật: bấm giờ đếm ngược, nộp bài mới chấm điểm hệ 10.
            </p>
          </div>
        </div>

        {/* 1. Chọn nguồn bộ đề */}
        <div className="mt-6">
          <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-slate-500">
            1. Chọn nguồn câu hỏi (có thể chọn nhiều chương)
          </label>
          <div className="grid gap-2.5 sm:grid-cols-2">
            {sortedDecks.map((d) => {
              const checked = selectedDeckIds.includes(d.id);
              return (
                <button
                  key={d.id}
                  onClick={() => toggleDeck(d.id)}
                  className={`flex items-center justify-between rounded-xl border p-3.5 text-left transition-all ${
                    checked
                      ? 'border-red-500 bg-red-50/70 text-red-900 dark:border-red-600 dark:bg-red-950/40 dark:text-red-200'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800/50 dark:text-slate-300'
                  }`}
                >
                  <div>
                    <div className="text-sm font-bold">{d.title}</div>
                    <div className="text-xs opacity-75">{d.questionCount} câu hỏi</div>
                  </div>
                  <div
                    className={`flex h-5 w-5 items-center justify-center rounded-md border text-xs font-bold ${
                      checked
                        ? 'border-red-600 bg-red-600 text-white'
                        : 'border-slate-300 dark:border-slate-600'
                    }`}
                  >
                    {checked ? '✓' : ''}
                  </div>
                </button>
              );
            })}
          </div>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            Tổng ngân hàng khả dụng sau khử trùng lặp: <b>{pool.length} câu</b>
          </p>
        </div>

        {/* 2. Số câu hỏi */}
        <div className="mt-6">
          <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-slate-500">
            2. Số lượng câu hỏi
          </label>
          <div className="flex flex-wrap gap-2">
            {[20, 40, 50, 60, 100].map((num) => (
              <button
                key={num}
                onClick={() => setQuestionCount(num)}
                className={`rounded-xl border px-4 py-2 text-sm font-bold transition-colors ${
                  questionCount === num
                    ? 'border-slate-900 bg-slate-900 text-white dark:border-white dark:bg-white dark:text-slate-900'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                }`}
              >
                {num} câu
              </button>
            ))}
            {pool.length > 0 && (
              <button
                onClick={() => setQuestionCount(pool.length)}
                className={`rounded-xl border px-4 py-2 text-sm font-bold transition-colors ${
                  questionCount === pool.length
                    ? 'border-slate-900 bg-slate-900 text-white dark:border-white dark:bg-white dark:text-slate-900'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                }`}
              >
                Tất cả ({pool.length})
              </button>
            )}
          </div>
        </div>

        {/* 3. Thời gian làm bài */}
        <div className="mt-6">
          <label className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
            <Clock className="h-3.5 w-3.5" />
            3. Thời gian làm bài (phút)
          </label>
          <div className="flex flex-wrap gap-2">
            {[15, 30, 45, 60, 90].map((m) => (
              <button
                key={m}
                onClick={() => setTimeMinutes(m)}
                className={`rounded-xl border px-4 py-2 text-sm font-bold transition-colors ${
                  timeMinutes === m
                    ? 'border-red-600 bg-red-600 text-white'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                }`}
              >
                {m} phút
              </button>
            ))}
          </div>
        </div>

        {/* 4. Tùy chọn đảo đề */}
        <div className="mt-6 space-y-2.5 rounded-2xl bg-slate-50 p-4 dark:bg-slate-800/60">
          <label className="flex cursor-pointer items-center justify-between text-sm font-medium text-slate-700 dark:text-slate-200">
            <span className="flex items-center gap-2">
              <Shuffle className="h-4 w-4 text-slate-500" />
              Đảo ngẫu nhiên thứ tự câu hỏi
            </span>
            <input
              type="checkbox"
              checked={shuffleQuestions}
              onChange={(e) => setShuffleQuestions(e.target.checked)}
              className="h-4 w-4 accent-red-600"
            />
          </label>
          <label className="flex cursor-pointer items-center justify-between text-sm font-medium text-slate-700 dark:text-slate-200">
            <span className="flex items-center gap-2">
              <Shuffle className="h-4 w-4 text-slate-500" />
              Đảo thứ tự đáp án A–D (tự động giữ nguyên câu “Cả A, B, C”)
            </span>
            <input
              type="checkbox"
              checked={shuffleOptions}
              onChange={(e) => setShuffleOptions(e.target.checked)}
              className="h-4 w-4 accent-red-600"
            />
          </label>
        </div>

        <div className="mt-7 flex items-center justify-between gap-3">
          <button
            onClick={() => setView('dashboard')}
            className="rounded-xl border border-slate-200 px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            Quay lại
          </button>
          <button
            disabled={pool.length === 0}
            onClick={handleStart}
            className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-6 py-2.5 text-sm font-bold text-white shadow-sm transition-colors hover:bg-red-700 disabled:opacity-40"
          >
            <Play className="h-4 w-4" />
            Bắt đầu làm bài ({Math.min(questionCount, pool.length)} câu)
          </button>
        </div>
      </div>
    </div>
  );
}
