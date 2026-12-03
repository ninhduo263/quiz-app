import { useRef, useState } from 'react';
import { CheckCircle2, Download, RotateCcw, Upload, X } from 'lucide-react';
import { useQuizStore } from '../../store/useQuizStore';
import type { BackupPayload } from '../../types/quiz';

interface BackupModalProps {
  open: boolean;
  onClose: () => void;
}

export function BackupModal({ open, onClose }: BackupModalProps) {
  const { exportBackup, importBackup, resetAllProgress, mastery, examHistory } = useQuizStore();
  const [message, setMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  if (!open) return null;

  const handleExport = () => {
    const payload = exportBackup();
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `lsd-tien-do-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setMessage({ type: 'ok', text: 'Đã tải xuống file sao lưu tiến độ (.json).' });
  };

  const handleImport = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as BackupPayload;
      await importBackup(parsed);
      setMessage({ type: 'ok', text: 'Khôi phục dữ liệu học tập thành công!' });
    } catch (err) {
      setMessage({
        type: 'err',
        text: err instanceof Error ? err.message : 'File sao lưu không hợp lệ.',
      });
    }
  };

  const handleReset = async () => {
    await resetAllProgress();
    setConfirmReset(false);
    setMessage({ type: 'ok', text: 'Đã đặt lại toàn bộ tiến độ và lịch sử thi.' });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            Sao lưu & Khôi phục tiến độ
          </h2>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <p className="mb-4 text-sm text-slate-600 dark:text-slate-400">
          Tiến độ học tập được lưu cục bộ trên trình duyệt này ({Object.keys(mastery).length} câu đã
          làm, {examHistory.length} bài thi). Bạn có thể xuất file JSON để chuyển sang điện thoại
          hoặc máy tính khác.
        </p>

        {message && (
          <div
            className={`mb-4 flex items-center gap-2 rounded-xl px-3.5 py-2.5 text-sm font-medium ${
              message.type === 'ok'
                ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                : 'bg-red-50 text-red-700 dark:bg-red-950/60 dark:text-red-300'
            }`}
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{message.text}</span>
          </div>
        )}

        <div className="space-y-3">
          <button
            onClick={handleExport}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-slate-800 dark:bg-white dark:text-slate-900 dark:hover:bg-slate-100"
          >
            <Download className="h-4 w-4" />
            Xuất file sao lưu (.json)
          </button>

          <input
            ref={fileRef}
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleImport(f);
              e.target.value = '';
            }}
          />
          <button
            onClick={() => fileRef.current?.click()}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <Upload className="h-4 w-4" />
            Khôi phục từ file (.json)
          </button>

          <div className="border-t border-slate-200 pt-3 dark:border-slate-800">
            {!confirmReset ? (
              <button
                onClick={() => setConfirmReset(true)}
                className="flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2 text-xs font-medium text-red-600 transition-colors hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Xóa toàn bộ lịch sử học tập
              </button>
            ) : (
              <div className="rounded-xl bg-red-50 p-3 text-center dark:bg-red-950/40">
                <p className="mb-2 text-xs font-medium text-red-700 dark:text-red-300">
                  Bạn chắc chắn muốn xóa toàn bộ tiến độ & sổ tay câu sai?
                </p>
                <div className="flex justify-center gap-2">
                  <button
                    onClick={() => setConfirmReset(false)}
                    className="rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  >
                    Hủy
                  </button>
                  <button
                    onClick={() => void handleReset()}
                    className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700"
                  >
                    Xác nhận xóa
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
