import { useEffect, useState } from 'react';
import { PlayCircle, CheckCircle2, XCircle, Gauge, RotateCcw, ClipboardList } from 'lucide-react';
import { Badge, Button, Card, CardHeader, PageHeader, Select, Spinner } from '@/components/ui';
import { MODELS, TEST_SETS } from '@/data/configs';
import { api } from '@/lib/api';
import { addRun, getPromptVersions } from '@/lib/store';
import { getTestCase } from '@/lib/evalEngine';
import type { EvaluationRun, ModelId } from '@/types';
import { RunDetailDrawer } from '@/pages/RunDetailDrawer';

const MODEL_LIMITS: Record<string, { rpm: string; rpd: string; tpm: string; tpd: string }> = {
  'qwen/qwen3.8-27b': { rpm: '30', rpd: '1,000', tpm: '6,000', tpd: '500,000' },
  'openai/gpt-oss-120b': { rpm: '30', rpd: '1,000', tpm: '8,000', tpd: '200,000' },
  'openai/gpt-oss-20b': { rpm: '30', rpd: '1,000', tpm: '8,000', tpd: '200,000' },
  'openai/gpt-oss-safeguard-20b': { rpm: '30', rpd: '1,000', tpm: '8,000', tpd: '200,000' },
  'meta-llama/llama-prompt-guard-2-86m': { rpm: '30', rpd: '14,400', tpm: '15,000', tpd: '500,000' },
  'meta-llama/llama-prompt-guard-2-22m': { rpm: '30', rpd: '14,400', tpm: '15,000', tpd: '500,000' },
};

