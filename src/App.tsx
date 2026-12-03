import { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { useQuizStore } from './store/useQuizStore';
import { Header } from './components/layout/Header';
import { BackupModal } from './components/layout/BackupModal';
import { DashboardView } from './components/dashboard/DashboardView';
import { PracticeView } from './components/quiz/PracticeView';
import { ExamSetupView } from './components/quiz/ExamSetupView';
import { ExamView } from './components/quiz/ExamView';
import { MistakeBankView } from './components/mistakes/MistakeBankView';
import { SearchView } from './components/browser/SearchView';

export function App() {
  const { initApp, loading, view } = useQuizStore();
  const [backupOpen, setBackupOpen] = useState(false);

  useEffect(() => {
    void initApp();
  }, [initApp]);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 transition-colors dark:bg-slate-950 dark:text-slate-100">
      <Header onOpenBackup={() => setBackupOpen(true)} />

      <main className="pb-14">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-24 text-slate-500">
            <Loader2 className="h-8 w-8 animate-spin text-red-600" />
            <p className="mt-3 text-sm font-medium">Đang tải ngân hàng câu hỏi Lịch sử Đảng...</p>
          </div>
        ) : (
          <>
            {view === 'dashboard' && <DashboardView />}
            {view === 'practice' && <PracticeView />}
            {view === 'exam-setup' && <ExamSetupView />}
            {view === 'exam' && <ExamView />}
            {view === 'mistakes' && <MistakeBankView />}
            {view === 'search' && <SearchView />}
          </>
        )}
      </main>

      <BackupModal open={backupOpen} onClose={() => setBackupOpen(false)} />
    </div>
  );
}

export default App;
