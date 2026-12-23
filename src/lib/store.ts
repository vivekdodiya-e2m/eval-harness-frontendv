import { TEST_CASES } from '@/data/testCases';
import { PROMPT_VERSIONS, MODELS, TEST_SETS } from '@/data/configs';
import { api } from '@/lib/api';
import { runEvaluationCases, buildRun, getModel } from '@/lib/evalEngine';
import type {
  ChatMessage, Conversation, EvaluationRun, PromptComparisonEntry, PromptVersion, Settings,
} from '@/types';

const KEYS = {
  runs: 'rlp.evaluationRuns',
  settings: 'rlp.settings',
  conversations: 'rlp.conversations',
  activeConversation: 'rlp.activeConversationId',
  prompts: 'rlp.promptVersions',
  comparisons: 'rlp.comparisons',
  seeded: 'rlp.seeded.v1',
};

function load<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function save<T>(key: string, value: T) {
  localStorage.setItem(key, JSON.stringify(value));
}

const DEFAULT_SETTINGS: Settings = {
  theme: 'light',
  selectedModelId: 'qwen/qwen3.8-27b',
  selectedPromptVersionId: 'v3',
  autoScrollChat: true,
  passThreshold: 80,
};

// ---------- Seeding ----------

export async function hydrateStore(): Promise<void> {
  try {
    const [settings, runs, prompts, comparisons, conversations] = await Promise.all([
      api.getSettings(),
      api.getRuns(),
      api.getPrompts(),
      api.getComparisons(),
      api.getConversations(),
    ]);
    save(KEYS.settings, settings);
    save(KEYS.runs, runs);
    save(KEYS.prompts, prompts);
    save(KEYS.comparisons, comparisons);
    save(KEYS.conversations, conversations);
    localStorage.setItem(KEYS.seeded, '1');
  } catch {
    seedIfNeeded();
  }
}

export function seedIfNeeded(): void {
  if (localStorage.getItem(KEYS.seeded)) return;

  const now = Date.parse('2026-12-15T10:00:00.000Z');

  const mk = (runId: string, promptVersionId: string, modelId: EvaluationRun['modelId'], daysAgo: number, hour: number): EvaluationRun => {
    const timestamp = new Date(now - daysAgo * 86400000);
    timestamp.setUTCHours(hour, 12, 0, 0);
    const testCaseIds = TEST_CASES.map((t) => t.id);
    const results = runEvaluationCases({ modelId, promptVersionId, testSetId: 'all', testCaseIds });
    return buildRun(
      { modelId, promptVersionId, testSetId: 'all', testCaseIds, runId, timestamp: timestamp.toISOString(), previousRun: null },
      results,
    );
  };

  const runs: EvaluationRun[] = [
    mk('RUN-20261208-001', 'v3', 'gpt-4.1', 10, 11),
    mk('RUN-20261212-001', 'v2', 'gpt-4.1', 6, 15),
    mk('RUN-20261215-001', 'v1', 'gpt-4.1-mini', 3, 9),
  ];

  save(KEYS.runs, runs);
  save(KEYS.prompts, PROMPT_VERSIONS);
  save(KEYS.settings, { ...DEFAULT_SETTINGS, theme: 'light' });
  save(KEYS.comparisons, [] as PromptComparisonEntry[]);
  save(KEYS.conversations, [] as Conversation[]);
  localStorage.setItem(KEYS.seeded, '1');
}

// ---------- Settings ----------

export function getSettings(): Settings {
  return { ...DEFAULT_SETTINGS, ...load<Partial<Settings>>(KEYS.settings, {}) };
}

export function updateSettings(patch: Partial<Settings>): Settings {
  const next = { ...getSettings(), ...patch };
  save(KEYS.settings, next);
  void api.patchSettings(patch).catch(() => {});
  return next;
}

// ---------- Evaluation runs ----------

export function getRuns(): EvaluationRun[] {
  return load<EvaluationRun[]>(KEYS.runs, []);
}

export function saveRuns(runs: EvaluationRun[]) {
  save(KEYS.runs, runs);
}

export function addRun(run: EvaluationRun) {
  const runs = getRuns();
  save(KEYS.runs, [run, ...runs]);
}

export interface NewRunInput {
  modelId: EvaluationRun['modelId'];
  promptVersionId: string;
  testSetId: string;
}

export function executeEvaluation(input: NewRunInput): EvaluationRun {
  const testSet = TEST_SETS.find((s) => s.id === input.testSetId) ?? TEST_SETS[0];
  const testCaseIds = testSet.testCaseIds === 'all' ? TEST_CASES.map((t) => t.id) : testSet.testCaseIds;
  const runs = getRuns();
  const previousRun = findPreviousRun(runs, input.modelId, input.promptVersionId) ?? runs[0] ?? null;
  const count = runs.length + 1;
  const date = new Date();
  const stamp = `${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, '0')}${String(date.getDate()).padStart(2, '0')}`;
  const runId = `RUN-${stamp}-${String(count).padStart(3, '0')}`;
  const results = runEvaluationCases({ ...input, testCaseIds });
  const run = buildRun(
    { ...input, testCaseIds, runId, timestamp: date.toISOString(), previousRun },
    results,
  );
  addRun(run);
  void api
    .executeRun({
      modelId: input.modelId,
      promptVersionId: input.promptVersionId,
      testSetId: input.testSetId,
    })
    .then((serverRun) => {
      const updated = [serverRun, ...getRuns().filter((r) => r.id !== run.id && r.id !== serverRun.id)];
      saveRuns(updated);
    })
    .catch(() => {});
  return run;
}

