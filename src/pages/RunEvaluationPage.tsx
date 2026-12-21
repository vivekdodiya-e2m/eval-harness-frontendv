import { useState } from 'react';
import { PlayCircle, CheckCircle2, XCircle, Gauge, RotateCcw, ClipboardList } from 'lucide-react';
import { Badge, Button, Card, CardHeader, PageHeader, Select, Spinner } from '@/components/ui';
import { TEST_SETS } from '@/data/configs';
import { executeEvaluation, getPromptVersions } from '@/lib/store';
import { getTestCase } from '@/lib/evalEngine';
import type { EvaluationRun, ModelId } from '@/types';
import { RunDetailDrawer } from '@/pages/RunDetailDrawer';

export function RunEvaluationPage({ onNavigate }: { onNavigate: (p: any) => void }) {
  const [modelId, setModelId] = useState<ModelId>('gpt-4.1');
  const [promptId, setPromptId] = useState('v3');
  const [testSetId, setTestSetId] = useState('all');
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<EvaluationRun | null>(null);
  const [detailRun, setDetailRun] = useState<EvaluationRun | null>(null);
  const prompts = getPromptVersions();

  const caseCount = (() => {
    const set = TEST_SETS.find((s) => s.id === testSetId);
    if (!set) return 0;
    return set.testCaseIds === 'all' ? 40 : set.testCaseIds.length;
  })();

  const start = () => {
    setRunning(true);
    setProgress(0);
    setResult(null);
    const timer = window.setInterval(() => {
      setProgress((p) => {
        if (p >= 100) {
          window.clearInterval(timer);
          const run = executeEvaluation({ modelId, promptVersionId: promptId, testSetId });
          setResult(run);
          setRunning(false);
          return 100;
        }
        return p + 4;
      });
    }, 60);
  };

  const lastCompleted = !running && result;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Run Evaluation"
        subtitle="Execute the test suite against a model + prompt combination. Every run is saved as a separate historical record."
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-1">
          <CardHeader title="Configuration" subtitle="Pick what to evaluate" />
          <div className="space-y-4 p-5">
            <Select
              label="Model"
              value={modelId}
              onChange={(v) => setModelId(v as ModelId)}
              options={[
                { value: 'gpt-4.1', label: 'GPT-4.1 (OpenAI)' },
                { value: 'gpt-4.1-mini', label: 'GPT-4.1-mini (OpenAI)' },
                { value: 'claude-sonnet', label: 'Claude Sonnet (Anthropic)' },
              ]}
            />
            <Select
              label="Prompt version"
              value={promptId}
              onChange={setPromptId}
              options={prompts.map((p) => ({ value: p.id, label: `${p.id} — ${p.name}` }))}
            />
            <Select
              label="Test set"
              value={testSetId}
              onChange={setTestSetId}
              options={TEST_SETS.map((s) => ({ value: s.id, label: `${s.name} (${s.testCaseIds === 'all' ? 40 : s.testCaseIds.length})` }))}
            />
            <p className="text-xs text-gray-500 dark:text-slate-400">{caseCount} test cases will run.</p>
            <Button onClick={start} disabled={running} className="w-full">
              {running ? <Spinner className="h-4 w-4" /> : <PlayCircle size={16} />}
              {running ? 'Running evaluation…' : 'Run evaluation'}
            </Button>
            {running && (
              <div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-gray-100 dark:bg-slate-800">
                  <div className="h-full rounded-full bg-teal-600 transition-all duration-150" style={{ width: `${progress}%` }} />
                </div>
                <p className="mt-1.5 text-center text-xs text-gray-500 dark:text-slate-400">{progress}% — simulating bot responses and judging…</p>
              </div>
            )}
          </div>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader title="Results summary" subtitle={result ? `Completed ${new Date(result.timestamp).toLocaleString()}` : 'Run an evaluation to see results'} />
          {!lastCompleted && !running && (
            <div className="flex flex-col items-center justify-center gap-2 px-6 py-16 text-center">
              <div className="rounded-full bg-gray-100 p-3 text-gray-400 dark:bg-slate-800"><Gauge size={22} /></div>
              <p className="text-sm text-gray-500 dark:text-slate-400">No results yet in this session. Previous runs are saved in Evaluation History.</p>
            </div>
          )}
          {running && (
            <div className="px-6 py-16 text-center">
              <Spinner className="mx-auto h-8 w-8 text-teal-600" />
              <p className="mt-3 text-sm text-gray-500 dark:text-slate-400">Evaluating {caseCount} cases with prompt {promptId}…</p>
            </div>
          )}
          {lastCompleted && result && (
            <div className="space-y-5 p-5">
              <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                <div className="rounded-lg border border-gray-200 p-3 dark:border-slate-800">
                  <p className="flex items-center gap-1.5 text-xs text-gray-500 dark:text-slate-400"><Gauge size={13} /> Overall</p>
                  <p className="mt-1 text-2xl font-semibold text-gray-900 dark:text-slate-50">{result.overallScore}%</p>
                </div>
                <div className="rounded-lg border border-gray-200 p-3 dark:border-slate-800">
                  <p className="flex items-center gap-1.5 text-xs text-gray-500 dark:text-slate-400"><CheckCircle2 size={13} /> Passed</p>
                  <p className="mt-1 text-2xl font-semibold text-emerald-600 dark:text-emerald-400">{result.passedCases}</p>
                </div>
                <div className="rounded-lg border border-gray-200 p-3 dark:border-slate-800">
                  <p className="flex items-center gap-1.5 text-xs text-gray-500 dark:text-slate-400"><XCircle size={13} /> Failed</p>
                  <p className="mt-1 text-2xl font-semibold text-red-600 dark:text-red-400">{result.failedCases}</p>
                </div>
                <div className="rounded-lg border border-gray-200 p-3 dark:border-slate-800">
                  <p className="flex items-center gap-1.5 text-xs text-gray-500 dark:text-slate-400"><RotateCcw size={13} /> Regressions</p>
                  <p className={`mt-1 text-2xl font-semibold ${result.regressions > 0 ? 'text-red-600 dark:text-red-400' : 'text-gray-900 dark:text-slate-50'}`}>{result.regressions}</p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs">
                <Badge tone="blue">Run {result.id}</Badge>
                <Badge tone="violet">Prompt {result.promptVersionId}</Badge>
                <Badge tone="gray">{result.modelId}</Badge>
                <Badge tone={result.status === 'passed' ? 'green' : 'red'}>{result.status === 'passed' ? 'Passed' : 'Failed'}</Badge>
              </div>

              <div className="flex flex-wrap gap-2">
                <Button onClick={() => setDetailRun(result)}>View full report</Button>
                <Button variant="secondary" onClick={() => onNavigate('history')}>Open evaluation history</Button>
                <Button variant="secondary" onClick={() => onNavigate('compare')}>Compare versions</Button>
              </div>
            </div>
          )}
        </Card>
      </div>

      {lastCompleted && result && (
        <Card>
          <CardHeader title="Failed cases" subtitle="Cases that did not pass in this run" />
          <div className="divide-y divide-gray-100 dark:divide-slate-800">
            {result.results.filter((r) => !r.passed).length === 0 && (
              <p className="px-5 py-8 text-center text-sm text-gray-500 dark:text-slate-400">All cases passed.</p>
            )}
            {result.results.filter((r) => !r.passed).map((r) => {
              const tc = getTestCase(r.testCaseId);
              return (
                <div key={r.testCaseId} className="px-5 py-3.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone="red">{r.testCaseId}</Badge>
                    <Badge tone="gray">{tc?.category}</Badge>
                    <span className="text-sm text-gray-800 dark:text-slate-200">{tc?.question}</span>
                  </div>
                  <p className="mt-1.5 text-xs text-gray-500 dark:text-slate-400">{r.judgeExplanation}</p>
                </div>
              );
            })}
          </div>
        </Card>
      )}

      <RunDetailDrawer run={detailRun} onClose={() => setDetailRun(null)} />
    </div>
  );
}
