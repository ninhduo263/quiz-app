import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  Flag,
  RotateCcw,
  Send,
  XCircle,
} from 'lucide-react';
import { prepareQuestions, useQuizStore } from '../../store/useQuizStore';

function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function ExamView() {
  const {
    examSession,
    selectExamAnswer,
    toggleExamFlag,
    setExamIndex,
    tickExamTimer,
    submitExam,
    startPractice,
    setView,
  } = useQuizStore();

  const [confirmSubmit, setConfirmSubmit] = useState(false);
  const [reviewFilter, setReviewFilter] = useState<'all' | 'wrong' | 'correct'>('all');

  useEffect(() => {
    if (!examSession || examSession.submitted) return;
    const id = window.setInterval(() => {
      tickExamTimer();
    }, 1000);
    return () => window.clearInterval(id);
  }, [examSession, tickExamTimer]);

  if (!examSession) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <p className="text-slate-600 dark:text-slate-400">Chưa có bài thi nào đang mở.</p>
        <button
          onClick={() => setView('exam-setup')}
          className="mt-4 rounded-xl bg-red-600 px-5 py-2.5 text-sm font-semibold text-white"
        >
          Thiết lập bài thi mới
        </button>
      </div>
    );
  }

  // ==================== EXAM RESULT / REVIEW SCREEN ====================
  if (examSession.submitted && examSession.result) {
    const res = examSession.result;
    const wrongQuestions = examSession.questions.filter(
      (q) => examSession.answers[q.canonicalId] !== q.displayCorrectKey
    );

    const filteredQs = examSession.questions.filter((q) => {
      const isRight = examSession.answers[q.canonicalId] === q.displayCorrectKey;
      if (reviewFilter === 'wrong') return !isRight;
      if (reviewFilter === 'correct') return isRight;
      return true;
    });

    return (
      <div className="mx-auto max-w-4xl space-y-6 px-4 py-6">
        <div className="rounded-3xl border border-slate-200 bg-white p-6 text-center shadow-xs sm:p-8 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
            Kết quả bài thi thử
          </div>
          <h1 className="mt-1 text-lg font-bold text-slate-900 sm:text-xl dark:text-white">
            {res.deckTitle}
          </h1>

          <div
            className={`mt-4 text-5xl font-black tracking-tight ${
              res.score10 >= 8
                ? 'text-emerald-600 dark:text-emerald-400'
                : res.score10 >= 5
                  ? 'text-amber-600 dark:text-amber-400'
                  : 'text-red-600 dark:text-red-400'
            }`}
          >
            {res.score10.toFixed(2)}
            <span className="text-xl font-bold text-slate-400"> / 10</span>
          </div>

          <div className="mx-auto mt-5 grid max-w-md grid-cols-3 gap-3">
            <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800">
              <div className="text-xs text-slate-500">Số câu đúng</div>
              <div className="mt-0.5 text-lg font-extrabold text-emerald-600">
                {res.correctCount}/{res.totalQuestions}
              </div>
            </div>
            <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800">
              <div className="text-xs text-slate-500">Sai / Bỏ trống</div>
              <div className="mt-0.5 text-lg font-extrabold text-red-600">
                {res.totalQuestions - res.correctCount}
              </div>
            </div>
            <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800">
              <div className="text-xs text-slate-500">Thời gian</div>
              <div className="mt-0.5 text-lg font-extrabold text-slate-900 dark:text-white">
                {formatTime(res.durationSeconds)}
              </div>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap justify-center gap-2.5">
            {wrongQuestions.length > 0 && (
              <button
                onClick={() =>
                  startPractice({
                    deckId: examSession.deckId,
                    title: `Ôn lại ${wrongQuestions.length} câu sai từ bài thi`,
                    questions: prepareQuestions(wrongQuestions, {
                      shuffleQuestions: true,
                      shuffleOptions: true,
                    }),
                    isMistakeReview: true,
                  })
                }
                className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-red-700"
              >
                <RotateCcw className="h-4 w-4" />
                Luyện lại {wrongQuestions.length} câu sai ngay
              </button>
            )}
            <button
              onClick={() => setView('exam-setup')}
              className="rounded-xl border border-slate-300 px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Thi đề mới
            </button>
            <button
              onClick={() => setView('dashboard')}
              className="rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white dark:bg-white dark:text-slate-900"
            >
              Về Trang chủ
            </button>
          </div>
        </div>

        {/* Filter bar */}
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            Chi tiết bài làm ({filteredQs.length} câu)
          </h2>
          <div className="flex gap-1.5">
            {(
              [
                ['all', `Tất cả (${examSession.questions.length})`],
                ['wrong', `Câu sai (${wrongQuestions.length})`],
                ['correct', `Câu đúng (${res.correctCount})`],
              ] as const
            ).map(([k, lbl]) => (
              <button
                key={k}
                onClick={() => setReviewFilter(k)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                  reviewFilter === k
                    ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                    : 'bg-white text-slate-600 border border-slate-200 dark:bg-slate-900 dark:border-slate-700 dark:text-slate-300'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
        </div>

        {/* Review list */}
        <div className="space-y-4">
          {filteredQs.map((q) => {
            const idx = examSession.questions.indexOf(q);
            const picked = examSession.answers[q.canonicalId];
            const isRight = picked === q.displayCorrectKey;
            return (
              <div
                key={`${q.canonicalId}_${idx}`}
                className={`rounded-2xl border bg-white p-5 dark:bg-slate-900 ${
                  isRight
                    ? 'border-emerald-200 dark:border-emerald-900/70'
                    : 'border-red-200 dark:border-red-900/70'
                }`}
              >
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-500">
                    Câu {idx + 1} {q.deckTitle ? `• ${q.deckTitle}` : ''}
                  </span>
                  {isRight ? (
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-600">
                      <CheckCircle2 className="h-4 w-4" /> Đúng
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-red-600">
                      <XCircle className="h-4 w-4" /> {picked ? `Bạn chọn ${picked}` : 'Bỏ trống'} •
                      Đáp án: {q.displayCorrectKey}
                    </span>
                  )}
                </div>
                <p className="text-sm font-bold text-slate-900 dark:text-white">{q.content}</p>
                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  {q.displayOptions.map((o) => {
                    const isOptRight = o.displayKey === q.displayCorrectKey;
                    const isOptPicked = o.displayKey === picked;
                    return (
                      <div
                        key={o.displayKey}
                        className={`rounded-xl border px-3 py-2 text-xs font-medium ${
                          isOptRight
                            ? 'border-emerald-500 bg-emerald-50 text-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200'
                            : isOptPicked
                              ? 'border-red-400 bg-red-50 text-red-900 dark:bg-red-950/50 dark:text-red-200'
                              : 'border-slate-200 text-slate-600 dark:border-slate-800 dark:text-slate-400'
                        }`}
                      >
                        <b>{o.displayKey}.</b> {o.text}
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

  // ==================== ACTIVE EXAM SCREEN ====================
  const total = examSession.questions.length;
  const currentQ = examSession.questions[examSession.currentIndex];
  const answeredCount = Object.keys(examSession.answers).length;
  const isFlagged = Boolean(examSession.flagged[currentQ.canonicalId]);
  const isLowTime = examSession.remainingSeconds <= 60;
  const isWarnTime = examSession.remainingSeconds <= 300 && !isLowTime;

  return (
    <div className="mx-auto max-w-6xl px-4 py-5">
      {/* Top sticky bar */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div>
          <h1 className="text-sm font-bold text-slate-900 sm:text-base dark:text-white">
            {examSession.deckTitle}
          </h1>
          <div className="text-xs text-slate-500 dark:text-slate-400">
            Đã chọn {answeredCount}/{total} câu
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-extrabold tabular-nums ${
              isLowTime
                ? 'animate-pulse bg-red-600 text-white'
                : isWarnTime
                  ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                  : 'bg-slate-100 text-slate-900 dark:bg-slate-800 dark:text-white'
            }`}
          >
            <Clock className="h-4 w-4" />
            {formatTime(examSession.remainingSeconds)}
          </div>

          <button
            onClick={() => setConfirmSubmit(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-4 py-2 text-sm font-bold text-white hover:bg-red-700"
          >
            <Send className="h-4 w-4" />
            Nộp bài
          </button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_290px]">
        {/* Question Card */}
        <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-7 dark:border-slate-800 dark:bg-slate-900">
          <div>
            <div className="mb-4 flex items-center justify-between">
              <span className="rounded-lg bg-red-50 px-2.5 py-1 text-xs font-bold text-red-700 dark:bg-red-950/60 dark:text-red-300">
                Câu {examSession.currentIndex + 1} / {total}
              </span>
              <button
                onClick={() => toggleExamFlag(currentQ.canonicalId)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors ${
                  isFlagged
                    ? 'border-amber-400 bg-amber-50 text-amber-700 dark:border-amber-700 dark:bg-amber-950/50 dark:text-amber-300'
                    : 'border-slate-200 text-slate-500 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-400'
                }`}
              >
                <Flag className={`h-3.5 w-3.5 ${isFlagged ? 'fill-amber-400' : ''}`} />
                {isFlagged ? 'Đã cắm cờ xem lại' : 'Cắm cờ xem lại'}
              </button>
            </div>

            <h2 className="text-base font-bold leading-relaxed text-slate-900 sm:text-lg dark:text-white">
              {currentQ.content}
            </h2>

            <div className="mt-6 space-y-3">
              {currentQ.displayOptions.map((opt) => {
                const picked = examSession.answers[currentQ.canonicalId] === opt.displayKey;
                return (
                  <button
                    key={opt.displayKey}
                    onClick={() => selectExamAnswer(currentQ.canonicalId, opt.displayKey)}
                    className={`flex w-full items-start gap-3.5 rounded-xl border p-4 text-left transition-all ${
                      picked
                        ? 'border-red-600 bg-red-50/70 ring-1 ring-red-600 dark:border-red-500 dark:bg-red-950/40'
                        : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:hover:bg-slate-800'
                    }`}
                  >
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-extrabold ${
                        picked
                          ? 'bg-red-600 text-white'
                          : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200'
                      }`}
                    >
                      {opt.displayKey}
                    </span>
                    <span className="flex-1 pt-0.5 text-sm font-medium leading-relaxed sm:text-[15px]">
                      {opt.text}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-7 flex items-center justify-between border-t border-slate-100 pt-4 dark:border-slate-800">
            <button
              disabled={examSession.currentIndex === 0}
              onClick={() => setExamIndex(examSession.currentIndex - 1)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:text-slate-200"
            >
              <ArrowLeft className="h-4 w-4" />
              Câu trước
            </button>
            <button
              disabled={examSession.currentIndex === total - 1}
              onClick={() => setExamIndex(examSession.currentIndex + 1)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-5 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-40 dark:bg-white dark:text-slate-900"
            >
              Câu tiếp
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Palette */}
        <aside className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-500">
            Phiếu trả lời ({answeredCount}/{total})
          </h3>
          <div className="grid max-h-[420px] grid-cols-5 gap-1.5 overflow-y-auto pr-1">
            {examSession.questions.map((q, idx) => {
              const hasAns = Boolean(examSession.answers[q.canonicalId]);
              const flagged = Boolean(examSession.flagged[q.canonicalId]);
              const isCurr = idx === examSession.currentIndex;

              let cls =
                'border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300';
              if (flagged) {
                cls = 'border-amber-400 bg-amber-400 text-slate-950';
              } else if (hasAns) {
                cls = 'border-blue-600 bg-blue-600 text-white';
              }

              return (
                <button
                  key={`${q.canonicalId}_${idx}`}
                  onClick={() => setExamIndex(idx)}
                  className={`flex h-9 items-center justify-center rounded-lg border text-xs font-bold ${cls} ${
                    isCurr ? 'ring-2 ring-slate-900 ring-offset-1 dark:ring-white' : ''
                  }`}
                >
                  {idx + 1}
                </button>
              );
            })}
          </div>
          <div className="mt-4 flex flex-wrap gap-3 border-t border-slate-100 pt-3 text-[11px] text-slate-500 dark:border-slate-800">
            <span className="flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-xs bg-blue-600" /> Đã chọn
            </span>
            <span className="flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-xs bg-amber-400" /> Cắm cờ
            </span>
            <span className="flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-xs border border-slate-300 bg-slate-50" /> Chưa
              làm
            </span>
          </div>
        </aside>
      </div>

      {/* Confirm Submit Modal */}
      {confirmSubmit && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-2xl dark:border-slate-800 dark:bg-slate-900">
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">Xác nhận nộp bài?</h3>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
              Bạn đã trả lời <b>{answeredCount}/{total}</b> câu hỏi.
              {answeredCount < total && (
                <span className="mt-1 block font-semibold text-amber-600 dark:text-amber-400">
                  Còn {total - answeredCount} câu chưa chọn đáp án!
                </span>
              )}
            </p>
            <div className="mt-6 flex justify-center gap-2.5">
              <button
                onClick={() => setConfirmSubmit(false)}
                className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-200"
              >
                Làm tiếp
              </button>
              <button
                onClick={() => {
                  setConfirmSubmit(false);
                  submitExam();
                }}
                className="rounded-xl bg-red-600 px-5 py-2 text-sm font-bold text-white hover:bg-red-700"
              >
                Nộp bài ngay
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