function findPreviousRun(runs: EvaluationRun[], modelId: string, promptVersionId: string): EvaluationRun | null {
  const exact = runs.find((r) => r.modelId === modelId && r.promptVersionId === promptVersionId);
  return exact ?? null;
}

// ---------- Conversations ----------

export function getConversations(): Conversation[] {
  return load<Conversation[]>(KEYS.conversations, []);
}

export function saveConversations(conversations: Conversation[]) {
  save(KEYS.conversations, conversations);
}

export function getActiveConversationId(): string | null {
  return load<string | null>(KEYS.activeConversation, null);
}

export function setActiveConversationId(id: string | null) {
  if (id === null) localStorage.removeItem(KEYS.activeConversation);
  else save(KEYS.activeConversation, id);
}

export function newConversation(settings: Settings): Conversation {
  const conv: Conversation = {
    id: `conv-${Date.now()}`,
    title: 'New conversation',
    messages: [],
    modelId: settings.selectedModelId,
    promptVersionId: settings.selectedPromptVersionId,
    createdAt: new Date().toISOString(),
  };
  const conversations = getConversations();
  save(KEYS.conversations, [conv, ...conversations]);
  setActiveConversationId(conv.id);
  return conv;
}

// ---------- Prompt versions ----------

export function getPromptVersions(): PromptVersion[] {
  return load<PromptVersion[]>(KEYS.prompts, PROMPT_VERSIONS);
}

export function addPromptVersion(version: PromptVersion) {
  const prompts = getPromptVersions();
  save(KEYS.prompts, [...prompts, version]);
}

export function deletePromptVersion(promptId: string) {
  const prompts = getPromptVersions().filter((p) => p.id !== promptId);
  save(KEYS.prompts, prompts);
}

// ---------- Comparisons ----------

export function getComparisons(): PromptComparisonEntry[] {
  return load<PromptComparisonEntry[]>(KEYS.comparisons, []);
}

export function addComparison(entry: PromptComparisonEntry) {
  const comparisons = [entry, ...getComparisons()].slice(0, 20);
  save(KEYS.comparisons, comparisons);
}

// ---------- Derived data ----------

export function getModelHistory() {
  const runs = getRuns();
  return MODELS.map((m) => {
    const modelRuns = runs.filter((r) => r.modelId === m.id);
    const avgScore = modelRuns.length === 0
      ? null
      : Math.round(modelRuns.reduce((sum, r) => sum + r.overallScore, 0) / modelRuns.length);
    const promptScores = new Map<string, { total: number; count: number }>();
    for (const r of modelRuns) {
      const entry = promptScores.get(r.promptVersionId) ?? { total: 0, count: 0 };
      entry.total += r.overallScore;
      entry.count += 1;
      promptScores.set(r.promptVersionId, entry);
    }
    let bestPrompt: { id: string; score: number } | null = null;
    for (const [id, { total, count }] of promptScores) {
      const score = total / count;
      if (!bestPrompt || score > bestPrompt.score) bestPrompt = { id, score };
    }
    const latest = modelRuns.length === 0
      ? null
      : modelRuns.reduce((a, b) => (a.timestamp > b.timestamp ? a : b));
    return {
      ...m,
      runCount: modelRuns.length,
      avgScore,
      bestPromptVersionId: bestPrompt?.id ?? null,
      bestPromptScore: bestPrompt ? Math.round(bestPrompt.score) : null,
      latestUsageDate: latest?.timestamp ?? null,
    };
  });
}

export function getLatestRun(): EvaluationRun | null {
  const runs = getRuns();
  return runs.length === 0 ? null : runs.reduce((a, b) => (a.timestamp > b.timestamp ? a : b));
}

export function getLatestRunForPrompt(promptVersionId: string): EvaluationRun | null {
  const runs = getRuns().filter((r) => r.promptVersionId === promptVersionId);
  return runs.length === 0 ? null : runs.reduce((a, b) => (a.timestamp > b.timestamp ? a : b));
}

export function getLatestRunForModel(modelId: string): EvaluationRun | null {
  const runs = getRuns().filter((r) => r.modelId === modelId);
  return runs.length === 0 ? null : runs.reduce((a, b) => (a.timestamp > b.timestamp ? a : b));
}

export function getCaseLatestStatus(): Record<string, { passed: boolean; runId: string }> {
  const latest = getLatestRun();
  const map: Record<string, { passed: boolean; runId: string }> = {};
  if (!latest) return map;
  for (const r of latest.results) {
    map[r.testCaseId] = { passed: r.passed, runId: latest.id };
  }
  return map;
}

export function resetAllData() {
  Object.values(KEYS).forEach((k) => localStorage.removeItem(k));
  window.location.reload();
}

export function getCaseResultsForRun(run: EvaluationRun): (ReturnType<typeof getTestCaseRunResult>)[] {
  return run.results.map((r) => getTestCaseRunResult(run, r.testCaseId)).filter(Boolean) as ReturnType<typeof getTestCaseRunResult>[];
}

function getTestCaseRunResult(run: EvaluationRun, testCaseId: string) {
  const res = run.results.find((r) => r.testCaseId === testCaseId);
  if (!res) return null;
  const tc = TEST_CASES.find((t) => t.id === testCaseId);
  return { ...res, testCase: tc, model: getModel(run.modelId) };
}

export { KEYS };
export type { ChatMessage };
