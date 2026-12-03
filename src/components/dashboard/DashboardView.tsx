import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  BookMarked,
  CheckCircle2,
  Clock,
  Layers,
  Play,
  RotateCcw,
  Sparkles,
  Star,
  Upload,
} from 'lucide-react';
import {
  buildMergedQuestionPool,
  computeMixedOverlap,
  prepareQuestions,
  useQuizStore,
} from '../../store/useQuizStore';
import type { DeckSlot } from '../../types/quiz';
import { DocxUploadModal } from './DocxUploadModal';

const DECK_SLOTS: Array<{
  id: string;
  slot: DeckSlot;
  title: string;
  subtitle: string;
  accent: string;
}> = [
  {
    id: 'chuong-1',
    slot: 'chapter_1',
    title: 'Chương 1',
    subtitle: 'Đảng ra đời và lãnh đạo đấu tranh giành chính quyền (1930–1945)',
    accent: 'from-red-600 to-rose-600',
  },
  {
    id: 'chuong-2',
    slot: 'chapter_2',
    title: 'Chương 2',
    subtitle: 'Lãnh đạo hai cuộc kháng chiến, hoàn thành giải phóng dân tộc (1945–1975)',
    accent: 'from-amber-600 to-orange-600',
  },
  {
    id: 'chuong-3',
    slot: 'chapter_3',
    title: 'Chương 3',
    subtitle: 'Lãnh đạo cả nước quá độ lên CNXH và tiến hành đổi mới (1975–nay)',
    accent: 'from-blue-600 to-indigo-600',
  },
  {
    id: 'mixed-all',
    slot: 'mixed',
    title: 'Tổng hợp LMS (Trộn 3 chương)',
    subtitle: 'Bộ câu hỏi nguồn LMS tổng hợp kiến thức cả 3 chương',
    accent: 'from-emerald-600 to-teal-600',
  },
];

const CHUNK_SIZE = 50;

