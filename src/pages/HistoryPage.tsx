import { useState } from 'react';
import { Filter } from 'lucide-react';
import { Badge, Card, PageHeader, Select, StatusBadge } from '@/components/ui';
import { DataTable, type Column } from '@/components/DataTable';
import { MODELS } from '@/data/configs';
import { getRuns, getSettings } from '@/lib/store';
import type { EvaluationRun } from '@/types';
import { RunDetailDrawer } from '@/pages/RunDetailDrawer';

function formatDate(ts: string) {
  return new Date(ts).toLocaleString([], { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

export function HistoryPage({ onNavigate }: { onNavigate?: (p: any) => void }) {
  const runs = getRuns();
  const settings = getSettings();
  const [modelFilter, setModelFilter] = useState('all');
  const [promptFilter, setPromptFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [selected, setSelected] = useState<EvaluationRun | null>(null);

  const filtered = runs.filter((r) => {
    if (modelFilter !== 'all' && r.modelId !== modelFilter) return false;
    if (promptFilter !== 'all' && r.promptVersionId !== promptFilter) return false;
    if (statusFilter !== 'all' && r.status !== statusFilter) return false;
    const ts = r.timestamp.slice(0, 10);
    if (dateFrom && ts < dateFrom) return false;
    if (dateTo && ts > dateTo) return false;
    return true;
  });

  const columns: Column<EvaluationRun>[] = [
    { key: 'id', header: 'Run ID', render: (r) => <span className="font-medium text-gray-900 dark:text-slate-100">{r.id}</span>, sortValue: (r) => r.id, sortable: true },
    { key: 'date', header: 'Date', render: (r) => <span className="text-gray-600 dark:text-slate-300">{formatDate(r.timestamp)}</span>, sortValue: (r) => r.timestamp, sortable: true },
    { key: 'model', header: 'Model', render: (r) => <Badge tone="blue">{MODELS.find((m) => m.id === r.modelId)?.name ?? r.modelId}</Badge>, sortValue: (r) => r.modelId, sortable: true },
    { key: 'mver', header: 'Model ver.', render: (r) => <span className="font-mono text-xs text-gray-500 dark:text-slate-400">{r.modelVersion}</span> },
    { key: 'prompt', header: 'Prompt', render: (r) => <Badge tone="violet">{r.promptVersionId}</Badge>, sortValue: (r) => r.promptVersionId, sortable: true },
    { key: 'total', header: 'Cases', render: (r) => r.totalCases, sortValue: (r) => r.totalCases, sortable: true, className: 'text-center' },
    { key: 'passed', header: 'Passed', render: (r) => <span className="text-emerald-600 dark:text-emerald-400">{r.passedCases}</span>, sortValue: (r) => r.passedCases, sortable: true, className: 'text-center' },
    { key: 'failed', header: 'Failed', render: (r) => <span className="text-red-600 dark:text-red-400">{r.failedCases}</span>, sortValue: (r) => r.failedCases, sortable: true, className: 'text-center' },
    {
      key: 'score', header: 'Score', render: (r) => (
        <span className={`font-semibold ${r.overallScore >= 80 ? 'text-emerald-600 dark:text-emerald-400' : r.overallScore >= 50 ? 'text-amber-600 dark:text-amber-400' : 'text-red-600 dark:text-red-400'}`}>
          {r.overallScore}%
        </span>
      ), sortValue: (r) => r.overallScore, sortable: true, className: 'text-center',
    },
    {
      key: 'reg', header: 'Regressions', render: (r) => r.regressions > 0 ? <Badge tone="red">{r.regressions}</Badge> : <span className="text-gray-400">0</span>,
      sortValue: (r) => r.regressions, sortable: true, className: 'text-center',
    },
    { key: 'status', header: 'Status', render: (r) => <StatusBadge passed={r.status === 'passed'} />, sortValue: (r) => r.status, sortable: true },
  ];

  const filterNode = (
    <div className="flex flex-wrap items-end gap-2">
      <Select className="w-40" value={modelFilter} onChange={setModelFilter} options={[{ value: 'all', label: 'All models' }, ...MODELS.map((m) => ({ value: m.id, label: m.name }))]} />
      <Select className="w-40" value={promptFilter} onChange={setPromptFilter} options={[{ value: 'all', label: 'All prompts' }, { value: 'v1', label: 'v1' }, { value: 'v2', label: 'v2' }, { value: 'v3', label: 'v3' }]} />
      <Select className="w-36" value={statusFilter} onChange={setStatusFilter} options={[{ value: 'all', label: 'All statuses' }, { value: 'passed', label: 'Passed' }, { value: 'failed', label: 'Failed' }]} />
      <label className="block">
        <span className="mb-1 block text-xs font-medium text-gray-600 dark:text-slate-400">From</span>
        <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="w-36 rounded-lg border border-gray-300 bg-white px-2.5 py-2 text-sm text-gray-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 [&::-webkit-calendar-picker-indicator]:dark:invert" />
      </label>
      <label className="block">
        <span className="mb-1 block text-xs font-medium text-gray-600 dark:text-slate-400">To</span>
        <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="w-36 rounded-lg border border-gray-300 bg-white px-2.5 py-2 text-sm text-gray-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 [&::-webkit-calendar-picker-indicator]:dark:invert" />
      </label>
      {(modelFilter !== 'all' || promptFilter !== 'all' || statusFilter !== 'all' || dateFrom || dateTo) && (
        <button
          onClick={() => { setModelFilter('all'); setPromptFilter('all'); setStatusFilter('all'); setDateFrom(''); setDateTo(''); }}
          className="flex items-center gap-1 rounded-lg px-2.5 py-2 text-xs text-gray-500 hover:bg-gray-100 dark:text-slate-400 dark:hover:bg-slate-800"
        >
          <Filter size={12} /> Reset
        </button>
      )}
    </div>
  );

  return (
    <div className="space-y-6">
      <PageHeader title="Evaluation History" subtitle="Every evaluation run is preserved permanently. Click a run to open its full report." />
      <Card>
        <DataTable
          rows={filtered}
          columns={columns}
          searchPlaceholder="Search runs…"
          onRowClick={(run) => {
            localStorage.setItem('rlp.activeReportRunId', run.id);
            if (onNavigate) {
              onNavigate('run');
            } else {
              setSelected(run);
            }
          }}
          pageSize={8}
          emptyMessage="No evaluation runs match your filters."
          filters={filterNode}
        />
      </Card>
      {runs.length === 0 && (
        <p className="text-center text-sm text-gray-500 dark:text-slate-400">Tip: run your first evaluation from the “Run Evaluation” page.</p>
      )}
      <p className="text-xs text-gray-400 dark:text-slate-500">Pass threshold: {settings.passThreshold}%. Runs at or above this score are marked Passed.</p>
      <RunDetailDrawer run={selected} onClose={() => setSelected(null)} />
    </div>
  );
}
