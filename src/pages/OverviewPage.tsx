import {
  Activity, Bot, CheckCircle2, ClipboardList, Cpu, Gauge, RotateCcw, TrendingUp, XCircle, Zap,
} from 'lucide-react';
import { Card, CardHeader, MetricCard, PageHeader, Badge } from '@/components/ui';
import { ScoreTrendChart, PromptPerformanceChart } from '@/components/charts';
import { getLatestRun, getModelHistory, getPromptVersions, getRuns, getSettings } from '@/lib/store';

export function OverviewPage({ onNavigate }: { onNavigate: (p: any) => void }) {
  const runs = getRuns();
  const latest = getLatestRun();
  const settings = getSettings();
  const prompts = getPromptVersions();
  const modelHistory = getModelHistory();

  const totalCases = runs.reduce((s, r) => s + r.totalCases, 0);
  const avgScore = runs.length === 0 ? 0 : Math.round(runs.reduce((s, r) => s + r.overallScore, 0) / runs.length);
  const passedRuns = runs.filter((r) => r.status === 'passed').length;
  const failedRuns = runs.filter((r) => r.status === 'failed').length;
  const totalRegressions = runs.reduce((s, r) => s + r.regressions, 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Overview"
        subtitle="Health of the Northbeam Digital support bot across models and prompt versions."
      />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <MetricCard label="Evaluation runs" value={runs.length} icon={<Activity size={18} />} tone="blue" />
        <MetricCard label="Test cases executed" value={totalCases} icon={<ClipboardList size={18} />} tone="violet" />
        <MetricCard label="Latest score" value={latest ? `${latest.overallScore}%` : '—'} sub={latest?.id} icon={<Gauge size={18} />} tone={latest && latest.overallScore >= 80 ? 'green' : 'amber'} />
        <MetricCard label="Avg quality score" value={`${avgScore}%`} icon={<TrendingUp size={18} />} tone="green" />
        <MetricCard label="Regressions" value={totalRegressions} icon={<RotateCcw size={18} />} tone="red" />
        <MetricCard label="Passed runs" value={passedRuns} icon={<CheckCircle2 size={18} />} tone="green" />
        <MetricCard label="Failed runs" value={failedRuns} icon={<XCircle size={18} />} tone="red" />
        <MetricCard
          label="Active config"
          value={latest ? `${latest.modelId === 'gpt-4.1' ? 'GPT-4.1' : latest.modelId === 'gpt-4.1-mini' ? 'GPT-4.1-mini' : 'Claude Sonnet'}` : '—'}
          sub={`Prompt ${settings.selectedPromptVersionId}`}
          icon={<Cpu size={18} />}
          tone="blue"
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader title="Score trend" subtitle="Overall, judge, and exact-match scores across runs" />
          <div className="p-4 text-gray-400 dark:text-slate-500">
            {runs.length === 0 ? <p className="py-16 text-center text-sm">No runs yet.</p> : <ScoreTrendChart runs={runs} />}
          </div>
        </Card>
        <Card>
          <CardHeader title="Prompt performance" subtitle="Average score per prompt version" />
          <div className="p-4 text-gray-400 dark:text-slate-500">
            <PromptPerformanceChart runs={runs} promptIds={prompts.map((p) => p.id)} />
          </div>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader title="Latest run" subtitle={latest ? new Date(latest.timestamp).toLocaleString() : undefined} />
          <div className="space-y-3 p-5 text-sm">
            {latest ? (
              <>
                <div className="flex justify-between"><span className="text-gray-500 dark:text-slate-400">Run</span><span className="font-medium text-gray-900 dark:text-slate-100">{latest.id}</span></div>
                <div className="flex justify-between"><span className="text-gray-500 dark:text-slate-400">Score</span><Badge tone={latest.overallScore >= 80 ? 'green' : 'red'}>{latest.overallScore}%</Badge></div>
                <div className="flex justify-between"><span className="text-gray-500 dark:text-slate-400">Cases</span><span className="text-gray-900 dark:text-slate-100">{latest.passedCases}/{latest.totalCases} passed</span></div>
                <div className="flex justify-between"><span className="text-gray-500 dark:text-slate-400">Prompt</span><Badge tone="violet">v{latest.promptVersionId.replace('v', '')}</Badge></div>
                <button onClick={() => onNavigate('run')} className="mt-1 w-full rounded-lg bg-teal-600 px-3 py-2 text-xs font-medium text-white hover:bg-teal-700">Run a new evaluation</button>
              </>
            ) : (
              <p className="text-gray-500 dark:text-slate-400">No evaluation runs yet.</p>
            )}
          </div>
        </Card>

        <Card>
          <CardHeader title="Models" subtitle="Runs and average score per model" />
          <div className="space-y-3 p-5">
            {modelHistory.map((m) => (
              <div key={m.id} className="flex items-center justify-between gap-3 text-sm">
                <div className="flex items-center gap-2">
                  <Bot size={15} className="text-gray-400" />
                  <div>
                    <p className="font-medium text-gray-900 dark:text-slate-100">{m.name}</p>
                    <p className="text-xs text-gray-400">{m.provider} · {m.runCount} runs</p>
                  </div>
                </div>
                {m.avgScore != null ? <Badge tone={m.avgScore >= 80 ? 'green' : m.avgScore >= 50 ? 'amber' : 'red'}>{m.avgScore}%</Badge> : <Badge tone="gray">No runs</Badge>}
              </div>
            ))}
          </div>
        </Card>

        <Card>
          <CardHeader title="Quick actions" subtitle="Jump into the demo workflow" />
          <div className="space-y-2 p-5 text-sm">
            {([
              { label: 'Chat with the support bot', page: 'chat', icon: Bot },
              { label: 'Run an evaluation', page: 'run', icon: Zap },
              { label: 'Compare two runs', page: 'compare', icon: Activity },
              { label: 'Review prompt versions', page: 'prompts', icon: ClipboardList },
            ] as const).map(({ label, page, icon: Icon }) => (
              <button
                key={page}
                onClick={() => onNavigate(page)}
                className="flex w-full items-center gap-2.5 rounded-lg border border-gray-200 px-3 py-2.5 text-left text-gray-700 transition-colors hover:border-teal-400 hover:bg-teal-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <Icon size={15} className="text-teal-600 dark:text-teal-400" />
                {label}
              </button>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