export function DashboardView() {
  const {
    decks,
    builtinDecks,
    mastery,
    examHistory,
    startPractice,
    openExamSetup,
    removeCustomDeck,
    setView,
  } = useQuizStore();

  const [uploadTarget, setUploadTarget] = useState<{
    deckId: string;
    slot: DeckSlot;
    title: string;
  } | null>(null);

  const overlapInfo = useMemo(() => computeMixedOverlap(decks), [decks]);

  const globalStats = useMemo(() => {
    const allIds = new Set<string>();
    Object.values(decks).forEach((d) => d.questions.forEach((q) => allIds.add(q.canonicalId)));

    let mastered = 0;
    let mistakes = 0;
    let bookmarked = 0;

    allIds.forEach((cid) => {
      const m = mastery[cid];
      if (!m) return;
      if (m.correctStreak >= 2) mastered++;
      if (m.inMistakeBank) mistakes++;
      if (m.bookmarked) bookmarked++;
    });

    return {
      totalUnique: allIds.size,
      mastered,
      mistakes,
      bookmarked,
    };
  }, [decks, mastery]);

  const handleStartChunk = (
    deckId: string,
    title: string,
    startIdx: number,
    endIdx: number,
    onlyUnmastered = false
  ) => {
    const deck = decks[deckId];
    if (!deck) return;
    let slice = deck.questions.slice(startIdx, endIdx);
    let label = `${title} (Câu ${startIdx + 1}–${Math.min(endIdx, deck.questions.length)})`;
    if (onlyUnmastered) {
      slice = deck.questions.filter((q) => (mastery[q.canonicalId]?.correctStreak ?? 0) < 2);
      label = `${title} (Câu chưa thuộc)`;
    }
    if (slice.length === 0) return;

    startPractice({
      deckId,
      title: label,
      questions: prepareQuestions(
        slice.map((q) => ({ ...q, deckId: deck.id, deckTitle: deck.title })),
        { shuffleQuestions: false, shuffleOptions: false }
      ),
    });
  };

  const handleStartUniqueMixed = () => {
    const mixed = decks['mixed-all'];
    if (!mixed) return;
    const uniqueQs = mixed.questions.filter((q) => !overlapInfo.overlapIds.has(q.canonicalId));
    if (uniqueQs.length === 0) return;
    startPractice({
      deckId: 'mixed-all',
      title: `Tổng hợp LMS (${uniqueQs.length} câu mới ngoài Chương 1–3)`,
      questions: prepareQuestions(
        uniqueQs.map((q) => ({ ...q, deckId: mixed.id, deckTitle: mixed.title })),
        { shuffleQuestions: false, shuffleOptions: false }
      ),
    });
  };

  const handleQuickFullMixPractice = () => {
    const allDeckIds = Object.keys(decks);
    const pool = buildMergedQuestionPool(decks, allDeckIds);
    if (pool.length === 0) return;
    startPractice({
      deckId: 'all-merged',
      title: 'Luyện tập Ngẫu nhiên Toàn bộ (50 câu)',
      questions: prepareQuestions(pool, {
        shuffleQuestions: true,
        shuffleOptions: true,
        limit: 50,
      }),
    });
  };

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-6">
      {/* Top Hero + Stats */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Ngân hàng câu hỏi
            </span>
            <Layers className="h-4 w-4 text-blue-600" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-slate-900 dark:text-white">
            {globalStats.totalUnique}
          </div>
          <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Câu duy nhất trên {Object.keys(decks).length} bộ đề
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Đã thuộc bài
            </span>
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-emerald-600 dark:text-emerald-400">
            {globalStats.mastered}
            <span className="ml-1.5 text-sm font-semibold text-slate-400">
              (
              {globalStats.totalUnique > 0
                ? Math.round((globalStats.mastered / globalStats.totalUnique) * 100)
                : 0}
              %)
            </span>
          </div>
          <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Đúng liên tiếp ≥ 2 lần
          </div>
        </div>

        <button
          onClick={() => setView('mistakes')}
          className="rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-xs transition-all hover:border-red-300 hover:shadow-md dark:border-slate-800 dark:bg-slate-900 dark:hover:border-red-800"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Sổ tay câu sai
            </span>
            <AlertTriangle className="h-4 w-4 text-red-600" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-red-600 dark:text-red-400">
            {globalStats.mistakes}
          </div>
          <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Bấm để ôn lại ngay →
          </div>
        </button>

        <button
          onClick={() => setView('mistakes')}
          className="rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-xs transition-all hover:border-amber-300 hover:shadow-md dark:border-slate-800 dark:bg-slate-900 dark:hover:border-amber-800"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Câu gắn sao
            </span>
            <Star className="h-4 w-4 text-amber-500" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-amber-600 dark:text-amber-400">
            {globalStats.bookmarked}
          </div>
          <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Câu khó cần chú ý
          </div>
        </button>
      </section>

      {/* Quick Action Banner */}
      <section className="flex flex-col justify-between gap-4 rounded-2xl bg-gradient-to-r from-red-700 via-rose-700 to-red-800 p-5 text-white shadow-lg sm:flex-row sm:items-center">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-0.5 text-xs font-semibold">
            <Sparkles className="h-3.5 w-3.5" />
            <span>Sẵn sàng luyện thi tổng hợp</span>
          </div>
          <h1 className="mt-2 text-xl font-extrabold tracking-tight sm:text-2xl">
            Trộn đề thông minh toàn bộ 3 Chương & LMS
          </h1>
          <p className="mt-1 text-xs text-red-100 sm:text-sm">
            Tự động khử trùng lặp câu hỏi giữa các nguồn & giữ cố định vị trí các đáp án “Cả A, B,
            C”.
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2.5">
          <button
            onClick={handleQuickFullMixPractice}
            className="inline-flex items-center gap-2 rounded-xl bg-white/15 px-4 py-2.5 text-sm font-semibold text-white backdrop-blur-xs transition-colors hover:bg-white/25"
          >
            <Play className="h-4 w-4" />
            Luyện 50 câu ngẫu nhiên
          </button>
          <button
            onClick={() => openExamSetup('all-merged')}
            className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-bold text-red-700 shadow-xs transition-transform hover:scale-[1.02]"
          >
            <Clock className="h-4 w-4" />
            Thi thử bấm giờ
          </button>
        </div>
      </section>

      {/* 4 Deck Cards Grid */}
      <section>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            Danh sách Bộ đề (3 Chương & File trộn LMS)
          </h2>
        </div>

        <div className="grid gap-5 md:grid-cols-2">
          {DECK_SLOTS.map((slotCfg) => {
            const deck = decks[slotCfg.id];
            const isCustomOverride = deck?.sourceType === 'uploaded';
            const hasBuiltin = Boolean(builtinDecks[slotCfg.id]);

            const total = deck?.questionCount ?? 0;
            const answeredCount = deck
              ? deck.questions.filter((q) => Boolean(mastery[q.canonicalId])).length
              : 0;
            const masteredCount = deck
              ? deck.questions.filter((q) => (mastery[q.canonicalId]?.correctStreak ?? 0) >= 2)
                  .length
              : 0;
            const pct = total > 0 ? Math.round((masteredCount / total) * 100) : 0;

            const chunks: Array<{ start: number; end: number }> = [];
            for (let s = 0; s < total; s += CHUNK_SIZE) {
              chunks.push({ start: s, end: Math.min(s + CHUNK_SIZE, total) });
            }

            return (
              <div
                key={slotCfg.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition-shadow hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div
                        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${slotCfg.accent} text-white shadow-xs`}
                      >
                        <BookMarked className="h-5 w-5" />
                      </div>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-base font-bold text-slate-900 dark:text-white">
                            {deck?.title ?? slotCfg.title}
                          </h3>
                          {deck && (
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                isCustomOverride
                                  ? 'bg-purple-100 text-purple-700 dark:bg-purple-950 dark:text-purple-300'
                                  : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                              }`}
                            >
                              {isCustomOverride ? 'Import trình duyệt' : 'Lưu cứng'}
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                          {slotCfg.subtitle}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        onClick={() =>
                          setUploadTarget({
                            deckId: slotCfg.id,
                            slot: slotCfg.slot,
                            title: slotCfg.title,
                          })
                        }
                        title="Import file .docx thay thế / bổ sung"
                        className="rounded-lg border border-slate-200 p-1.5 text-slate-500 transition-colors hover:border-red-300 hover:bg-red-50 hover:text-red-600 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800"
                      >
                        <Upload className="h-4 w-4" />
                      </button>
                      {isCustomOverride && hasBuiltin && (
                        <button
                          onClick={() => void removeCustomDeck(slotCfg.id)}
                          title="Quay về bản lưu cứng mặc định"
                          className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-100 dark:border-slate-700"
                        >
                          <RotateCcw className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  {deck ? (
                    <>
                      {/* Progress Bar */}
                      <div className="mt-4">
                        <div className="mb-1.5 flex items-center justify-between text-xs">
                          <span className="font-medium text-slate-600 dark:text-slate-300">
                            <b>{total}</b> câu hỏi • Đã làm {answeredCount}/{total}
                          </span>
                          <span className="font-bold text-emerald-600 dark:text-emerald-400">
                            Thuộc {pct}%
                          </span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                          <div
                            className={`h-full rounded-full bg-gradient-to-r ${slotCfg.accent} transition-all duration-500`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>

                      {/* Overlap info for Mixed LMS deck */}
                      {slotCfg.id === 'mixed-all' && (
                        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-emerald-50/70 px-3 py-2 text-xs text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300">
                          <span>
                            Đối chiếu Chương 1–3: <b>{overlapInfo.uniqueInMixed}</b> câu mới •{' '}
                            <b>{overlapInfo.overlapCount}</b> câu trùng nội dung
                          </span>
                          {overlapInfo.uniqueInMixed > 0 && (
                            <button
                              onClick={handleStartUniqueMixed}
                              className="font-bold underline hover:text-emerald-600"
                            >
                              Luyện câu mới →
                            </button>
                          )}
                        </div>
                      )}

                      {/* Chunk quick-start pills */}
                      <div className="mt-4">
                        <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                          Luyện nhanh theo chặng ({CHUNK_SIZE} câu)
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {chunks.map((c) => (
                            <button
                              key={c.start}
                              onClick={() =>
                                handleStartChunk(deck.id, deck.title, c.start, c.end, false)
                              }
                              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700 transition-colors hover:border-red-300 hover:bg-red-50 hover:text-red-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-red-700 dark:hover:bg-red-950/50"
                            >
                              {c.start + 1}–{c.end}
                            </button>
                          ))}
                          {masteredCount < total && (
                            <button
                              onClick={() =>
                                handleStartChunk(deck.id, deck.title, 0, total, true)
                              }
                              className="rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800 transition-colors hover:bg-amber-100 dark:border-amber-900 dark:bg-amber-950/50 dark:text-amber-300"
                            >
                              Chưa thuộc ({total - masteredCount})
                            </button>
                          )}
                        </div>
                      </div>
                    </>
                  ) : (
                    <div className="mt-4 rounded-xl border border-dashed border-slate-300 bg-slate-50 p-5 text-center dark:border-slate-700 dark:bg-slate-800/40">
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Chưa có dữ liệu cho {slotCfg.title}
                      </p>
                      <button
                        onClick={() =>
                          setUploadTarget({
                            deckId: slotCfg.id,
                            slot: slotCfg.slot,
                            title: slotCfg.title,
                          })
                        }
                        className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white dark:bg-white dark:text-slate-900"
                      >
                        <Upload className="h-3.5 w-3.5" />
                        Tải file .docx lên
                      </button>
                    </div>
                  )}
                </div>

                {deck && (
                  <div className="mt-5 flex items-center gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
                    <button
                      onClick={() =>
                        startPractice({
                          deckId: deck.id,
                          title: `${deck.title} (Trộn ngẫu nhiên)`,
                          questions: prepareQuestions(
                            deck.questions.map((q) => ({
                              ...q,
                              deckId: deck.id,
                              deckTitle: deck.title,
                            })),
                            { shuffleQuestions: true, shuffleOptions: true }
                          ),
                        })
                      }
                      className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white"
                    >
                      <Play className="h-3.5 w-3.5" />
                      Luyện trộn cả bộ
                    </button>
                    <button
                      onClick={() => openExamSetup(deck.id)}
                      className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 transition-colors hover:bg-red-100 dark:border-red-900 dark:bg-red-950/50 dark:text-red-300 dark:hover:bg-red-950"
                    >
                      <Clock className="h-3.5 w-3.5" />
                      Thi thử chương này
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Recent Exam History */}
      {examHistory.length > 0 && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-3 flex items-center gap-2">
            <Award className="h-5 w-5 text-amber-500" />
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Lịch sử Thi thử gần đây
            </h2>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {examHistory.slice(0, 5).map((attempt) => (
              <div
                key={attempt.attemptId}
                className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm"
              >
                <div>
                  <div className="font-semibold text-slate-800 dark:text-slate-100">
                    {attempt.deckTitle}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    {new Date(attempt.createdAt).toLocaleString('vi-VN')} • Thời gian:{' '}
                    {Math.floor(attempt.durationSeconds / 60)}p {attempt.durationSeconds % 60}s
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-xs font-medium text-slate-500">
                    {attempt.correctCount}/{attempt.totalQuestions} câu đúng
                  </span>
                  <span
                    className={`rounded-lg px-2.5 py-1 text-sm font-extrabold ${
                      attempt.score10 >= 8
                        ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                        : attempt.score10 >= 5
                          ? 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300'
                          : 'bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300'
                    }`}
                  >
                    {attempt.score10.toFixed(2)} đ
                  </span>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      <DocxUploadModal target={uploadTarget} onClose={() => setUploadTarget(null)} />
    </div>
  );
}
