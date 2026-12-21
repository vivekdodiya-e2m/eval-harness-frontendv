import { useState, useEffect } from 'react';
import {
  LayoutDashboard, MessagesSquare, PlayCircle, History, GitCompare, FileCode2, Cpu, ListChecks, Settings as SettingsIcon, Sun, Moon, FlaskConical, Menu, X,
} from 'lucide-react';
import { getSettings, updateSettings } from '@/lib/store';

export type PageId =
  | 'overview' | 'chat' | 'run' | 'history' | 'compare' | 'prompts' | 'models' | 'cases' | 'settings';

export const NAV_ITEMS: { id: PageId; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'chat', label: 'Support Chat', icon: MessagesSquare },
  { id: 'run', label: 'Run Evaluation', icon: PlayCircle },
  { id: 'history', label: 'Evaluation History', icon: History },
  { id: 'compare', label: 'Version Comparison', icon: GitCompare },
  { id: 'prompts', label: 'Prompt History', icon: FileCode2 },
  { id: 'models', label: 'Model History', icon: Cpu },
  { id: 'cases', label: 'Test Cases', icon: ListChecks },
  { id: 'settings', label: 'Settings', icon: SettingsIcon },
];

export function ThemeToggle() {
  const [theme, setTheme] = useState(getSettings().theme);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', theme === 'dark');
    updateSettings({ theme });
  }, [theme]);

  return (
    <button
      onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
      className="flex w-full items-center justify-center gap-2 rounded-lg border border-gray-200 px-3 py-2 text-xs font-medium text-gray-600 transition-colors hover:bg-gray-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
      aria-label="Toggle theme"
    >
      {theme === 'dark' ? <Sun size={14} /> : <Moon size={14} />}
      {theme === 'dark' ? 'Light mode' : 'Dark mode'}
    </button>
  );
}

export function Sidebar({
  page, onNavigate, open, onClose,
}: {
  page: PageId;
  onNavigate: (p: PageId) => void;
  open: boolean;
  onClose: () => void;
}) {
  return (
    <>
      {open && <div className="fixed inset-0 z-30 bg-gray-900/50 md:hidden" onClick={onClose} />}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-60 flex-col border-r border-gray-200 bg-white transition-transform dark:border-slate-800 dark:bg-slate-900 md:static md:translate-x-0 ${open ? 'translate-x-0' : '-translate-x-full'}`}
      >
        <div className="flex items-center justify-between px-4 py-4">
          <div className="flex items-center gap-2.5">
            <div className="rounded-lg bg-teal-600 p-1.5 text-white">
              <FlaskConical size={18} />
            </div>
            <div className="leading-tight">
              <p className="text-sm font-semibold text-gray-900 dark:text-slate-100">RedTeam Lab</p>
              <p className="text-[11px] text-gray-400 dark:text-slate-500">LLM Evaluation Platform</p>
            </div>
          </div>
          <button className="rounded-lg p-1.5 text-gray-500 hover:bg-gray-100 dark:text-slate-400 dark:hover:bg-slate-800 md:hidden" onClick={onClose} aria-label="Close menu">
            <X size={18} />
          </button>
        </div>
        <nav className="flex-1 space-y-0.5 overflow-y-auto px-3 py-2">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const active = page === id;
            return (
              <button
                key={id}
                onClick={() => { onNavigate(id); onClose(); }}
                className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                  active
                    ? 'bg-teal-50 text-teal-700 dark:bg-teal-500/10 dark:text-teal-400'
                    : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200'
                }`}
              >
                <Icon size={16} className={active ? '' : 'opacity-70'} />
                {label}
              </button>
            );
          })}
        </nav>
        <div className="border-t border-gray-200 p-3 dark:border-slate-800">
          <ThemeToggle />
        </div>
      </aside>
    </>
  );
}

export function MobileTopBar({ onOpenMenu }: { onOpenMenu: () => void }) {
  return (
    <div className="flex items-center gap-3 border-b border-gray-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900 md:hidden">
      <button onClick={onOpenMenu} className="rounded-lg p-1.5 text-gray-600 hover:bg-gray-100 dark:text-slate-300 dark:hover:bg-slate-800" aria-label="Open menu">
        <Menu size={20} />
      </button>
      <span className="text-sm font-semibold text-gray-900 dark:text-slate-100">RedTeam Lab</span>
    </div>
  );
}
