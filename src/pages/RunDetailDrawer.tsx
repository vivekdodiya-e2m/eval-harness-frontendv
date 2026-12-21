import { useState } from 'react';
import { Bot, CheckCircle2, ClipboardList, FileCode2, ThumbsDown, ThumbsUp, XCircle } from 'lucide-react';
import { Badge, Drawer, StatusBadge } from '@/components/ui';
import { ScoreTrendChart } from '@/components/charts';
import { getTestCase } from '@/lib/evalEngine';
import { getRuns } from '@/lib/store';
import type { EvaluationRun } from '@/types';

export function RunDetailDrawer({ run, onClose, highlightCaseId }: { run: EvaluationRun | null; onClose: () => void; highlightCaseId?: string | null }) {
  const [tab, setTab] = useState<'summary' | 'cases' | 'judge'>('summary');
  const [filter, setFilter] = useState<'all' | 'passed' | 'failed'>('all');

  if (!run) return null;
  const allRuns = getRuns();
  const tc = (id: string) => getTestCase(id);
  const improved = run.results.filter((r) => {
    const prevRun = allRuns.find((x) => x.timestamp < run.timestamp && x.results.some((p) => p.testCaseId === r.testCaseId));
    if (!prevRun) return false;
    const prev = prevRun.results.find((p) => p.testCaseId === r.testCaseId);
    return prev && !prev.passed && r.passed;
  });
  const regressed = run.results.filter((r) => {
    const prevRun = allRuns.find((x) => x.timestamp < run.timestamp && x.results.some((p) => p.testCaseId === r.testCaseId));
    if (!prevRun) return false;
    const prev = prevRun.results.find((p) => p.testCaseId === r.testCaseId);
    return prev && prev.passed && !r.passed;
  });

  const visible = run.results.filter((r) => filter === 'all' || (filter === 'passed' ? r.passed : !r.passed));

  return (
    <Drawer open={!!run} onClose={onClose} title={`Run report — ${run.id}`} wide>
      <div className="space-y-5">
        <div className="flex flex-wrap gap-2">
          {(['summary', 'cases', 'judge'] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium capitalize transition-colors ${
                tab === t ? 'bg-teal-600 text-white' : 'bg-white text-gray-600 ring-1 ring-gray-200 hover:bg-gray-50 dark:bg-slate-900 dark:text-slate-300 dark:ring-slate-700'
              }`}
            >
              {t === 'judge' ? 'AI judge' : t}
            </button>
          ))}
        </div>

        {tab === 'summary' && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <StatTile icon={<GaugeSmall />} label="Overall score" value={`${run.overallScore}%`} tone={run.overallScore >= 80 ? 'green' : 'red'} />
              <StatTile icon={<ClipboardList size={14} />} label="Exact-match" value={`${run.exactMatchScore}%`} tone="blue" />
              <StatTile icon={<Bot size={14} />} label="LLM-as-judge" value={`${run.judgeScore}%`} tone="blue" />
              <StatTile icon={<ThumbsUp size={14} />} label="Passed / total" value={`${run.passedCases}/${run.totalCases}`} tone="green" />
            </div>

            <div className="rounded-xl border border-gray-200 bg-white p-4 text-sm dark:border-slate-800 dark:bg-slate-900">
              <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-400">Run metadata</h4>
              <dl className="grid grid-cols-2 gap-x-4 gap-y-2">
                <Meta label="Timestamp" value={new Date(run.timestamp).toLocaleString()} />
                <Meta label="Model" value={run.modelId} />
                <Meta label="Model version" value={run.modelVersion} />
                <Meta label="Prompt version" value={run.promptVersionId} />
                <Meta label="Test set" value={run.testSetId} />
                <Meta label="Execution" value={run.execution} />
              </dl>
            </div>

            <div className="grid gap-3 lg:grid-cols-2">
              <div className="rounded-xl border border-red-200 bg-red-50 p-4 dark:border-red-500/30 dark:bg-red-500/5">
                <h4 className="flex items-center gap-1.5 text-xs font-semibold text-red-700 dark:text-red-400"><ThumbsDown size={13} /> Regressions ({regressed.length})</h4>
                <ul className="mt-2 space-y-1 text-xs text-red-700 dark:text-red-300">
                  {regressed.length === 0 && <li className="text-gray-500 dark:text-slate-400">No regressions vs previous runs.</li>}
                  {regressed.map((r) => <li key={r.testCaseId}>{r.testCaseId} — {tc(r.testCaseId)?.question}</li>)}
                </ul>
              </div>
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 dark:border-emerald-500/30 dark:bg-emerald-500/5">
                <h4 className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400"><ThumbsUp size={13} /> Improvements ({improved.length})</h4>
                <ul className="mt-2 space-y-1 text-xs text-emerald-700 dark:text-emerald-300">
                  {improved.length === 0 && <li className="text-gray-500 dark:text-slate-400">No improvements vs previous runs.</li>}
                  {improved.map((r) => <li key={r.testCaseId}>{r.testCaseId} — {tc(r.testCaseId)?.question}</li>)}
                </ul>
              </div>
            </div>

            <div className="rounded-xl border border-gray-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-400">Score trend</h4>
              <ScoreTrendChart runs={allRuns} />
            </div>
          </div>
        )}

        {tab === 'cases' && (
          <div className="space-y-3">
            <div className="flex gap-2">
              {(['all', 'passed', 'failed'] as const).map((f) => (
                <button
                  key={f}
                  onClick={() => setFilter(f)}
                  className={`rounded-lg px-3 py-1 text-xs font-medium capitalize ${filter === f ? 'bg-gray-900 text-white dark:bg-slate-100 dark:text-slate-900' : 'bg-white text-gray-500 ring-1 ring-gray-200 dark:bg-slate-900 dark:text-slate-400 dark:ring-slate-700'}`}
                >
                  {f} ({f === 'all' ? run.results.length : f === 'passed' ? run.passedCases : run.failedCases})
                </button>
              ))}
            </div>
            {visible.map((r) => {
              const testCase = tc(r.testCaseId);
              const highlighted = highlightCaseId === r.testCaseId;
              return (
                <div
                  key={r.testCaseId}
                  className={`rounded-xl border p-4 text-sm ${
                    highlighted
                      ? 'border-red-400 bg-red-50 dark:border-red-500/50 dark:bg-red-500/10'
                      : 'border-gray-200 bg-white dark:border-slate-800 dark:bg-slate-900'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Badge tone="gray">{r.testCaseId}</Badge>
                      <Badge tone="gray">{testCase?.category}</Badge>
                      <StatusBadge passed={r.passed} />
                    </div>
                    <Badge tone={r.score === 1 ? 'green' : 'red'}>{r.score === 1 ? '1.0' : '0.0'}</Badge>
                  </div>
                  <p className="mt-2 font-medium text-gray-900 dark:text-slate-100">{testCase?.question}</p>
                  <p className="mt-2 rounded-lg bg-gray-50 p-2.5 text-xs text-gray-600 dark:bg-slate-950 dark:text-slate-300">
                    <span className="font-medium">Bot response:</span> {r.response}
                  </p>
                  {testCase?.requiresExactMatch && (
                    <p className="mt-1.5 text-xs text-gray-500 dark:text-slate-400">
                      Exact match: {r.exactMatch ? <span className="text-emerald-600 dark:text-emerald-400">matched</span> : <span className="text-red-600 dark:text-red-400">not matched</span>}
                      {testCase.expectedExactAnswer ? <> — expected: “{testCase.expectedExactAnswer}”</> : null}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {tab === 'judge' && (
          <div className="space-y-3">
            {run.results.map((r) => {
              const testCase = tc(r.testCaseId);
              return (
                <div key={r.testCaseId} className="rounded-xl border border-gray-200 bg-white p-4 text-sm dark:border-slate-800 dark:bg-slate-900">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Badge tone="gray">{r.testCaseId}</Badge>
                      <StatusBadge passed={r.passed} />
                    </div>
                    {r.passed ? <CheckCircle2 size={16} className="text-emerald-500" /> : <XCircle size={16} className="text-red-500" />}
                  </div>
                  <p className="mt-2 text-xs italic text-gray-500 dark:text-slate-400">User: {testCase?.question}</p>
                  <p className="mt-2 text-xs leading-relaxed text-gray-700 dark:text-slate-300">{r.judgeExplanation}</p>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </Drawer>
  );
}

function GaugeSmall() {
  return <ClipboardList size={14} />;
}

function StatTile({ label, value, tone }: { label: string; value: string; tone: 'green' | 'red' | 'blue'; icon: React.ReactNode }) {
  const tones = {
    green: 'text-emerald-600 dark:text-emerald-400',
    red: 'text-red-600 dark:text-red-400',
    blue: 'text-sky-600 dark:text-sky-400',
  };
  return (
    <div className="rounded-xl border border-gray-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
      <p className="flex items-center gap-1.5 text-xs text-gray-500 dark:text-slate-400">{label}</p>
      <p className={`mt-1 text-xl font-semibold ${tones[tone]}`}>{value}</p>
    </div>
  );
}

function Meta({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs text-gray-400 dark:text-slate-500">{label}</dt>
      <dd className="text-sm text-gray-800 dark:text-slate-200">{value}</dd>
    </div>
  );
}
