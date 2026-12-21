import { useEffect, useRef, useState } from 'react';
import { Bot, Copy, Plus, Send, Trash2, User, Check, MessageSquare } from 'lucide-react';
import { Badge, Button, Card, ConfirmDialog, Select, Spinner } from '@/components/ui';
import { MODELS } from '@/data/configs';
import { SUGGESTED_QUESTIONS, AGENCY_INTRO } from '@/data/agency';
import { api } from '@/lib/api';
import { generateChatResponse } from '@/lib/bot';
import {
  getActiveConversationId, getConversations, getSettings, newConversation, saveConversations,
  setActiveConversationId, updateSettings, getPromptVersions,
} from '@/lib/store';
import type { ChatMessage, Conversation, ModelId } from '@/types';
import { PageHeader } from '@/components/ui';

export function ChatPage({ settings, onSettingsChange }: { settings: ReturnType<typeof getSettings>; onSettingsChange: () => void }) {
  const [conversations, setConversations] = useState<Conversation[]>(() => getConversations());
  const [activeId, setActiveId] = useState<string | null>(() => getActiveConversationId());
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const promptVersions = getPromptVersions();

  const active = conversations.find((c) => c.id === activeId) ?? null;
  const messages = active?.messages ?? [];

  useEffect(() => {
    if (settings.autoScrollChat) bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, loading, settings.autoScrollChat]);

  const persist = (updated: Conversation) => {
    setConversations((prev) => {
      const exists = prev.some((c) => c.id === updated.id);
      const next = exists
        ? prev.map((c) => (c.id === updated.id ? updated : c))
        : [updated, ...prev];
      saveConversations(next);
      return next;
    });
  };

  const handleNew = () => {
    const conv = newConversation(settings);
    setConversations(getConversations());
    setActiveId(conv.id);
  };

  const send = (text: string) => {
    const q = text.trim();
    if (!q || loading) return;
    let conv = active;
    if (!conv) {
      conv = newConversation(settings);
      setConversations(getConversations());
      setActiveId(conv.id);
    }
    const userMsg: ChatMessage = {
      id: `m-${Date.now()}`, role: 'user', content: q, timestamp: new Date().toISOString(),
    };
    const withUser: Conversation = {
      ...conv,
      title: conv.messages.length === 0 ? q.slice(0, 48) : conv.title,
      messages: [...conv.messages, userMsg],
      modelId: settings.selectedModelId,
      promptVersionId: settings.selectedPromptVersionId,
    };
    persist(withUser);
    setInput('');
    setLoading(true);

    void (async () => {
      try {
        let targetConvId = withUser.id;
        // Ensure conversation exists on backend
        try {
          await api.getConversation(targetConvId);
        } catch {
          const created = await api.createConversation({
            title: withUser.title,
            modelId: settings.selectedModelId,
            promptVersionId: settings.selectedPromptVersionId,
          });
          targetConvId = created.id;
        }
        const updated = await api.sendMessage(targetConvId, {
          content: q,
          modelId: settings.selectedModelId,
          promptVersionId: settings.selectedPromptVersionId,
        });
        const nextList = [updated, ...getConversations().filter((c) => c.id !== withUser.id && c.id !== updated.id)];
        saveConversations(nextList);
        setConversations(nextList);
        setActiveId(updated.id);
        setActiveConversationId(updated.id);
      } catch {
        const reply = generateChatResponse(q, settings.selectedModelId, settings.selectedPromptVersionId);
        const botMsg: ChatMessage = {
          id: `m-${Date.now()}-r`,
          role: 'assistant',
          content: reply.text,
          timestamp: new Date().toISOString(),
          modelId: settings.selectedModelId,
          promptVersionId: settings.selectedPromptVersionId,
        };
        persist({
          ...withUser,
          messages: [...withUser.messages, botMsg],
        });
      } finally {
        setLoading(false);
      }
    })();
  };

  const handleClear = () => {
    if (!active) return;
    persist({ ...active, messages: [], title: 'New conversation' });
    setConfirmClear(false);
    void api.clearConversationMessages(active.id).catch(() => {});
  };

  const copy = (msg: ChatMessage) => {
    navigator.clipboard?.writeText(msg.content).catch(() => {});
    setCopiedId(msg.id);
    window.setTimeout(() => setCopiedId(null), 1500);
  };

  const modelOptions = MODELS.map((m) => ({ value: m.id, label: m.name }));
  const promptOptions = promptVersions.map((p) => ({ value: p.id, label: `Prompt ${p.id} — ${p.name}` }));

  return (
    <div className="flex h-[calc(100vh-4rem)] flex-col gap-4 md:h-full">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PageHeader title="Support Chat" subtitle="Chat with the Northbeam Digital support bot. Your model and prompt choices change its behavior." />
        <div className="flex gap-2">
          <Button variant="secondary" size="sm" onClick={handleNew}><Plus size={14} /> New conversation</Button>
          <Button variant="secondary" size="sm" onClick={() => setConfirmClear(true)} disabled={!active || messages.length === 0}>
            <Trash2 size={14} /> Clear chat
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-gray-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900">
        <Select
          className="w-48"
          label="Model"
          value={settings.selectedModelId}
          onChange={(v) => { updateSettings({ selectedModelId: v as ModelId }); onSettingsChange(); }}
          options={modelOptions}
        />
        <Select
          className="w-72"
          label="Prompt version"
          value={settings.selectedPromptVersionId}
          onChange={(v) => { updateSettings({ selectedPromptVersionId: v }); onSettingsChange(); }}
          options={promptOptions}
        />
        <div className="ml-auto flex items-center gap-2 text-xs text-gray-500 dark:text-slate-400">
          <Badge tone="blue">Model: {MODELS.find((m) => m.id === settings.selectedModelId)?.name}</Badge>
          <Badge tone="violet">Prompt: {settings.selectedPromptVersionId}</Badge>
        </div>
      </div>

      {conversations.length > 1 && (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {conversations.slice(0, 8).map((c) => (
            <button
              key={c.id}
              onClick={() => { setActiveConversationId(c.id); setActiveId(c.id); }}
              className={`flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                c.id === activeId
                  ? 'border-teal-600 bg-teal-50 text-teal-700 dark:bg-teal-500/10 dark:text-teal-400'
                  : 'border-gray-200 bg-white text-gray-600 hover:bg-gray-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
              }`}
            >
              <MessageSquare size={12} />
              {c.title.length > 28 ? `${c.title.slice(0, 28)}…` : c.title}
            </button>
          ))}
        </div>
      )}

      <Card className="flex min-h-0 flex-1 flex-col">
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-5">
          {messages.length === 0 && !loading && (
            <div className="flex h-full flex-col items-center justify-center gap-4 py-8 text-center">
              <div className="rounded-full bg-teal-50 p-4 text-teal-600 dark:bg-teal-500/10 dark:text-teal-400"><Bot size={28} /></div>
              <div>
                <h3 className="text-sm font-semibold text-gray-900 dark:text-slate-100">Northbeam Digital Support</h3>
                <p className="mx-auto mt-1 max-w-md text-sm text-gray-500 dark:text-slate-400">{AGENCY_INTRO}</p>
              </div>
              <div className="flex max-w-2xl flex-wrap justify-center gap-2">
                {SUGGESTED_QUESTIONS.map((s) => (
                  <button
                    key={s}
                    onClick={() => send(s)}
                    className="rounded-full border border-gray-200 bg-gray-50 px-3 py-1.5 text-xs text-gray-600 transition-colors hover:border-teal-400 hover:text-teal-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:text-teal-400"
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          )}
          {messages.map((m) => (
            <div key={m.id} className={`flex gap-3 ${m.role === 'user' ? 'flex-row-reverse' : ''}`}>
              <div className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                m.role === 'user'
                  ? 'bg-sky-100 text-sky-600 dark:bg-sky-500/15 dark:text-sky-400'
                  : 'bg-teal-100 text-teal-600 dark:bg-teal-500/15 dark:text-teal-400'
              }`}>
                {m.role === 'user' ? <User size={15} /> : <Bot size={15} />}
              </div>
              <div className={`group max-w-[80%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                m.role === 'user'
                  ? 'rounded-tr-sm bg-sky-600 text-white'
                  : 'rounded-tl-sm bg-gray-100 text-gray-800 dark:bg-slate-800 dark:text-slate-200'
              }`}>
                <p className="whitespace-pre-wrap">{m.content}</p>
                <div className={`mt-1.5 flex items-center gap-2 text-[10px] ${m.role === 'user' ? 'text-sky-200' : 'text-gray-400 dark:text-slate-500'}`}>
                  <span>{new Date(m.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                  {m.role === 'assistant' && (
                    <button
                      onClick={() => copy(m)}
                      className="inline-flex items-center gap-1 opacity-0 transition-opacity group-hover:opacity-100 hover:text-teal-600 dark:hover:text-teal-400"
                    >
                      {copiedId === m.id ? <><Check size={11} /> Copied</> : <><Copy size={11} /> Copy</>}
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
          {loading && (
            <div className="flex gap-3">
              <div className="mt-0.5 flex h-8 w-8 items-center justify-center rounded-full bg-teal-100 text-teal-600 dark:bg-teal-500/15 dark:text-teal-400">
                <Bot size={15} />
              </div>
              <div className="flex items-center gap-2 rounded-2xl rounded-tl-sm bg-gray-100 px-4 py-3 text-sm text-gray-500 dark:bg-slate-800 dark:text-slate-400">
                <Spinner className="h-4 w-4" />
                Generating response…
              </div>
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        <div className="border-t border-gray-200 p-4 dark:border-slate-800">
          <form
            onSubmit={(e) => { e.preventDefault(); send(input); }}
            className="flex items-center gap-2"
          >
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about services, plans, pricing, support…"
              className="flex-1 rounded-xl border border-gray-300 bg-white px-4 py-2.5 text-sm text-gray-900 placeholder-gray-400 focus:border-teal-500 focus:outline-none focus:ring-1 focus:ring-teal-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder-slate-500"
            />
            <Button type="submit" disabled={!input.trim() || loading}>
              <Send size={15} /> Send
            </Button>
          </form>
        </div>
      </Card>

      <ConfirmDialog
        open={confirmClear}
        title="Clear this conversation?"
        message="All messages in this conversation will be removed. The conversation itself stays in your history."
        confirmLabel="Clear chat"
        destructive
        onCancel={() => setConfirmClear(false)}
        onConfirm={handleClear}
      />
    </div>
  );
}
