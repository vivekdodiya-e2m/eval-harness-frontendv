import { useState } from 'react';
import { Database, RotateCcw, Save, ShieldCheck } from 'lucide-react';
import { Badge, Button, Card, CardHeader, ConfirmDialog, PageHeader, Select } from '@/components/ui';
import { MODELS } from '@/data/configs';
import { getComparisons, getConversations, getPromptVersions, getRuns, getSettings, resetAllData, updateSettings } from '@/lib/store';

export function SettingsPage({ settings, onSettingsChange }: { settings: ReturnType<typeof getSettings>; onSettingsChange: () => void }) {
  const [confirmReset, setConfirmReset] = useState(false);
  const [saved, setSaved] = useState(false);
  const prompts = getPromptVersions();
  const runs = getRuns();

  const storageStats = [
    { label: 'Evaluation runs stored', value: runs.length },
    { label: 'Prompt versions stored', value: prompts.length },
    { label: 'Saved conversations', value: getConversations().length },
    { label: 'Saved comparisons', value: getComparisons().length },
  ];

  return (
    <div className="space-y-6">
      <PageHeader title="Settings" subtitle="Chat defaults, evaluation threshold, and stored data." />

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader title="Chat defaults" subtitle="Applied to new conversations and evaluations" />
          <div className="space-y-4 p-5">
            <Select
              label="Default model"
              value={settings.selectedModelId}
              onChange={(v) => { updateSettings({ selectedModelId: v as typeof settings.selectedModelId }); onSettingsChange(); }}
              options={MODELS.map((m) => ({ value: m.id, label: `${m.name} (${m.provider})` }))}
            />
            <Select
              label="Default prompt version"
              value={settings.selectedPromptVersionId}
              onChange={(v) => { updateSettings({ selectedPromptVersionId: v }); onSettingsChange(); }}
              options={prompts.map((p) => ({ value: p.id, label: `${p.id} — ${p.name}` }))}
            />
            <label className="flex items-center justify-between rounded-lg border border-gray-200 px-3 py-2.5 text-sm dark:border-slate-800">
              <span className="text-gray-700 dark:text-slate-300">Auto-scroll chat to latest message</span>
              <input
                type="checkbox"
                checked={settings.autoScrollChat}
                onChange={(e) => { updateSettings({ autoScrollChat: e.target.checked }); onSettingsChange(); }}
                className="h-4 w-4 accent-teal-600"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-gray-600 dark:text-slate-400">Run pass threshold: {settings.passThreshold}%</span>
              <input
                type="range" min={50} max={100} step={5}
                value={settings.passThreshold}
                onChange={(e) => { updateSettings({ passThreshold: Number(e.target.value) }); onSettingsChange(); setSaved(true); }}
                className="w-full accent-teal-600"
              />
            </label>
            {saved && <p className="flex items-center gap-1 text-xs text-emerald-600 dark:text-emerald-400"><Save size={12} /> Saved automatically.</p>}
          </div>
        </Card>

        <Card>
          <CardHeader title="Stored data" subtitle="Everything below persists in your browser (localStorage) across refreshes" />
          <div className="space-y-3 p-5">
            {storageStats.map((s) => (
              <div key={s.label} className="flex items-center justify-between rounded-lg border border-gray-200 px-3 py-2.5 text-sm dark:border-slate-800">
                <span className="flex items-center gap-2 text-gray-700 dark:text-slate-300"><Database size={14} className="text-gray-400" /> {s.label}</span>
                <Badge tone="blue">{s.value}</Badge>
              </div>
            ))}
            <p className="flex items-start gap-1.5 rounded-lg bg-emerald-50 p-3 text-xs text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400">
              <ShieldCheck size={14} className="mt-0.5 shrink-0" />
              Historical runs and prompt versions are append-only: new evaluations and versions never overwrite old ones.
            </p>
            <Button variant="danger" onClick={() => setConfirmReset(true)}><RotateCcw size={14} /> Reset all demo data</Button>
          </div>
        </Card>
      </div>

      <ConfirmDialog
        open={confirmReset}
        title="Reset all data?"
        message="This clears every evaluation run, prompt version, conversation, and setting, then reseeds the demo data. This cannot be undone."
        confirmLabel="Reset data"
        destructive
        onCancel={() => setConfirmReset(false)}
        onConfirm={resetAllData}
      />
    </div>
  );
}
