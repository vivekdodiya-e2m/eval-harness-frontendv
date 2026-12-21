import { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, GitCompare, Minus } from 'lucide-react';
import { Badge, Button, Card, CardHeader, PageHeader, Select } from '@/components/ui';
import { DataTable, type Column } from '@/components/DataTable';
import { MODELS } from '@/data/configs';
import { getTestCase } from '@/lib/evalEngine';
import { addComparison, getRuns } from '@/lib/store';
import type { CaseResult, EvaluationRun } from '@/types';

interface ComparisonRow {
  testCaseId: string;
  question: string;
  prevResponse: string;
  currResponse: string;
  prevPassed: boolean;
  currPassed: boolean;
  prevScore: number;
  currScore: number;
  delta: number;
  status: 'improved' | 'regressed' | 'unchanged-pass' | 'unchanged-fail';
}

export function ComparePage() {
  const runs = getRuns();
  const [runAId, setRunAId] = useState<string>(runs[1]?.id ?? runs[0]?.id ?? '');
  const [runBId, setRunBId] = useState<string>(runs[0]?.id ?? '');

  const runA = runs.find((r) => r.id === runAId) ?? null;
  const runB = runs.find((r) => r.id === runBId) ?? null;

  const comparison = useMemo(() => {
    if (!runA || !runB) return null;
    const prevMap = new Map(runA.results.map((r) => [r.testCaseId, r]));
    const rows: ComparisonRow[] = runB.results.map((curr: CaseResult) => {
      const prev = prevMap.get(curr.testCaseId);
      const tc = getTestCase(curr.testCaseId);
      const prevPassed = prev?.passed ?? false;
      const delta = (curr.passed ? 1 : 0) - (prevPassed ? 1 : 0);
      let status: ComparisonRow['status'] = 'unchanged-pass';
      if (delta > 0) status = 'improved';
      else if (delta < 0) status = 'regressed';
      else status = curr.passed ? 'unchanged-pass' : 'unchanged-fail';
      return {
        testCaseId: curr.testCaseId,
        question: tc?.question ?? '',
        prevResponse: prev?.response ?? '—',
        currResponse: curr.response,
        prevPassed,
        currPassed: curr.passed,
        prevScore: prev ? prev.score : 0,
        currScore: curr.score,
        delta,
        status,
      };
    });
    return rows;
  }, [runA, runB]);

  const compare = (a: EvaluationRun, b: EvaluationRun) => {
    addComparison({
      timestamp: new Date().toISOString(),
      promptAId: a.promptVersionId,
      promptBId: b.promptVersionId,
      runAId: a.id,
      runBId: b.id,
    });
  };

  const columns: Column<ComparisonRow>[] = [
    { key: 'id', header: 'Case', render: (r) => <Badge tone="gray">{r.testCaseId}</Badge>, sortValue: (r) => r.testCaseId, sortable: true },
    { key: 'q', header: 'Question', render: (r) => <span className="text-gray-800 dark:text-slate-200">{r.question}</span>, sortValue: (r) => r.question, sortable: true },
    { key: 'prev', header: 'Previous response', render: (r) => <span className="line-clamp-2 block max-w-xs text-xs text-gray-500 dark:text-slate-400">{r.prevResponse}</span> },
    { key: 'curr', header: 'Current response', render: (r) => <span className="line-clamp-2 block max-w-xs text-xs text-gray-700 dark:text-slate-300">{r.currResponse}</span> },
    { key: 'ps', header: 'Prev score', render: (r) => <span className={r.prevPassed ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}>{r.prevPassed ? '1.0' : '0.0'}</span>, sortValue: (r) => r.prevScore, sortable: true, className: 'text-center' },
    { key: 'cs', header: 'Curr score', render: (r) => <span className={r.currPassed ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}>{r.currPassed ? '1.0' : '0.0'}</span>, sortValue: (r) => r.currScore, sortable: true, className: 'text-center' },
    {
      key: 'delta', header: 'Δ', render: (r) => r.delta === 0 ? <Minus size={14} className="mx-auto text-gray-400" /> : r.delta > 0 ? <ArrowUp size={14} className="mx-auto text-emerald-500" /> : <ArrowDown size={14} className="mx-auto text-red-500" />,
      sortValue: (r) => r.delta, sortable: true, className: 'text-center',
    },
    {
      key: 'status', header: 'Status', render: (r) => (
        <Badge tone={r.status === 'improved' ? 'green' : r.status === 'regressed' ? 'red' : 'gray'}>
          {r.status === 'improved' ? 'Improved' : r.status === 'regressed' ? 'Regressed' : r.status === 'unchanged-pass' ? 'Unchanged' : 'Still failing'}
        </Badge>
      ), sortValue: (r) => r.status, sortable: true,
    },
  ];

  const summary = comparison
    ? {
        improved: comparison.filter((r) => r.status === 'improved').length,
        regressed: comparison.filter((r) => r.status === 'regressed').length,
        unchangedPass: comparison.filter((r) => r.status === 'unchanged-pass').length,
        unchangedFail: comparison.filter((r) => r.status === 'unchanged-fail').length,
      }
    : null;

  const runOptions = runs.map((r) => ({
    value: r.id,
    label: `${r.id} · ${r.promptVersionId} · ${MODELS.find((m) => m.id === r.modelId)?.name ?? r.modelId} · ${r.overallScore}%`,
  }));

  return (
    <div className="space-y-6">
      <PageHeader title="Version Comparison" subtitle="Compare any two evaluation runs. Improvements are green, regressions red." />

      <Card>
        <CardHeader
          title="Select runs to compare"
          subtitle="Previous (A) vs current (B)"
          action={<Button size="sm" onClick={() => runA && runB && compare(runA, runB)} disabled={!runA || !runB}><GitCompare size={14} /> Save comparison</Button>}
        />
        <div className="grid gap-4 p-5 md:grid-cols-2">
          <Select label="Previous run (A)" value={runAId} onChange={setRunAId} options={runOptions} />
          <Select label="Current run (B)" value={runBId} onChange={setRunBId} options={runOptions} />
        </div>
      </Card>

      {runA && runB && summary && comparison && (
        <>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <ScoreDeltaCard label="Overall score" prev={`${runA.overallScore}%`} curr={`${runB.overallScore}%`} delta={runB.overallScore - runA.overallScore} />
            <ScoreDeltaCard label="Passed cases" prev={`${runA.passedCases}/${runA.totalCases}`} curr={`${runB.passedCases}/${runB.totalCases}`} delta={runB.passedCases - runA.passedCases} />
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 dark:border-emerald-500/30 dark:bg-emerald-500/5">
              <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">Improved cases</p>
              <p className="mt-1 text-2xl font-semibold text-emerald-700 dark:text-emerald-300">{summary.improved}</p>
            </div>
            <div className="rounded-xl border border-red-200 bg-red-50 p-4 dark:border-red-500/30 dark:bg-red-500/5">
              <p className="text-xs font-medium text-red-700 dark:text-red-400">Regressed cases</p>
              <p className="mt-1 text-2xl font-semibold text-red-700 dark:text-red-300">{summary.regressed}</p>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <Card className="p-4 text-sm">
              <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-400">Run A (previous)</h4>
              <div className="space-y-1.5 text-gray-700 dark:text-slate-300">
                <p>Model: <span className="font-medium">{MODELS.find((m) => m.id === runA.modelId)?.name}</span> <span className="text-xs text-gray-400">({runA.modelVersion})</span></p>
                <p>Prompt version: <Badge tone="violet">{runA.promptVersionId}</Badge></p>
                <p>Date: {new Date(runA.timestamp).toLocaleString()}</p>
              </div>
            </Card>
            <Card className="p-4 text-sm">
              <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-400">Run B (current)</h4>
              <div className="space-y-1.5 text-gray-700 dark:text-slate-300">
                <p>Model: <span className="font-medium">{MODELS.find((m) => m.id === runB.modelId)?.name}</span> <span className="text-xs text-gray-400">({runB.modelVersion})</span></p>
                <p>Prompt version: <Badge tone="violet">{runB.promptVersionId}</Badge></p>
                <p>Date: {new Date(runB.timestamp).toLocaleString()}</p>
              </div>
            </Card>
          </div>

          <Card>
            <CardHeader title="Case-by-case comparison" subtitle={`${summary.improved} improved · ${summary.regressed} regressed · ${summary.unchangedPass + summary.unchangedFail} unchanged`} />
            <div className="[&_tr]:[&>td]:!py-2.5">
              <DataTable rows={comparison} columns={columns} searchPlaceholder="Search cases…" pageSize={10} />
            </div>
          </Card>

          {summary.regressed > 0 && (
            <div className="rounded-xl border border-red-300 bg-red-50 p-4 dark:border-red-500/40 dark:bg-red-500/10">
              <h4 className="text-sm font-semibold text-red-800 dark:text-red-300">Regressions detected</h4>
              <ul className="mt-2 list-inside list-disc space-y-1 text-xs text-red-700 dark:text-red-300">
                {comparison.filter((r) => r.status === 'regressed').map((r) => (
                  <li key={r.testCaseId}>
                    <span className="font-medium">{r.testCaseId}</span> — {r.question}
                    <span className="mt-0.5 block text-red-600/80 dark:text-red-400/80">Current response: “{r.currResponse}”</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}

      {(!runA || !runB) && (
        <Card className="p-10 text-center text-sm text-gray-500 dark:text-slate-400">
          Not enough runs to compare yet. Run at least two evaluations first.
        </Card>
      )}
    </div>
  );
}

function ScoreDeltaCard({ label, prev, curr, delta }: { label: string; prev: string; curr: string; delta: number }) {
  return (
    <Card className="p-4">
      <p className="text-xs font-medium text-gray-500 dark:text-slate-400">{label}</p>
      <div className="mt-1 flex items-baseline gap-2">
        <span className="text-sm text-gray-400 line-through">{prev}</span>
        <span className="text-2xl font-semibold text-gray-900 dark:text-slate-50">{curr}</span>
        <span className={`text-sm font-medium ${delta > 0 ? 'text-emerald-600 dark:text-emerald-400' : delta < 0 ? 'text-red-600 dark:text-red-400' : 'text-gray-400'}`}>
          {delta > 0 ? `+${delta}` : delta}
        </span>
      </div>
    </Card>
  );
}
