import { useState } from 'react';
import { Badge, Button, Drawer, Select } from '@/components/ui';
import type { PromptVersion } from '@/types';

export function PromptCompareDrawer({ open, onClose, prompts }: { open: boolean; onClose: () => void; prompts: PromptVersion[] }) {
  const [aId, setAId] = useState(prompts[0]?.id ?? '');
  const [bId, setBId] = useState(prompts[prompts.length - 1]?.id ?? '');
  const a = prompts.find((p) => p.id === aId);
  const b = prompts.find((p) => p.id === bId);

  const diffLines = (() => {
    if (!a || !b) return [];
    const aLines = a.content.split('\n');
    const bLines = b.content.split('\n');
    const bSet = new Set(bLines);
    const aSet = new Set(aLines);
    const removed = aLines.filter((l) => !bSet.has(l));
    const added = bLines.filter((l) => !aSet.has(l));
    return { removed, added };
  })();

  return (
    <Drawer open={open} onClose={onClose} title="Compare prompt versions" wide>
      <div className="space-y-4">
        <div className="grid gap-4 md:grid-cols-2">
          <Select label="Version A" value={aId} onChange={setAId} options={prompts.map((p) => ({ value: p.id, label: `${p.id} — ${p.name}` }))} />
          <Select label="Version B" value={bId} onChange={setBId} options={prompts.map((p) => ({ value: p.id, label: `${p.id} — ${p.name}` }))} />
        </div>
        {a && b && (
          <div className="grid gap-4 md:grid-cols-2">
            {[a, b].map((p, i) => (
              <div key={p.id} className="rounded-xl border border-gray-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                <div className="mb-2 flex items-center gap-2">
                  <Badge tone="violet">{p.id}</Badge>
                  <span className="text-sm font-medium text-gray-900 dark:text-slate-100">{p.name}</span>
                </div>
                <p className="mb-2 text-xs text-gray-500 dark:text-slate-400">{new Date(p.createdAt).toLocaleString()}</p>
                <pre className="max-h-72 overflow-y-auto whitespace-pre-wrap rounded-lg bg-gray-50 p-3 text-xs leading-relaxed text-gray-700 dark:bg-slate-950 dark:text-slate-300">{p.content}</pre>
                {i === 1 && 'removed' in diffLines && (
                  <div className="mt-3 space-y-2">
                    {diffLines.added.length > 0 && (
                      <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-2.5 text-xs dark:border-emerald-500/30 dark:bg-emerald-500/10">
                        <p className="font-medium text-emerald-700 dark:text-emerald-400">Added in B</p>
                        <ul className="mt-1 list-inside list-disc space-y-0.5 text-emerald-700 dark:text-emerald-300">
                          {diffLines.added.map((l, idx) => <li key={idx}>{l || '·'}</li>)}
                        </ul>
                      </div>
                    )}
                    {diffLines.removed.length > 0 && (
                      <div className="rounded-lg border border-red-200 bg-red-50 p-2.5 text-xs dark:border-red-500/30 dark:bg-red-500/10">
                        <p className="font-medium text-red-700 dark:text-red-400">Removed in B</p>
                        <ul className="mt-1 list-inside list-disc space-y-0.5 text-red-700 dark:text-red-300">
                          {diffLines.removed.map((l, idx) => <li key={idx}>{l || '·'}</li>)}
                        </ul>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
        <div className="flex justify-end">
          <Button variant="secondary" onClick={onClose}>Close</Button>
        </div>
      </div>
    </Drawer>
  );
}
