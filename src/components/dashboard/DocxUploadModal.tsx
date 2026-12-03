import { useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, FileUp, Loader2, X } from 'lucide-react';
import { parseDocxFile } from '../../lib/docxParser';
import { useQuizStore } from '../../store/useQuizStore';
import type { DeckData, DeckSlot } from '../../types/quiz';

interface DocxUploadModalProps {
  target: { deckId: string; slot: DeckSlot; title: string } | null;
  onClose: () => void;
}

export function DocxUploadModal({ target, onClose }: DocxUploadModalProps) {
  const { uploadCustomDeck } = useQuizStore();
  const [parsing, setParsing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<{ deck: DeckData; warnings: string[] } | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  if (!target) return null;

  const handleFile = async (file: File) => {
    if (!file.name.toLowerCase().endsWith('.docx')) {
      setError('Vui lòng chọn file định dạng .docx');
      return;
    }
    setParsing(true);
    setError(null);
    setPreview(null);
    try {
      const result = await parseDocxFile(file, target.slot, target.deckId, target.title);
      setPreview(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể đọc file .docx này.');
    } finally {
      setParsing(false);
    }
  };

  const handleConfirm = async () => {
    if (!preview) return;
    await uploadCustomDeck(preview.deck);
    setPreview(null);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Import file .docx — {target.title}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Hỗ trợ đa nguồn: “Đáp án đúng: X”, dấu *A., chữ màu đỏ, highlight, gạch chân.
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <input
          ref={inputRef}
          type="file"
          accept=".docx"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void handleFile(f);
            e.target.value = '';
          }}
        />

        <div
          onClick={() => inputRef.current?.click()}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            const f = e.dataTransfer.files?.[0];
            if (f) void handleFile(f);
          }}
          className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50/70 px-6 py-8 text-center transition-colors hover:border-red-400 hover:bg-red-50/30 dark:border-slate-700 dark:bg-slate-800/40 dark:hover:border-red-500"
        >
          {parsing ? (
            <Loader2 className="mb-2 h-8 w-8 animate-spin text-red-600" />
          ) : (
            <FileUp className="mb-2 h-8 w-8 text-red-600" />
          )}
          <div className="text-sm font-semibold text-slate-800 dark:text-slate-100">
            {parsing ? 'Đang bóc tách cấu trúc XML...' : 'Bấm để chọn hoặc kéo-thả file .docx vào đây'}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Xử lý trực tiếp trên trình duyệt & lưu vào IndexedDB
          </div>
        </div>

        {error && (
          <div className="mt-4 flex items-center gap-2 rounded-xl bg-red-50 px-3.5 py-2.5 text-sm text-red-700 dark:bg-red-950/60 dark:text-red-300">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {preview && (
          <div className="mt-4 space-y-3 rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 dark:border-emerald-900 dark:bg-emerald-950/40">
            <div className="flex items-center gap-2 text-sm font-bold text-emerald-800 dark:text-emerald-300">
              <CheckCircle2 className="h-4 w-4" />
              <span>
                Đọc thành công {preview.deck.questionCount} câu hỏi từ “{preview.deck.sourceFileName}”
              </span>
            </div>
            <div className="text-xs text-emerald-700 dark:text-emerald-400">
              • Tự động khóa thứ tự A-B-C-D cho{' '}
              <b>{preview.deck.questions.filter((q) => q.lockOptionOrder).length}</b> câu dạng “Cả
              A, B, C”.
            </div>
            {preview.warnings.length > 0 && (
              <div className="max-h-24 overflow-y-auto rounded-lg bg-amber-50 p-2 text-xs text-amber-800 dark:bg-amber-950/50 dark:text-amber-300">
                <b>Lưu ý ({preview.warnings.length}):</b> {preview.warnings.slice(0, 3).join(' | ')}
              </div>
            )}
            <div className="flex justify-end gap-2 pt-1">
              <button
                onClick={() => setPreview(null)}
                className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                Chọn lại
              </button>
              <button
                onClick={() => void handleConfirm()}
                className="rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700"
              >
                Lưu bộ đề này
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
