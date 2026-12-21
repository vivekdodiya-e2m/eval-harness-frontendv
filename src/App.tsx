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
import { hydrateStore, getSettings } from '@/lib/store';

function App() {
  const [page, setPage] = useState<PageId>(() => {
    const hash = window.location.hash.replace('#', '');
    return (['overview','chat','run','history','compare','prompts','models','cases','settings'].includes(hash) ? hash : 'overview') as PageId;
  });
  const [menuOpen, setMenuOpen] = useState(false);
  const [, setSettingsTick] = useState(0);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let active = true;
    hydrateStore().finally(() => {
      if (!active) return;
      const theme = getSettings().theme;
      document.documentElement.classList.toggle('dark', theme === 'dark');
      setReady(true);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    window.location.hash = page;
    window.scrollTo({ top: 0 });
  }, [page]);

  if (!ready) return null;

  const settings = getSettings();
  const refreshSettings = () => setSettingsTick((t) => t + 1);

  return (
    <div className="flex h-screen bg-gray-50 text-gray-900 dark:bg-slate-950 dark:text-slate-100">
      <Sidebar page={page} onNavigate={setPage} open={menuOpen} onClose={() => setMenuOpen(false)} />
      <div className="flex min-w-0 flex-1 flex-col">
        <MobileTopBar onOpenMenu={() => setMenuOpen(true)} />
        <main className="flex-1 overflow-y-auto p-4 md:p-6">
          <div className="mx-auto max-w-6xl">
            {page === 'overview' && <OverviewPage onNavigate={setPage} />}
            {page === 'chat' && <ChatPage settings={settings} onSettingsChange={refreshSettings} />}
            {page === 'run' && <RunEvaluationPage onNavigate={setPage} />}
            {page === 'history' && <HistoryPage />}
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