export function RunEvaluationPage({ onNavigate }: { onNavigate: (p: any) => void }) {
  const [modelId, setModelId] = useState<ModelId>(MODELS[0].id);
  const [promptId, setPromptId] = useState('v3');
  const [testSetId, setTestSetId] = useState('all');
  const [running, setRunning] = useState(false);
  const [progressInfo, setProgressInfo] = useState<{
    completed: number;
    total: number;
    remaining: number;
    cases: Array<{
      testCaseId: string;
      question: string;
      expectedBehavior: string;
      response: string;
      score: number;
      passed: boolean;
    }>;
  }>({
    completed: 0,
    total: 0,
    remaining: 0,
    cases: [],
  });
  const [error, setError] = useState<string | null>(null);
  const [cooldownSec, setCooldownSec] = useState(0);
  const [rateLimitWait, setRateLimitWait] = useState<{
    waitSeconds: number;
    message: string;
    model?: string;
  } | null>(null);
  const [apiUsage, setApiUsage] = useState<Record<string, { last1m: number; last10m: number; last60m: number }>>({});
  const [result, setResult] = useState<EvaluationRun | null>(null);

  useEffect(() => {
    if (cooldownSec <= 0) return;
    const t = window.setInterval(() => {
      setCooldownSec((s) => (s > 1 ? s - 1 : 0));
    }, 1000);
    return () => window.clearInterval(t);
  }, [cooldownSec]);

  useEffect(() => {
    if (!rateLimitWait || rateLimitWait.waitSeconds <= 0) return;
    const t = window.setInterval(() => {
      setRateLimitWait((prev) =>
        prev && prev.waitSeconds > 1 ? { ...prev, waitSeconds: prev.waitSeconds - 1 } : null,
      );
    }, 1000);
    return () => window.clearInterval(t);
  }, [Boolean(rateLimitWait && rateLimitWait.waitSeconds > 0)]);

  useEffect(() => {
    let active = true;
    const fetchUsage = () => {
      void api
        .getApiUsage()
        .then((u) => {
          if (active) setApiUsage(u);
        })
        .catch(() => {});
    };
    fetchUsage();
    const id = window.setInterval(fetchUsage, running ? 2000 : 5000);
    return () => {
      active = false;
      window.clearInterval(id);
    };
  }, [running]);
  const [detailRun, setDetailRun] = useState<EvaluationRun | null>(null);
  const prompts = getPromptVersions();

  const caseCount = (() => {
    const set = TEST_SETS.find((s) => s.id === testSetId);
    if (!set) return 0;
    return set.testCaseIds === 'all' ? 40 : set.testCaseIds.length;
  })();

  useEffect(() => {
    const activeJobId = localStorage.getItem('rlp.activeEvalJobId');
    if (activeJobId) return;
    const savedRunId = localStorage.getItem('rlp.activeReportRunId');
    if (!savedRunId || result?.id === savedRunId) return;
    let active = true;
    void api
      .getRun(savedRunId)
      .then((run) => {
        if (active) setResult(run);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const activeJobId = localStorage.getItem('rlp.activeEvalJobId');
    if (!activeJobId || running) return;
    setRunning(true);
    const poller = window.setInterval(() => {
      void api
        .getRunProgress(activeJobId)
        .then((p) => {
          if (p.total > 0) {
            setProgressInfo({
              completed: p.completed,
              total: p.total,
              remaining: p.remaining,
              cases: p.cases ?? [],
            });
          }
          if (p.status === 'waiting_rate_limit' && (p.rateLimitWaitSeconds ?? 0) > 0) {
            const secs = p.rateLimitWaitSeconds ?? 0;
            setRateLimitWait((prev) => {
              if (!prev || prev.model !== p.rateLimitModel || Math.abs(prev.waitSeconds - secs) >= 2) {
                return {
                  waitSeconds: secs,
                  message:
                    p.rateLimitMessage ??
                    `Server is busy (rate limit reached). Waiting ${secs}s before retrying automatically.`,
                  model: p.rateLimitModel,
                };
              }
              return prev;
            });
          } else if (p.status === 'running') {
            setRateLimitWait(null);
          }
          if (p.status === 'completed' || p.status === 'failed') {
            setRateLimitWait(null);
            localStorage.removeItem('rlp.activeEvalJobId');
            window.clearInterval(poller);
            setRunning(false);
          }
        })
        .catch(() => {});
    }, 500);
    return () => window.clearInterval(poller);
  }, []);

  const start = async () => {
    const jobId = `job-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    localStorage.setItem('rlp.activeEvalJobId', jobId);
    setRunning(true);
    setProgressInfo({ completed: 0, total: caseCount, remaining: caseCount, cases: [] });
    setError(null);
    setRateLimitWait(null);
    setResult(null);

    const poller = window.setInterval(() => {
      void api
        .getRunProgress(jobId)
        .then((p) => {
          if (p.total > 0) {
            setProgressInfo({
              completed: p.completed,
              total: p.total,
              remaining: p.remaining,
              cases: p.cases ?? [],
            });
          }
          if (p.status === 'waiting_rate_limit' && (p.rateLimitWaitSeconds ?? 0) > 0) {
            const secs = p.rateLimitWaitSeconds ?? 0;
            setRateLimitWait((prev) => {
              if (!prev || prev.model !== p.rateLimitModel || Math.abs(prev.waitSeconds - secs) >= 2) {
                return {
                  waitSeconds: secs,
                  message:
                    p.rateLimitMessage ??
                    `Server is busy (rate limit reached). Waiting ${secs}s before retrying automatically.`,
                  model: p.rateLimitModel,
                };
              }
              return prev;
            });
          } else if (p.status === 'running') {
            setRateLimitWait(null);
          }
        })
        .catch(() => {});
    }, 500);

    try {
      const run = await api.executeRun(
        {
          modelId,
          promptVersionId: promptId,
          testSetId,
        },
        jobId,
      );
      addRun(run);
      localStorage.setItem('rlp.activeReportRunId', run.id);
      setResult(run);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Evaluation run failed';
      const match = msg.match(/wait\s+(\d+)\s*s/i);
      if (match) setCooldownSec(Number(match[1]));
      setError(msg);
    } finally {
      setRateLimitWait(null);
      localStorage.removeItem('rlp.activeEvalJobId');
      window.clearInterval(poller);
      setRunning(false);
    }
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
              options={MODELS.map((m) => ({ value: m.id, label: m.name }))}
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
            <Button onClick={start} disabled={running || cooldownSec > 0} className="w-full">
              {running ? <Spinner className="h-4 w-4" /> : <PlayCircle size={16} />}
              {rateLimitWait && rateLimitWait.waitSeconds > 0
                ? `Server busy — retrying in ${rateLimitWait.waitSeconds}s…`
                : running
                  ? 'Running evaluation…'
                  : cooldownSec > 0
                    ? `Wait ${cooldownSec}s (rate limit)…`
                    : 'Run evaluation'}
            </Button>
            {rateLimitWait && rateLimitWait.waitSeconds > 0 && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-300">
                <p className="font-semibold">
                  Server is busy — please wait {rateLimitWait.waitSeconds}s
                </p>
                <p className="mt-1">
                  Rate limit reached{rateLimitWait.model ? ` (${rateLimitWait.model})` : ''}. Your request is saved on the backend and will be sent automatically when the timer ends — do not click Run again.
                </p>
              </div>
            )}
            {running && (
              <div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-gray-100 dark:bg-slate-800">
                  <div
                    className="h-full rounded-full bg-teal-600 transition-all duration-200"
                    style={{
                      width: `${progressInfo.total > 0 ? Math.round((progressInfo.completed / progressInfo.total) * 100) : 0}%`,
                    }}
                  />
                </div>
                <p className="mt-1.5 text-center text-xs text-gray-500 dark:text-slate-400">
                  {progressInfo.completed} / {progressInfo.total || caseCount} completed ({progressInfo.remaining} still running)
                </p>
              </div>
            )}
            {error && (
              <div className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700 dark:bg-red-950/40 dark:text-red-300">
                {error}
              </div>
            )}
            <div className="rounded-lg border border-gray-200 bg-gray-50 p-3 text-xs dark:border-slate-800 dark:bg-slate-950/60">
              <div className="mb-1.5 font-medium text-gray-700 dark:text-slate-300">
                Live API Calls ({modelId})
              </div>
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded bg-white px-2 py-1 dark:bg-slate-900">
                  <div className="text-[10px] text-gray-400">1 min</div>
                  <div className="font-semibold text-gray-800 dark:text-slate-100">
                    {apiUsage[modelId]?.last1m ?? 0}
                  </div>
                </div>
                <div className="rounded bg-white px-2 py-1 dark:bg-slate-900">
                  <div className="text-[10px] text-gray-400">10 min</div>
                  <div className="font-semibold text-gray-800 dark:text-slate-100">
                    {apiUsage[modelId]?.last10m ?? 0}
                  </div>
                </div>
                <div className="rounded bg-white px-2 py-1 dark:bg-slate-900">
                  <div className="text-[10px] text-gray-400">60 min</div>
                  <div className="font-semibold text-gray-800 dark:text-slate-100">
                    {apiUsage[modelId]?.last60m ?? 0}
                  </div>
                </div>
              </div>
              {MODEL_LIMITS[modelId] && (
                <div className="mt-2 grid grid-cols-2 gap-1.5 border-t border-gray-200 pt-2 text-[11px] text-gray-500 dark:border-slate-800 dark:text-slate-400">
                  <div>Req/min: <strong className="text-gray-700 dark:text-slate-200">{MODEL_LIMITS[modelId].rpm}</strong></div>
                  <div>Req/day: <strong className="text-gray-700 dark:text-slate-200">{MODEL_LIMITS[modelId].rpd}</strong></div>
                  <div>Tok/min: <strong className="text-gray-700 dark:text-slate-200">{MODEL_LIMITS[modelId].tpm}</strong></div>
                  <div>Tok/day: <strong className="text-gray-700 dark:text-slate-200">{MODEL_LIMITS[modelId].tpd}</strong></div>
                </div>
              )}
            </div>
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
            <div className="space-y-3 p-5">
              <div className="flex items-center justify-between text-xs text-gray-500 dark:text-slate-400">
                <span>Live execution feed ({progressInfo.completed}/{progressInfo.total || caseCount})</span>
                <span>{progressInfo.remaining} remaining</span>
              </div>
              {rateLimitWait && rateLimitWait.waitSeconds > 0 && (
                <div className="flex items-center gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-300">
                  <Spinner className="h-4 w-4 shrink-0 text-amber-600" />
                  <div>
                    <p className="font-semibold">
                      Server is busy — please wait {rateLimitWait.waitSeconds}s
                    </p>
                    <p className="mt-0.5">
                      Your evaluation request is saved in the backend and will automatically retry as soon as the cooldown finishes. You don&apos;t need to resend anything.
                    </p>
                  </div>
                </div>
              )}
              {progressInfo.cases.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 text-center">
                  <Spinner className="mb-3 h-7 w-7 text-teal-600" />
                  <p className="text-sm font-medium text-gray-700 dark:text-slate-200">
                    Calling {modelId} with prompt {promptId}…
                  </p>
                  <p className="mt-1 text-xs text-gray-500 dark:text-slate-400">
                    Waiting for first test case response and scoring matrix…
                  </p>
                </div>
              ) : (
                <div className="max-h-96 space-y-2.5 overflow-y-auto pr-1">
                  {progressInfo.cases.slice().reverse().map((c) => (
                    <div
                      key={c.testCaseId}
                      className="rounded-lg border border-gray-200 bg-gray-50/70 p-3 text-xs dark:border-slate-800 dark:bg-slate-950/60"
                    >
                      <div className="mb-1.5 flex items-center justify-between gap-2">
                        <span className="font-mono font-semibold text-gray-700 dark:text-slate-200">{c.testCaseId}</span>
                        <Badge tone={c.passed ? 'green' : 'red'}>
                          {c.passed ? 'PASS' : 'FAIL'} · {c.score}%
                        </Badge>
                      </div>
                      <p className="mb-1 text-gray-800 dark:text-slate-200">
                        <span className="font-medium text-gray-500 dark:text-slate-400">Sent: </span>
                        {c.question}
                      </p>
                      <p className="mb-1 text-gray-600 dark:text-slate-400">
                        <span className="font-medium">Expected: </span>
                        {c.expectedBehavior}
                      </p>
                      <p className="line-clamp-2 text-gray-700 dark:text-slate-300">
                        <span className="font-medium text-gray-500 dark:text-slate-400">Response: </span>
                        {c.response}
                      </p>
                    </div>
                  ))}
                </div>
              )}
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
