import {
  AlertTriangle,
  BookOpen,
  Clock,
  Database,
  Home,
  Moon,
  Search,
  Sun,
} from 'lucide-react';
import { useQuizStore } from '../../store/useQuizStore';
import type { AppView } from '../../types/quiz';

interface HeaderProps {
  onOpenBackup: () => void;
}

export function Header({ onOpenBackup }: HeaderProps) {
  const { view, setView, darkMode, toggleDarkMode, mastery, openExamSetup } = useQuizStore();

  const mistakeCount = Object.values(mastery).filter((m) => m.inMistakeBank).length;

  const navItems: Array<{ id: AppView; label: string; icon: typeof Home; badge?: number }> = [
    { id: 'dashboard', label: 'Trang chủ', icon: Home },
    { id: 'exam-setup', label: 'Thi thử', icon: Clock },
    { id: 'mistakes', label: 'Câu sai & Sao', icon: AlertTriangle, badge: mistakeCount },
    { id: 'search', label: 'Tra cứu', icon: Search },
  ];

  const handleNav = (id: AppView) => {
    if (id === 'exam-setup') {
      openExamSetup('all-merged');
    } else {
      setView(id);
    }
  };

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/85 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/85">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
        <button
          onClick={() => setView('dashboard')}
          className="flex items-center gap-2.5 text-left transition-opacity hover:opacity-85"
        >
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-red-600 to-rose-700 text-white shadow-sm">
            <BookOpen className="h-5 w-5" />
          </div>
          <div>
            <div className="text-sm font-bold tracking-tight text-slate-900 sm:text-base dark:text-white">
              Lịch Sử Đảng
            </div>
            <div className="hidden text-[11px] font-medium text-slate-500 sm:block dark:text-slate-400">
              Luyện tập & Thi thử Trắc nghiệm
            </div>
          </div>
        </button>

        <nav className="hidden items-center gap-1 md:flex">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active =
              view === item.id ||
              (item.id === 'exam-setup' && view === 'exam') ||
              (item.id === 'dashboard' && view === 'practice');
            return (
              <button
                key={item.id}
                onClick={() => handleNav(item.id)}
                className={`relative flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                  active
                    ? 'bg-red-50 text-red-700 dark:bg-red-950/60 dark:text-red-300'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{item.label}</span>
                {item.badge !== undefined && item.badge > 0 && (
                  <span className="ml-0.5 rounded-full bg-red-600 px-1.5 py-0.5 text-[10px] font-bold leading-none text-white">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-1.5">
          <button
            onClick={onOpenBackup}
            title="Sao lưu / Khôi phục tiến độ"
            className="flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Database className="h-4 w-4" />
            <span className="hidden sm:inline">Sao lưu</span>
          </button>

          <button
            onClick={toggleDarkMode}
            title={darkMode ? 'Chuyển sang chế độ Sáng' : 'Chuyển sang chế độ Tối'}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            {darkMode ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Mobile Bottom-style compact tab strip */}
      <div className="flex border-t border-slate-200/80 px-2 py-1 md:hidden dark:border-slate-800">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = view === item.id || (item.id === 'exam-setup' && view === 'exam');
          return (
            <button
              key={item.id}
              onClick={() => handleNav(item.id)}
              className={`flex flex-1 items-center justify-center gap-1 rounded-lg py-1.5 text-xs font-medium transition-colors ${
                active
                  ? 'bg-red-50 text-red-700 dark:bg-red-950/60 dark:text-red-300'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{item.label}</span>
              {item.badge !== undefined && item.badge > 0 && (
                <span className="rounded-full bg-red-600 px-1.5 text-[10px] font-bold text-white">
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </header>
  );
}
