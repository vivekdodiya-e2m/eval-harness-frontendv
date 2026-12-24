import type {
  Conversation,
  EvaluationRun,
  PromptComparisonEntry,
  PromptVersion,
  Settings,
  TestCase,
  TestSet,
} from '@/types';

const API_BASE = import.meta.env.VITE_API_BASE_URL ?? '';

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
    ...init,
  });
  if (!res.ok) {
    let detail = `HTTP ${res.status}`;
    try {
      const body = await res.json();
      if (body?.detail) detail = String(body.detail);
    } catch {
      // ignore non-JSON error body
    }
    throw new Error(detail);
  }
  if (res.status === 204) {
    return undefined as T;
  }
  return (await res.json()) as T;
}

export const api = {
  // Reference data
  getModels: () => request<Record<string, unknown>[]>('/api/v1/models'),
  getPrompts: () => request<PromptVersion[]>('/api/v1/prompts'),
  createPrompt: (payload: {
    name: string;
    content: string;
    model: string;
    description: string;
    previousVersionId?: string | null;
  }) =>
    request<PromptVersion>('/api/v1/prompts', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  deletePrompt: (promptId: string) =>
    request<void>(`/api/v1/prompts/${encodeURIComponent(promptId)}`, {
      method: 'DELETE',
    }),
  getTestCases: () => request<TestCase[]>('/api/v1/test-cases'),
  getTestSets: () => request<TestSet[]>('/api/v1/test-sets'),

  // Settings
  getSettings: () => request<Settings>('/api/v1/settings'),
  patchSettings: (patch: Partial<Settings>) =>
    request<Settings>('/api/v1/settings', {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),

  // Evaluation runs
  getRuns: () => request<EvaluationRun[]>('/api/v1/runs'),
  getRun: (runId: string) => request<EvaluationRun>(`/api/v1/runs/${encodeURIComponent(runId)}`),
  executeRun: (
    payload: {
      modelId: string;
      promptVersionId: string;
      testSetId: string;
      testCaseId?: string;
    },
    jobId?: string,
  ) =>
    request<EvaluationRun>(
      jobId ? `/api/v1/runs?jobId=${encodeURIComponent(jobId)}` : '/api/v1/runs',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
    ),
  getRunProgress: (jobId: string) =>
    request<{
      completed: number;
      total: number;
      remaining: number;
      status: string;
      rateLimitWaitSeconds?: number;
      rateLimitUntil?: number;
      rateLimitModel?: string;
      rateLimitMessage?: string;
      cases: Array<{
        testCaseId: string;
        question: string;
        expectedBehavior: string;
        response: string;
        score: number;
        passed: boolean;
      }>;
    }>(`/api/v1/runs/progress/${encodeURIComponent(jobId)}`),
  getRateLimitStatus: () =>
    request<Record<string, { waitSeconds: number; until: number; message: string }>>(
      '/api/v1/runs/rate-limit-status',
    ),
  getApiUsage: () =>
    request<Record<string, { last1m: number; last10m: number; last60m: number }>>(
      '/api/v1/runs/api-usage',
    ),

  // Comparisons
  getComparisons: () => request<PromptComparisonEntry[]>('/api/v1/comparisons'),
  createComparison: (payload: {
    promptAId: string;
    promptBId: string;
    runAId?: string | null;
    runBId?: string | null;
  }) =>
    request<PromptComparisonEntry>('/api/v1/comparisons', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Conversations & chat
  getConversations: () => request<Conversation[]>('/api/v1/conversations'),
  createConversation: (payload: {
    title?: string;
    modelId: string;
    promptVersionId: string;
  }) =>
    request<Conversation>('/api/v1/conversations', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getConversation: (conversationId: string) =>
    request<Conversation>(`/api/v1/conversations/${encodeURIComponent(conversationId)}`),
  sendMessage: async (
    conversationId: string,
    payload: { content: string; modelId?: string; promptVersionId?: string },
  ): Promise<Conversation> => {
    const res = await request<Conversation | { conversation: Conversation }>(
      `/api/v1/conversations/${encodeURIComponent(conversationId)}/messages`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
    );
    return 'conversation' in res ? res.conversation : res;
  },
  clearConversationMessages: (conversationId: string) =>
    request<Conversation>(
      `/api/v1/conversations/${encodeURIComponent(conversationId)}/messages`,
      { method: 'DELETE' },
    ),
  deleteConversation: (conversationId: string) =>
    request<void>(`/api/v1/conversations/${encodeURIComponent(conversationId)}`, {
      method: 'DELETE',
    }),

  // Admin
  resetDemo: () =>
    request<{ status: string; message: string }>('/api/v1/admin/reset', {
      method: 'POST',
    }),

  // Auth
  register: (payload: { email: string; name: string; password: string }) =>
    request<{ token: string; user: { id: number; email: string; name: string } }>(
      '/api/v1/auth/register',
      { method: 'POST', body: JSON.stringify(payload) },
    ),
  login: (payload: { email: string; password: string }) =>
    request<{ token: string; user: { id: number; email: string; name: string } }>(
      '/api/v1/auth/login',
      { method: 'POST', body: JSON.stringify(payload) },
    ),
  me: (token: string) =>
    request<{ id: number; email: string; name: string }>('/api/v1/auth/me', {
      headers: { Authorization: `Bearer ${token}` },
    }),
};
