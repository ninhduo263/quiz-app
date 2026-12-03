import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Grid,
  Keyboard,
  Lock,
  RotateCcw,
  Star,
  XCircle,
  Zap,
} from 'lucide-react';
import { prepareQuestions, useQuizStore } from '../../store/useQuizStore';
import type { OptionKey } from '../../types/quiz';

export function PracticeView() {
  const {
    practiceSession,
    mastery,
    setView,
    answerPractice,
    setPracticeIndex,
    togglePracticeAutoAdvance,
    toggleBookmark,
    startPractice,
  } = useQuizStore();

  const [showSummary, setShowSummary] = useState(false);
  const [showPaletteMobile, setShowPaletteMobile] = useState(false);

  const session = practiceSession;
  const total = session?.questions.length ?? 0;
  const currentQ = session ? session.questions[session.currentIndex] : null;
  const selectedKey = session && currentQ ? session.answers[currentQ.canonicalId] : undefined;
  const answeredCount = session ? Object.keys(session.answers).length : 0;

  // Auto-advance when correct
  useEffect(() => {
    if (!session || !currentQ || !selectedKey || !session.autoAdvance) return;
    const isCorrect = selectedKey === currentQ.displayCorrectKey;
    if (!isCorrect) return;
    if (session.currentIndex >= session.questions.length - 1) return;

    const timer = window.setTimeout(() => {
      setPracticeIndex(session.currentIndex + 1);
    }, 650);
    return () => window.clearTimeout(timer);
  }, [selectedKey, session?.currentIndex, session?.autoAdvance, currentQ, session, setPracticeIndex]);

  // Keyboard shortcuts: 1-4 / A-D, ArrowLeft / ArrowRight / Enter / Space, S
  useEffect(() => {
    if (!session || !currentQ || showSummary) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const key = e.key.toLowerCase();

      const keyMap: Record<string, OptionKey> = {
        '1': 'A',
        '2': 'B',
        '3': 'C',
        '4': 'D',
        a: 'A',
        b: 'B',
        c: 'C',
        d: 'D',
      };

      if (keyMap[key] && !session.answers[currentQ.canonicalId]) {
        const optExists = currentQ.displayOptions.some((o) => o.displayKey === keyMap[key]);
        if (optExists) {
          e.preventDefault();
          answerPractice(session.currentIndex, keyMap[key]);
        }
        return;
      }

      if (key === 'arrowright' || key === 'enter' || key === ' ') {
        e.preventDefault();
        if (session.currentIndex < session.questions.length - 1) {
          setPracticeIndex(session.currentIndex + 1);
        } else {
          setShowSummary(true);
        }
      } else if (key === 'arrowleft') {
        e.preventDefault();
        setPracticeIndex(session.currentIndex - 1);
      } else if (key === 's') {
        e.preventDefault();
        toggleBookmark(currentQ.canonicalId);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [session, currentQ, showSummary, answerPractice, setPracticeIndex, toggleBookmark]);

  if (!session || !currentQ) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <p className="text-slate-600 dark:text-slate-400">Chưa có phiên luyện tập nào đang mở.</p>
        <button
          onClick={() => setView('dashboard')}
          className="mt-4 rounded-xl bg-red-600 px-5 py-2.5 text-sm font-semibold text-white"
        >
          Về Trang chủ
        </button>
      </div>
    );
  }

  const correctSoFar = session.questions.filter(
    (q) => session.answers[q.canonicalId] === q.displayCorrectKey
  ).length;
  const wrongQuestions = session.questions.filter(
    (q) => session.answers[q.canonicalId] && session.answers[q.canonicalId] !== q.displayCorrectKey
  );

  if (showSummary) {
    const pct = total > 0 ? Math.round((correctSoFar / total) * 100) : 0;
    return (
      <div className="mx-auto max-w-xl px-4 py-10">
        <div className="rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-400">
            <CheckCircle2 className="h-9 w-9" />
          </div>
          <h2 className="mt-4 text-2xl font-extrabold text-slate-900 dark:text-white">
            Hoàn thành phiên luyện tập!
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{session.title}</p>

          <div className="mt-6 grid grid-cols-3 gap-3">
            <div className="rounded-2xl bg-slate-50 p-3.5 dark:bg-slate-800">
              <div className="text-xs text-slate-500">Chính xác</div>
              <div className="mt-1 text-xl font-extrabold text-emerald-600 dark:text-emerald-400">
                {pct}%
              </div>
            </div>
            <div className="rounded-2xl bg-slate-50 p-3.5 dark:bg-slate-800">
              <div className="text-xs text-slate-500">Số câu đúng</div>
              <div className="mt-1 text-xl font-extrabold text-slate-900 dark:text-white">
                {correctSoFar}/{total}
              </div>
            </div>
            <div className="rounded-2xl bg-slate-50 p-3.5 dark:bg-slate-800">
              <div className="text-xs text-slate-500">Làm sai</div>
              <div className="mt-1 text-xl font-extrabold text-red-600 dark:text-red-400">
                {wrongQuestions.length}
              </div>
            </div>
          </div>

          <div className="mt-7 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
            {wrongQuestions.length > 0 && (
              <button
                onClick={() => {
                  setShowSummary(false);
                  startPractice({
                    deckId: session.deckId,
                    title: `Ôn lại ${wrongQuestions.length} câu vừa sai`,
                    questions: prepareQuestions(wrongQuestions, {
                      shuffleQuestions: true,
                      shuffleOptions: true,
                    }),
                    isMistakeReview: true,
                  });
                }}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-red-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-red-700"
              >
                <RotateCcw className="h-4 w-4" />
                Làm lại {wrongQuestions.length} câu vừa sai
              </button>
            )}
            <button
              onClick={() => setShowSummary(false)}
              className="rounded-xl border border-slate-300 px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Xem lại câu hỏi
            </button>
            <button
              onClick={() => setView('dashboard')}
              className="rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 dark:bg-white dark:text-slate-900"
            >
              Về Trang chủ
            </button>
          </div>
        </div>
      </div>
    );
  }

  const qMastery = mastery[currentQ.canonicalId];
  const isBookmarked = Boolean(qMastery?.bookmarked);

  return (
    <div className="mx-auto max-w-6xl px-4 py-5">
      {/* Top Bar */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <button
            onClick={() => setView('dashboard')}
            className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Thoát
          </button>
          <div>
            <h1 className="text-sm font-bold text-slate-900 sm:text-base dark:text-white">
              {session.title}
            </h1>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Đã làm {answeredCount}/{total} • Đúng{' '}
              <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                {correctSoFar}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={togglePracticeAutoAdvance}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors ${
              session.autoAdvance
                ? 'border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300'
                : 'border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400'
            }`}
          >
            <Zap className="h-3.5 w-3.5" />
            Tự qua câu khi đúng: {session.autoAdvance ? 'Bật' : 'Tắt'}
          </button>

          <button
            onClick={() => setShowPaletteMobile((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 lg:hidden dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <Grid className="h-3.5 w-3.5" />
            Danh sách
          </button>
        </div>
      </div>

      {/* Progress strip */}
      <div className="mb-5 h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
        <div
          className="h-full rounded-full bg-red-600 transition-all duration-300"
          style={{ width: `${((session.currentIndex + 1) / total) * 100}%` }}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_290px]">
        {/* Question Card */}
        <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-7 dark:border-slate-800 dark:bg-slate-900">
          <div>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-lg bg-red-50 px-2.5 py-1 text-xs font-bold text-red-700 dark:bg-red-950/60 dark:text-red-300">
                  Câu {session.currentIndex + 1} / {total}
                </span>
                {currentQ.deckTitle && (
                  <span className="rounded-lg bg-slate-100 px-2 py-1 text-[11px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                    {currentQ.deckTitle} • Câu gốc #{currentQ.sourceQuestionNo}
                  </span>
                )}
                {currentQ.lockOptionOrder && (
                  <span
                    title="Câu hỏi có phương án tham chiếu A/B/C nên giữ cố định thứ tự"
                    className="inline-flex items-center gap-1 rounded-lg bg-amber-50 px-2 py-1 text-[11px] font-medium text-amber-700 dark:bg-amber-950/50 dark:text-amber-300"
                  >
                    <Lock className="h-3 w-3" />
                    Cố định A–D
                  </span>
                )}
              </div>

              <button
                onClick={() => toggleBookmark(currentQ.canonicalId)}
                title="Đánh dấu câu khó (Phím S)"
                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors ${
                  isBookmarked
                    ? 'border-amber-300 bg-amber-50 text-amber-700 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-300'
                    : 'border-slate-200 text-slate-500 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800'
                }`}
              >
                <Star className={`h-3.5 w-3.5 ${isBookmarked ? 'fill-amber-400 text-amber-500' : ''}`} />
                {isBookmarked ? 'Đã gắn sao' : 'Gắn sao'}
              </button>
            </div>

            <h2 className="text-base font-bold leading-relaxed text-slate-900 sm:text-lg dark:text-white">
              {currentQ.content}
            </h2>

            <div className="mt-6 space-y-3">
              {currentQ.displayOptions.map((opt) => {
                const isPicked = selectedKey === opt.displayKey;
                const isRight = opt.displayKey === currentQ.displayCorrectKey;
                let cls =
                  'border-slate-200 bg-white hover:border-red-300 hover:bg-red-50/40 dark:border-slate-700 dark:bg-slate-900 dark:hover:border-red-700 dark:hover:bg-red-950/20';

                if (selectedKey) {
                  if (isRight) {
                    cls =
                      'border-emerald-500 bg-emerald-50 text-emerald-950 ring-1 ring-emerald-500 dark:border-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-100';
                  } else if (isPicked && !isRight) {
                    cls =
                      'border-red-500 bg-red-50 text-red-950 ring-1 ring-red-500 dark:border-red-600 dark:bg-red-950/50 dark:text-red-100';
                  } else {
                    cls =
                      'border-slate-200/70 bg-slate-50/50 opacity-60 dark:border-slate-800 dark:bg-slate-900/50';
                  }
                }

                return (
                  <button
                    key={opt.displayKey}
                    disabled={Boolean(selectedKey)}
                    onClick={() => answerPractice(session.currentIndex, opt.displayKey)}
                    className={`flex w-full items-start gap-3.5 rounded-xl border p-4 text-left transition-all ${cls}`}
                  >
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-extrabold ${
                        selectedKey && isRight
                          ? 'bg-emerald-600 text-white'
                          : selectedKey && isPicked && !isRight
                            ? 'bg-red-600 text-white'
                            : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200'
                      }`}
                    >
                      {opt.displayKey}
                    </span>
                    <span className="flex-1 pt-0.5 text-sm font-medium leading-relaxed sm:text-[15px]">
                      {opt.text}
                    </span>
                    {selectedKey && isRight && (
                      <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
                    )}
                    {selectedKey && isPicked && !isRight && (
                      <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
                    )}
                  </button>
                );
              })}
            </div>

            {selectedKey && (
              <div
                className={`mt-5 rounded-xl px-4 py-3 text-sm font-medium ${
                  selectedKey === currentQ.displayCorrectKey
                    ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'
                    : 'bg-red-50 text-red-800 dark:bg-red-950/40 dark:text-red-300'
                }`}
              >
                {selectedKey === currentQ.displayCorrectKey ? (
                  <span>
                    Chính xác! Chuỗi đúng hiện tại của câu này:{' '}
                    <b>{qMastery?.correctStreak ?? 1}</b> lần.
                  </span>
                ) : (
                  <span>
                    Chưa chính xác. Đáp án đúng là <b>{currentQ.displayCorrectKey}</b>. Câu này đã
                    được thêm vào <b>Sổ tay câu sai</b> để bạn ôn lại sau.
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Footer Nav */}
          <div className="mt-7 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
            <button
              disabled={session.currentIndex === 0}
              onClick={() => setPracticeIndex(session.currentIndex - 1)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <ArrowLeft className="h-4 w-4" />
              Câu trước
            </button>

            <div className="hidden items-center gap-1.5 text-[11px] text-slate-400 sm:flex">
              <Keyboard className="h-3.5 w-3.5" />
              <span>Phím tắt: 1–4 chọn • ←/→ chuyển câu • S gắn sao</span>
            </div>

            {session.currentIndex < total - 1 ? (
              <button
                onClick={() => setPracticeIndex(session.currentIndex + 1)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-slate-800 dark:bg-white dark:text-slate-900"
              >
                Câu tiếp
                <ArrowRight className="h-4 w-4" />
              </button>
            ) : (
              <button
                onClick={() => setShowSummary(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
              >
                Xem tổng kết
                <CheckCircle2 className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        {/* Question Palette */}
        <aside
          className={`${
            showPaletteMobile ? 'block' : 'hidden'
          } rounded-2xl border border-slate-200 bg-white p-4 shadow-xs lg:block dark:border-slate-800 dark:bg-slate-900`}
        >
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Bảng câu hỏi ({total})
            </h3>
            <button
              onClick={() => setShowSummary(true)}
              className="text-xs font-semibold text-red-600 hover:underline dark:text-red-400"
            >
              Tổng kết
            </button>
          </div>
          <div className="grid max-h-[460px] grid-cols-5 gap-1.5 overflow-y-auto pr-1">
            {session.questions.map((q, idx) => {
              const ans = session.answers[q.canonicalId];
              const isCurrent = idx === session.currentIndex;
              let btnCls =
                'border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300';
              if (ans) {
                btnCls =
                  ans === q.displayCorrectKey
                    ? 'border-emerald-500 bg-emerald-500 text-white'
                    : 'border-red-500 bg-red-500 text-white';
              }
              return (
                <button
                  key={`${q.canonicalId}_${idx}`}
                  onClick={() => {
                    setPracticeIndex(idx);
                    setShowPaletteMobile(false);
                  }}
                  className={`flex h-9 items-center justify-center rounded-lg border text-xs font-bold transition-all ${btnCls} ${
                    isCurrent ? 'ring-2 ring-slate-900 ring-offset-1 dark:ring-white' : ''
                  }`}
                >
                  {idx + 1}
                </button>
              );
            })}
          </div>
        </aside>
      </div>
    </div>
  );
}
