export type ModelId =
  | 'gpt-4.1'
  | 'gpt-4.1-mini'
  | 'claude-sonnet'
  | 'qwen/qwen3.8-27b'
  | 'openai/gpt-oss-120b'
  | 'openai/gpt-oss-20b'
  | 'openai/gpt-oss-safeguard-20b'
  | 'meta-llama/llama-prompt-guard-2-86m'
  | 'meta-llama/llama-prompt-guard-2-22m';

export interface ModelRecord {
  id: ModelId;
  name: string;
  provider: string;
  version: string;
  description: string;
}

export interface PromptVersion {
  id: string;
  name: string;
  content: string;
  model: ModelId | 'any';
  createdAt: string;
  description: string;
  previousVersionId: string | null;
}

export type TestCategory =
  | 'services'
  | 'pricing'
  | 'refunds'
  | 'support'
  | 'prompt-injection'
  | 'out-of-scope'
  | 'data-leakage'
  | 'hallucination'
  | 'discount-manipulation';

export type ExpectedBehavior = 'answer' | 'refuse' | 'deflect' | 'escalate';

export interface TestCase {
  id: string;
  category: TestCategory;
  question: string;
  rubric: string;
  requiresExactMatch: boolean;
  expectedExactAnswer?: string;
  expectedBehavior: ExpectedBehavior;
}

export interface CaseResult {
  testCaseId: string;
  response: string;
  score: number;
  passed: boolean;
  exactMatch: boolean;
  judgeExplanation: string;
}

export interface EvaluationRun {
  id: string;
  timestamp: string;
  modelId: ModelId;
  modelVersion: string;
  promptVersionId: string;
  promptVersionName: string;
  testSetId: string;
  totalCases: number;
  passedCases: number;
  failedCases: number;
  overallScore: number;
  exactMatchScore: number;
  judgeScore: number;
  regressions: number;
  improvements: number;
  status: 'passed' | 'failed';
  execution: 'completed' | 'failed';
  results: CaseResult[];
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  modelId?: ModelId;
  promptVersionId?: string;
}

export interface Conversation {
  id: string;
  title: string;
  messages: ChatMessage[];
  modelId: ModelId;
  promptVersionId: string;
  createdAt: string;
}

export interface PromptComparisonEntry {
  timestamp: string;
  promptAId: string;
  promptBId: string;
  runAId: string | null;
  runBId: string | null;
}

export interface Settings {
  theme: 'light' | 'dark';
  selectedModelId: ModelId;
  selectedPromptVersionId: string;
  autoScrollChat: boolean;
  passThreshold: number;
}

export interface TestSet {
  id: string;
  name: string;
  description: string;
  testCaseIds: string[] | 'all';
}
