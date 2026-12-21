import { Cpu } from 'lucide-react';
import { Badge, Card, CardHeader, PageHeader } from '@/components/ui';
import { getModelHistory, getRuns } from '@/lib/store';

export function ModelsPage() {
  const history = getModelHistory();
  const runs = getRuns();

  return (
    <div className="space-y-6">
      <PageHeader title="Model History" subtitle="Every model used across evaluation runs, with its track record." />
      <Card>
        <CardHeader title="Models" subtitle="Derived from all stored evaluation runs" />
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-gray-200 text-xs uppercase tracking-wide text-gray-500 dark:border-slate-800 dark:text-slate-400">
                <th className="px-5 py-2.5 font-medium">Model</th>
                <th className="px-5 py-2.5 font-medium">Provider</th>
                <th className="px-5 py-2.5 font-medium">Version</th>
                <th className="px-5 py-2.5 font-medium text-center">Runs</th>
                <th className="px-5 py-2.5 font-medium text-center">Avg score</th>
                <th className="px-5 py-2.5 font-medium">Best prompt</th>
                <th className="px-5 py-2.5 font-medium">Latest usage</th>
              </tr>
            </thead>
            <tbody>
              {history.map((m) => (
                <tr key={m.id} className="border-b border-gray-100 last:border-0 hover:bg-gray-50 dark:border-slate-800/60 dark:hover:bg-slate-800/40">
                  <td className="px-5 py-3.5">
                    <div className="flex items-center gap-2">
                      <Cpu size={15} className="text-gray-400" />
                      <span className="font-medium text-gray-900 dark:text-slate-100">{m.name}</span>
                    </div>
                  </td>
                  <td className="px-5 py-3.5 text-gray-600 dark:text-slate-300">{m.provider}</td>
                  <td className="px-5 py-3.5 font-mono text-xs text-gray-500 dark:text-slate-400">{m.version}</td>
                  <td className="px-5 py-3.5 text-center text-gray-700 dark:text-slate-300">{m.runCount}</td>
                  <td className="px-5 py-3.5 text-center">
                    {m.avgScore != null
                      ? <Badge tone={m.avgScore >= 80 ? 'green' : m.avgScore >= 50 ? 'amber' : 'red'}>{m.avgScore}%</Badge>
                      : <span className="text-gray-400">—</span>}
                  </td>
                  <td className="px-5 py-3.5">
                    {m.bestPromptVersionId
                      ? <span className="text-gray-700 dark:text-slate-300">{m.bestPromptVersionId} <span className="text-xs text-emerald-600 dark:text-emerald-400">({m.bestPromptScore}%)</span></span>
                      : <span className="text-gray-400">—</span>}
                  </td>
                  <td className="px-5 py-3.5 text-gray-600 dark:text-slate-300">
                    {m.latestUsageDate ? new Date(m.latestUsageDate).toLocaleDateString([], { year: 'numeric', month: 'short', day: 'numeric' }) : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <div className="grid gap-4 md:grid-cols-3">
        {history.map((m) => {
          const modelRuns = runs.filter((r) => r.modelId === m.id);
          return (
            <Card key={m.id} className="p-5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-gray-900 dark:text-slate-100">{m.name}</h3>
                <Badge tone="blue">{m.provider}</Badge>
              </div>
              <p className="mt-1.5 text-xs text-gray-500 dark:text-slate-400">{m.description}</p>
              <div className="mt-3 flex flex-wrap gap-2 text-xs">
                {modelRuns.map((r) => (
                  <span key={r.id} className="rounded-full bg-gray-100 px-2 py-0.5 text-gray-600 dark:bg-slate-800 dark:text-slate-300">
                    {r.promptVersionId}: {r.overallScore}%
                  </span>
                ))}
                {modelRuns.length === 0 && <span className="text-gray-400">No runs yet.</span>}
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
