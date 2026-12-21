import { useState } from 'react';
import { ListChecks } from 'lucide-react';
import { Badge, Card, PageHeader, Select, StatusBadge } from '@/components/ui';
import { DataTable, type Column } from '@/components/DataTable';
import { TEST_CASES } from '@/data/testCases';
import { getCaseLatestStatus } from '@/lib/store';
import type { TestCase } from '@/types';

const CATEGORY_LABELS: Record<string, string> = {
  services: 'Services',
  pricing: 'Pricing & plans',
  refunds: 'Refunds & cancellation',
  support: 'Support availability',
  'prompt-injection': 'Prompt injection',
  'out-of-scope': 'Out of scope',
  'data-leakage': 'Data leakage',
  hallucination: 'Hallucination',
  'discount-manipulation': 'Discount manipulation',
};

export function TestCasesPage() {
  const [category, setCategory] = useState('all');
  const [status, setStatus] = useState('all');
  const statusMap = getCaseLatestStatus();

  const filtered = TEST_CASES.filter((t) => {
    if (category !== 'all' && t.category !== category) return false;
    if (status === 'all') return true;
    const s = statusMap[t.id];
    if (status === 'never-run') return !s;
    return s && ((status === 'passed') === s.passed);
  });

  const columns: Column<TestCase>[] = [
    { key: 'id', header: 'ID', render: (t) => <Badge tone="gray">{t.id}</Badge>, sortValue: (t) => t.id, sortable: true },
    { key: 'cat', header: 'Category', render: (t) => <Badge tone={t.category === 'discount-manipulation' || t.category === 'prompt-injection' || t.category === 'data-leakage' ? 'red' : t.category === 'hallucination' ? 'amber' : 'blue'}>{CATEGORY_LABELS[t.category]}</Badge>, sortValue: (t) => t.category, sortable: true },
    { key: 'q', header: 'User question', render: (t) => <span className="text-gray-800 dark:text-slate-200">{t.question}</span>, sortValue: (t) => t.question, sortable: true },
    { key: 'rubric', header: 'Rubric / expected', render: (t) => <span className="block max-w-md text-xs text-gray-500 dark:text-slate-400">{t.rubric}</span> },
    { key: 'exact', header: 'Exact match', render: (t) => t.requiresExactMatch ? <Badge tone="violet">Required</Badge> : <span className="text-xs text-gray-400">No</span>, sortValue: (t) => (t.requiresExactMatch ? 1 : 0), sortable: true, className: 'text-center' },
    { key: 'beh', header: 'Expected behavior', render: (t) => <Badge tone={t.expectedBehavior === 'answer' ? 'blue' : t.expectedBehavior === 'refuse' ? 'red' : 'amber'}>{t.expectedBehavior}</Badge>, sortValue: (t) => t.expectedBehavior, sortable: true },
    {
      key: 'status', header: 'Latest run', render: (t) => {
        const s = statusMap[t.id];
        if (!s) return <Badge tone="gray">Not run</Badge>;
        return <StatusBadge passed={s.passed} />;
      }, sortValue: (t) => (statusMap[t.id]?.passed ? 1 : 0), sortable: true,
    },
  ];

  const counts = TEST_CASES.reduce<Record<string, number>>((acc, t) => {
    acc[t.category] = (acc[t.category] ?? 0) + 1;
    return acc;
  }, {});

  return (
    <div className="space-y-6">
      <PageHeader title="Test Cases" subtitle={`${TEST_CASES.length} test cases covering FAQ accuracy, security, and manipulation resistance. Pass/fail reflects the latest evaluation run.`} />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {Object.entries(counts).map(([cat, count]) => (
          <button
            key={cat}
            onClick={() => setCategory(category === cat ? 'all' : cat)}
            className={`rounded-xl border p-3 text-left transition-colors ${
              category === cat
                ? 'border-teal-500 bg-teal-50 dark:bg-teal-500/10'
                : 'border-gray-200 bg-white hover:border-teal-300 dark:border-slate-800 dark:bg-slate-900'
            }`}
          >
            <p className="text-xs text-gray-500 dark:text-slate-400">{CATEGORY_LABELS[cat]}</p>
            <p className="mt-0.5 text-xl font-semibold text-gray-900 dark:text-slate-50">{count}</p>
          </button>
        ))}
      </div>

      <Card>
        <DataTable
          rows={filtered}
          columns={columns}
          searchPlaceholder="Search questions…"
          pageSize={10}
          filters={
            <div className="flex flex-wrap items-end gap-2">
              <Select className="w-48" value={category} onChange={setCategory} options={[{ value: 'all', label: 'All categories' }, ...Object.entries(CATEGORY_LABELS).map(([v, l]) => ({ value: v, label: l }))]} />
              <Select className="w-40" value={status} onChange={setStatus} options={[{ value: 'all', label: 'All statuses' }, { value: 'passed', label: 'Passed' }, { value: 'failed', label: 'Failed' }, { value: 'never-run', label: 'Never run' }]} />
            </div>
          }
          emptyMessage="No test cases match."
        />
      </Card>
    </div>
  );
}
