import { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Play, Star, Trash2 } from 'lucide-react';
import {
  buildMergedQuestionPool,
  prepareQuestions,
  useQuizStore,
} from '../../store/useQuizStore';

export function MistakeBankView() {
  const { decks, mastery, startPractice, removeFromMistakeBank, toggleBookmark } = useQuizStore();
  const [tab, setTab] = useState<'mistakes' | 'bookmarks'>('mistakes');

  const allPool = useMemo(
    () => buildMergedQuestionPool(decks, Object.keys(decks)),
    [decks]
  );

  const mistakeList = useMemo(
    () => allPool.filter((q) => mastery[q.canonicalId]?.inMistakeBank),
    [allPool, mastery]
  );

  const bookmarkList = useMemo(
    () => allPool.filter((q) => mastery[q.canonicalId]?.bookmarked),
    [allPool, mastery]
  );

  const activeList = tab === 'mistakes' ? mistakeList : bookmarkList;

  const handleStartReview = () => {
    if (activeList.length === 0) return;
    startPractice({
      deckId: tab,
      title:
        tab === 'mistakes'
          ? `Ôn Sổ tay Câu sai (${activeList.length} câu)`
          : `Ôn Câu gắn sao (${activeList.length} câu)`,
      questions: prepareQuestions(activeList, {
        shuffleQuestions: true,
        shuffleOptions: true,
      }),
      isMistakeReview: tab === 'mistakes',
    });
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900 dark:text-white">
            Sổ tay Câu sai & Câu gắn sao
          </h1>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Trả lời đúng <b>2 lần liên tiếp</b> câu hỏi sẽ tự động thoát khỏi Sổ tay câu sai.
          </p>
        </div>

        {activeList.length > 0 && (
          <button
            onClick={handleStartReview}
            className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-5 py-2.5 text-sm font-bold text-white shadow-xs hover:bg-red-700"
          >
            <Play className="h-4 w-4" />
            Ôn tập ngay ({activeList.length} câu)
          </button>
        )}
      </div>

      {/* Tabs */}
      <div className="flex gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
        <button
          onClick={() => setTab('mistakes')}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold transition-colors ${
            tab === 'mistakes'
              ? 'bg-red-600 text-white'
              : 'bg-white text-slate-600 border border-slate-200 dark:bg-slate-900 dark:border-slate-700 dark:text-slate-300'
          }`}
        >
          <AlertTriangle className="h-4 w-4" />
          Hay sai ({mistakeList.length})
        </button>
        <button
          onClick={() => setTab('bookmarks')}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold transition-colors ${
            tab === 'bookmarks'
              ? 'bg-amber-500 text-white'
              : 'bg-white text-slate-600 border border-slate-200 dark:bg-slate-900 dark:border-slate-700 dark:text-slate-300'
          }`}
        >
          <Star className="h-4 w-4" />
          Đã gắn sao ({bookmarkList.length})
        </button>
      </div>

      {activeList.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center dark:border-slate-700 dark:bg-slate-900">
          <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-500" />
          <p className="mt-3 text-sm font-semibold text-slate-700 dark:text-slate-200">
            {tab === 'mistakes'
              ? 'Tuyệt vời! Hiện không có câu hỏi nào trong Sổ tay câu sai.'
              : 'Bạn chưa gắn sao câu hỏi nào.'}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {tab === 'mistakes'
              ? 'Mỗi khi làm sai ở Luyện tập hoặc Thi thử, câu hỏi sẽ tự động được gom về đây.'
              : 'Bấm nút Gắn sao (hoặc phím S) khi luyện tập để lưu các câu khó cần nhớ.'}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {activeList.map((q) => {
            const m = mastery[q.canonicalId];
            const rightOpt = q.options.find((o) => o.key === q.correctKey);
            return (
              <div
                key={q.canonicalId}
                className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="mb-2 flex items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                      {q.deckTitle} • Câu #{q.sourceQuestionNo}
                    </span>
                    {m && (
                      <span className="text-slate-500">
                        Sai <b className="text-red-600">{m.totalWrong}</b> lần • Chuỗi đúng:{' '}
                        <b className="text-emerald-600">{m.correctStreak}/2</b>
                      </span>
                    )}
                  </div>
                  <button
                    onClick={() =>
                      tab === 'mistakes'
                        ? removeFromMistakeBank(q.canonicalId)
                        : toggleBookmark(q.canonicalId)
                    }
                    title={tab === 'mistakes' ? 'Gỡ khỏi sổ tay câu sai' : 'Bỏ gắn sao'}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-red-600 dark:hover:bg-slate-800"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
                <p className="text-sm font-bold text-slate-900 dark:text-white">{q.content}</p>
                {rightOpt && (
                  <div className="mt-2.5 rounded-xl bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300">
                    Đáp án đúng ({rightOpt.key}): {rightOpt.text}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
