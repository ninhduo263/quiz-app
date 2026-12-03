import { useMemo, useState } from 'react';
import { Eye, EyeOff, Search, Star } from 'lucide-react';
import { normalizeVietnamese } from '../../lib/shuffle';
import {
  computeMixedOverlap,
  getSortedDecks,
  useQuizStore,
} from '../../store/useQuizStore';

export function SearchView() {
  const { decks, mastery, toggleBookmark } = useQuizStore();
  const sortedDecks = useMemo(() => getSortedDecks(decks), [decks]);
  const overlapInfo = useMemo(() => computeMixedOverlap(decks), [decks]);

  const [query, setQuery] = useState('');
  const [deckFilter, setDeckFilter] = useState<string>('all');
  const [onlyUniqueMixed, setOnlyUniqueMixed] = useState(false);
  const [showAnswers, setShowAnswers] = useState(true);

  const results = useMemo(() => {
    const normQuery = normalizeVietnamese(query);
    const items: Array<{
      deckId: string;
      deckTitle: string;
      question: (typeof sortedDecks)[number]['questions'][number];
    }> = [];

    for (const d of sortedDecks) {
      if (deckFilter !== 'all' && d.id !== deckFilter) continue;
      for (const q of d.questions) {
        if (onlyUniqueMixed && d.id === 'mixed-all' && overlapInfo.overlapIds.has(q.canonicalId)) {
          continue;
        }
        if (normQuery) {
          const hay = normalizeVietnamese(
            `${q.content} ${q.options.map((o) => o.text).join(' ')} ${q.externalId ?? ''}`
          );
          if (!hay.includes(normQuery)) continue;
        }
        items.push({ deckId: d.id, deckTitle: d.title, question: q });
      }
    }
    return items;
  }, [sortedDecks, deckFilter, onlyUniqueMixed, query, overlapInfo]);

  return (
    <div className="mx-auto max-w-4xl space-y-5 px-4 py-6">
      <div>
        <h1 className="text-xl font-extrabold text-slate-900 dark:text-white">
          Tra cứu nhanh Ngân hàng Câu hỏi
        </h1>
        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
          Tìm kiếm tức thì không cần gõ dấu tiếng Việt trên toàn bộ câu hỏi và đáp án.
        </p>
      </div>

      {/* Controls */}
      <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Nhập từ khóa câu hỏi, mốc năm, sự kiện hoặc mã ID..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-4 text-sm text-slate-900 outline-none transition-colors focus:border-red-500 focus:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:focus:border-red-500"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              onClick={() => {
                setDeckFilter('all');
                setOnlyUniqueMixed(false);
              }}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                deckFilter === 'all'
                  ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                  : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              Tất cả
            </button>
            {sortedDecks.map((d) => (
              <button
                key={d.id}
                onClick={() => setDeckFilter(d.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                  deckFilter === d.id
                    ? 'bg-red-600 text-white'
                    : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                {d.title} ({d.questionCount})
              </button>
            ))}
          </div>

          <button
            onClick={() => setShowAnswers((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
          >
            {showAnswers ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
            {showAnswers ? 'Đang hiện đáp án' : 'Đang ẩn đáp án'}
          </button>
        </div>

        {deckFilter === 'mixed-all' && (
          <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-emerald-700 dark:text-emerald-300">
            <input
              type="checkbox"
              checked={onlyUniqueMixed}
              onChange={(e) => setOnlyUniqueMixed(e.target.checked)}
              className="accent-emerald-600"
            />
            Chỉ hiện {overlapInfo.uniqueInMixed} câu mới trong LMS (không trùng Chương 1–3)
          </label>
        )}
      </div>

      <div className="text-xs font-semibold text-slate-500">
        Tìm thấy <b>{results.length}</b> câu hỏi{' '}
        {results.length > 80 && '(đang hiển thị 80 kết quả đầu — gõ thêm từ khóa để lọc hẹp hơn)'}
      </div>

      {/* Results list */}
      <div className="space-y-3">
        {results.slice(0, 80).map(({ deckId, deckTitle, question: q }) => {
          const isBookmarked = Boolean(mastery[q.canonicalId]?.bookmarked);
          return (
            <div
              key={`${deckId}_${q.canonicalId}_${q.orderIndex}`}
              className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                  {deckTitle} • Câu #{q.sourceQuestionNo}
                  {q.externalId ? ` • ID:${q.externalId}` : ''}
                </span>
                <button
                  onClick={() => toggleBookmark(q.canonicalId)}
                  className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <Star
                    className={`h-4 w-4 ${isBookmarked ? 'fill-amber-400 text-amber-500' : ''}`}
                  />
                </button>
              </div>
              <p className="text-sm font-bold text-slate-900 dark:text-white">{q.content}</p>
              <div className="mt-3 grid gap-1.5 sm:grid-cols-2">
                {q.options.map((o) => {
                  const isRight = showAnswers && o.key === q.correctKey;
                  return (
                    <div
                      key={o.key}
                      className={`rounded-xl border px-3 py-2 text-xs font-medium ${
                        isRight
                          ? 'border-emerald-500 bg-emerald-50 font-semibold text-emerald-900 dark:border-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-200'
                          : 'border-slate-200/80 text-slate-600 dark:border-slate-800 dark:text-slate-400'
                      }`}
                    >
                      <b>{o.key}.</b> {o.text}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
