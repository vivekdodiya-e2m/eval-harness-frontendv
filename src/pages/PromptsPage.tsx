import { useState } from 'react';
import { Copy, FileCode2, GitCompare, Pencil, Plus, Save, X } from 'lucide-react';
import { Badge, Button, Card, CardHeader, ConfirmDialog, Drawer, PageHeader, Select, TextInput } from '@/components/ui';
import { MODELS } from '@/data/configs';
import { api } from '@/lib/api';
import { addPromptVersion, deletePromptVersion, getLatestRunForPrompt, getPromptVersions, getRuns, getSettings, updateSettings } from '@/lib/store';
import type { PromptVersion } from '@/types';
import { PromptCompareDrawer } from '@/pages/PromptCompareDrawer';

export function PromptsPage() {
  const [prompts, setPrompts] = useState<PromptVersion[]>(() => getPromptVersions());
  const [viewing, setViewing] = useState<PromptVersion | null>(null);
  const [editing, setEditing] = useState<PromptVersion | null>(null);
  const [creating, setCreating] = useState(false);
  const [draftContent, setDraftContent] = useState('');
  const [draftName, setDraftName] = useState('');
  const [draftModel, setDraftModel] = useState<'any' | PromptVersion['model']>('any');
  const [draftDesc, setDraftDesc] = useState('');
  const [confirmSave, setConfirmSave] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const handleDelete = async (promptId: string) => {
    setDeleteError(null);
    try {
      await api.deletePrompt(promptId);
      deletePromptVersion(promptId);
      const next = getPromptVersions();
      setPrompts(next);
      if (viewing?.id === promptId) setViewing(next[0] ?? null);
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : 'Failed to delete prompt version');
    }
  };
  const [comparing, setComparing] = useState(false);
  const [runsFor, setRunsFor] = useState<PromptVersion | null>(null);
  const settings = getSettings();
  const runs = getRuns();

  const latestScoreFor = (id: string) => {
    const run = getLatestRunForPrompt(id);
    return run ? run.overallScore : null;
  };

  const openEdit = (p: PromptVersion) => {
    setEditing(p);
    setCreating(false);
    setDraftName(`${p.name} (updated)`);
    setDraftContent(p.content);
    setDraftModel(p.model);
    setDraftDesc('');
  };

  const openCreate = () => {
    setCreating(true);
    setEditing(null);
    const latest = prompts[prompts.length - 1];
    setDraftName('New prompt version');
    setDraftContent(latest ? latest.content : '');
    setDraftModel('any');
    setDraftDesc('');
  };

  const saveNew = async () => {
    const base = editing ?? prompts[prompts.length - 1] ?? null;
    const id = `v${prompts.length + 1}`;
    const name = draftName || `Version ${id}`;
    const description =
      draftDesc ||
      (editing
        ? `Edited from ${editing.id}: updated instructions.`
        : 'New version created in Prompt History.');
    try {
      const created = await api.createPrompt({
        id,
        name,
        content: draftContent,
        model: draftModel,
        description,
        previousVersionId: base?.id ?? null,
      });
      addPromptVersion(created);
      setPrompts(getPromptVersions());
      setCreating(false);
      setEditing(null);
      setConfirmSave(false);
      setViewing(created);
    } catch {
      const version: PromptVersion = {
        id,
        name,
        content: draftContent,
        model: draftModel,
        createdAt: new Date().toISOString(),
        description,
        previousVersionId: base?.id ?? null,
      };
      addPromptVersion(version);
      setPrompts(getPromptVersions());
      setCreating(false);
      setEditing(null);
      setConfirmSave(false);
      setViewing(version);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Prompt History"
        subtitle="Every prompt version is kept forever — saving a new version never overwrites the old one."
        action={<Button onClick={openCreatingOrCheck}><Plus size={15} /> New prompt version</Button>}
      />

      <div className="grid gap-4 lg:grid-cols-2">
        {prompts.map((p) => {
          const score = latestScoreFor(p.id);
          const runCount = runs.filter((r) => r.promptVersionId === p.id).length;
          const prev = prompts.find((x) => x.id === p.previousVersionId);
          return (
            <Card key={p.id} className="flex flex-col">
              <CardHeader
                title={<span className="flex items-center gap-2">{p.name} <Badge tone="violet">{p.id}</Badge>{settings.selectedPromptVersionId === p.id && <Badge tone="blue">Active in chat</Badge>}</span>}
                subtitle={new Date(p.createdAt).toLocaleDateString([], { year: 'numeric', month: 'short', day: 'numeric' })}
                action={<Badge tone={score != null && score >= 80 ? 'green' : score != null ? 'amber' : 'gray'}>{score != null ? `Latest: ${score}%` : 'No runs'}</Badge>}
              />
              <div className="flex-1 space-y-3 p-5 text-sm">
                <p className="text-gray-600 dark:text-slate-400">{p.description}</p>
                <div className="flex flex-wrap gap-2 text-xs">
                  <Badge tone="gray">Model: {p.model === 'any' ? 'Any' : MODELS.find((m) => m.id === p.model)?.name}</Badge>
                  <Badge tone="gray">{runCount} evaluation run{runCount === 1 ? '' : 's'}</Badge>
                  {prev && <Badge tone="gray">Derived from {prev.id}</Badge>}
                </div>
                <pre className="max-h-32 overflow-y-auto whitespace-pre-wrap rounded-lg bg-gray-50 p-3 text-xs leading-relaxed text-gray-700 dark:bg-slate-950 dark:text-slate-300">{p.content}</pre>
              </div>
              <div className="flex flex-wrap gap-2 border-t border-gray-200 px-5 py-3 dark:border-slate-800">
                <Button size="sm" variant="secondary" onClick={() => { setViewing(p); setDraftContent(p.content); }}><FileCode2 size={13} /> View / edit</Button>
                <Button size="sm" variant="secondary" onClick={() => setRunsFor(p)}>Evaluation runs</Button>
                <Button size="sm" variant="secondary" onClick={() => { setComparing(true); }}><GitCompare size={13} /> Compare</Button>
                <Button size="sm" variant="secondary" onClick={() => { navigator.clipboard?.writeText(p.content).catch(() => {}); }}><Copy size={13} /> Copy</Button>
              </div>
            </Card>
          );
        })}
      </div>

      {/* View / edit drawer */}
      <Drawer open={!!viewing} onClose={() => setViewing(null)} title={viewing ? `Prompt ${viewing.id} — ${viewing.name}` : ''}>
        {viewing && (
          <div className="space-y-4">
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300">
              Editing creates a <strong>new version</strong>. Previous versions are never modified.
            </div>
            <TextInput label="Prompt name" value={draftName} onChange={setDraftName} />
            <div>
              <span className="mb-1 block text-xs font-medium text-gray-600 dark:text-slate-400">Prompt content</span>
              <textarea
                value={draftContent}
                onChange={(e) => setDraftContent(e.target.value)}
                rows={14}
                className="w-full rounded-lg border border-gray-300 bg-white p-3 font-mono text-xs text-gray-900 focus:border-teal-500 focus:outline-none focus:ring-1 focus:ring-teal-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
            <Select
              label="Associated model"
              value={draftModel}
              onChange={(v) => setDraftModel(v as PromptVersion['model'])}
              options={[{ value: 'any', label: 'Any model' }, ...MODELS.map((m) => ({ value: m.id, label: m.name }))]}
            />
            <TextInput label="Description of changes" value={draftDesc} onChange={setDraftDesc} placeholder="What changed in this version?" />
            {deleteError && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
                {deleteError}
              </div>
            )}
            <div className="flex gap-2">
              <Button onClick={() => setConfirmSave(true)} disabled={!draftContent.trim()}><Save size={14} /> Save as new version</Button>
              {viewing && (
                <Button variant="secondary" onClick={() => void handleDelete(viewing.id)}>Delete</Button>
              )}
              <Button variant="secondary" onClick={() => setViewing(null)}><X size={14} /> Close</Button>
            </div>
          </div>
        )}
      </Drawer>

      {/* Create drawer */}
      <Drawer open={creating} onClose={() => setCreating(false)} title="Create new prompt version">
        <div className="space-y-4">
          <TextInput label="Prompt name" value={draftName} onChange={setDraftName} />
          <div>
            <span className="mb-1 block text-xs font-medium text-gray-600 dark:text-slate-400">Prompt content</span>
            <textarea
              value={draftContent}
              onChange={(e) => setDraftContent(e.target.value)}
              rows={14}
              className="w-full rounded-lg border border-gray-300 bg-white p-3 font-mono text-xs text-gray-900 focus:border-teal-500 focus:outline-none focus:ring-1 focus:ring-teal-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>
          <Select
            label="Associated model"
            value={draftModel}
            onChange={(v) => setDraftModel(v as PromptVersion['model'])}
            options={[{ value: 'any', label: 'Any model' }, ...MODELS.map((m) => ({ value: m.id, label: m.name }))]}
          />
          <TextInput label="Description of changes" value={draftDesc} onChange={setDraftDesc} placeholder="What changed in this version?" />
          <Button onClick={() => setConfirmSave(true)} disabled={!draftContent.trim()}><Save size={14} /> Save new version</Button>
        </div>
      </Drawer>

      <PromptCompareDrawer open={comparing} onClose={() => setComparing(false)} prompts={prompts} />

      <Drawer open={!!runsFor} onClose={() => setRunsFor(null)} title={runsFor ? `Evaluation runs for ${runsFor.id}` : ''}>
        {runsFor && (
          <div className="space-y-3">
            {runs.filter((r) => r.promptVersionId === runsFor.id).length === 0 && (
              <p className="py-8 text-center text-sm text-gray-500 dark:text-slate-400">No evaluation runs use this prompt yet.</p>
            )}
            {runs.filter((r) => r.promptVersionId === runsFor.id).map((r) => (
              <div key={r.id} className="flex items-center justify-between rounded-xl border border-gray-200 bg-white p-4 text-sm dark:border-slate-800 dark:bg-slate-900">
                <div>
                  <p className="font-medium text-gray-900 dark:text-slate-100">{r.id}</p>
                  <p className="text-xs text-gray-500 dark:text-slate-400">{new Date(r.timestamp).toLocaleString()} · {MODELS.find((m) => m.id === r.modelId)?.name}</p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge tone={r.overallScore >= 80 ? 'green' : r.overallScore >= 50 ? 'amber' : 'red'}>{r.overallScore}%</Badge>
                  <Badge tone={r.regressions > 0 ? 'red' : 'gray'}>{r.regressions} reg.</Badge>
                </div>
              </div>
            ))}
          </div>
        )}
      </Drawer>

      <ConfirmDialog
        open={confirmSave}
        title="Save new prompt version?"
        message="A new version will be added to the prompt history. Existing versions and their evaluation results remain untouched."
        confirmLabel="Save version"
        onCancel={() => setConfirmSave(false)}
        onConfirm={saveNew}
      />
    </div>
  );

  function openCreatingOrCheck() {
    openCreate();
  }
}
