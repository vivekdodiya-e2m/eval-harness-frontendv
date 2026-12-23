import { useEffect, useState } from 'react';
import { Sidebar, MobileTopBar, type PageId } from '@/components/Layout';
import { OverviewPage } from '@/pages/OverviewPage';
import { ChatPage } from '@/pages/ChatPage';
import { RunEvaluationPage } from '@/pages/RunEvaluationPage';
import { HistoryPage } from '@/pages/HistoryPage';
import { ComparePage } from '@/pages/ComparePage';
import { PromptsPage } from '@/pages/PromptsPage';
import { ModelsPage } from '@/pages/ModelsPage';
import { TestCasesPage } from '@/pages/TestCasesPage';
import { SettingsPage } from '@/pages/SettingsPage';
import { LoginPage, type AuthUser } from '@/pages/LoginPage';
import { api } from '@/lib/api';
import { hydrateStore, getSettings } from '@/lib/store';

function App() {
  const [page, setPage] = useState<PageId>(() => {
    const hash = window.location.hash.replace('#', '');
    return (['overview','chat','run','history','compare','prompts','models','cases','settings'].includes(hash) ? hash : 'overview') as PageId;
  });
  const [menuOpen, setMenuOpen] = useState(false);
  const [, setSettingsTick] = useState(0);
  const [ready, setReady] = useState(false);
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);

  useEffect(() => {
    let active = true;
    const token = localStorage.getItem('rlp.authToken');
    const authCheck = token
      ? api.me(token).catch(() => {
          localStorage.removeItem('rlp.authToken');
          return null;
        })
      : Promise.resolve(null);

    Promise.all([authCheck, hydrateStore()]).then(([user]) => {
      if (!active) return;
      setAuthUser(user);
      const theme = getSettings().theme;
      document.documentElement.classList.toggle('dark', theme === 'dark');
      setReady(true);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const onHashChange = () => {
      const hash = window.location.hash.replace('#', '');
      if (['overview', 'chat', 'run', 'history', 'compare', 'prompts', 'models', 'cases', 'settings'].includes(hash)) {
        setPage(hash as PageId);
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    if (window.location.hash.replace('#', '') !== page) {
      window.location.hash = page;
    }
    window.scrollTo({ top: 0 });
  }, [page]);

  if (!ready) return null;

  if (!authUser) {
    return (
      <LoginPage
        onAuth={(token, user) => {
          localStorage.setItem('rlp.authToken', token);
          setAuthUser(user);
        }}
      />
    );
  }

  const settings = getSettings();
  const refreshSettings = () => setSettingsTick((t) => t + 1);

  return (
    <div className="flex h-screen bg-gray-50 text-gray-900 dark:bg-slate-950 dark:text-slate-100">
      <Sidebar page={page} onNavigate={setPage} open={menuOpen} onClose={() => setMenuOpen(false)} />
      <div className="flex min-w-0 flex-1 flex-col">
        <MobileTopBar onOpenMenu={() => setMenuOpen(true)} />
        <main className="flex-1 overflow-y-auto p-4 md:p-6">
          <div className="mx-auto mb-3 flex max-w-6xl items-center justify-end gap-3 text-xs text-gray-500 dark:text-slate-400">
            <span>Signed in as <strong className="text-gray-800 dark:text-slate-200">{authUser.name}</strong></span>
            <button
              type="button"
              onClick={() => {
                localStorage.removeItem('rlp.authToken');
                setAuthUser(null);
              }}
              className="rounded-md border border-gray-200 px-2 py-1 text-xs font-medium text-gray-700 hover:bg-gray-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              Sign out
            </button>
          </div>
          <div className="mx-auto max-w-6xl">
            {page === 'overview' && <OverviewPage onNavigate={setPage} />}
            {page === 'chat' && <ChatPage settings={settings} onSettingsChange={refreshSettings} />}
            {page === 'run' && <RunEvaluationPage onNavigate={setPage} />}
            {page === 'history' && <HistoryPage onNavigate={setPage} />}
            {page === 'compare' && <ComparePage />}
            {page === 'prompts' && <PromptsPage />}
            {page === 'models' && <ModelsPage />}
            {page === 'cases' && <TestCasesPage />}
            {page === 'settings' && <SettingsPage settings={settings} onSettingsChange={refreshSettings} />}
          </div>
        </main>
      </div>
    </div>
  );
}

export default App;
