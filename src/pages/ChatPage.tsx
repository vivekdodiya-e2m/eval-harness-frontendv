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
  const [loadingStatus, setLoadingStatus] = useState<string | null>(null);
  const [chatError, setChatError] = useState<string | null>(null);
  const [cooldownSec, setCooldownSec] = useState(0);
  const [rateLimitWait, setRateLimitWait] = useState<{
    waitSeconds: number;
    message: string;
    model?: string;
  } | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const promptVersions = getPromptVersions();

  const active = conversations.find((c) => c.id === activeId) ?? null;
  const messages = active?.messages ?? [];

  useEffect(() => {
    let mounted = true;
    void api
      .getConversations()
      .then((remote) => {
        if (!mounted || remote.length === 0) return;
        saveConversations(remote);
        setConversations(remote);
        setActiveId((prev) => (prev && remote.some((c) => c.id === prev) ? prev : remote[0].id));
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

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
    if (!loading) {
      setRateLimitWait(null);
      return;
    }
    let active = true;
    const poll = () => {
      void api
        .getRateLimitStatus()
        .then((statuses) => {
          if (!active) return;
          const entry = statuses[settings.selectedModelId];
          if (entry && entry.waitSeconds > 0) {
            setRateLimitWait((prev) => {
              if (!prev || prev.model !== settings.selectedModelId || Math.abs(prev.waitSeconds - entry.waitSeconds) >= 2) {
                return {
                  waitSeconds: entry.waitSeconds,
                  message: entry.message,
                  model: settings.selectedModelId,
                };
              }
              return prev;
            });
            setLoadingStatus(
              `Server is busy (rate limit) — waiting ${entry.waitSeconds}s and retrying automatically…`,
            );
          } else {
            setRateLimitWait((prev) => {
              if (prev) {
                setLoadingStatus(`Retrying request with ${settings.selectedModelId}…`);
              }
              return null;
            });
          }
        })
        .catch(() => {});
    };
    const id = window.setInterval(poll, 1000);
    poll();
    return () => {
      active = false;
      window.clearInterval(id);
    };
  }, [loading, settings.selectedModelId]);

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
    if (!q || loading || cooldownSec > 0) return;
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
    setChatError(null);
    setLoading(true);
    setLoadingStatus('Sending request...');

    void (async () => {
      try {
        let targetConvId = withUser.id;
        // Create on backend directly if this is a local-only conversation ID
        if (/^conv-\d+$/.test(targetConvId)) {
          setLoadingStatus('Creating conversation...');
          const created = await api.createConversation({
            title: withUser.title,
            modelId: settings.selectedModelId,
            promptVersionId: settings.selectedPromptVersionId,
          });
          targetConvId = created.id;
        } else {
          try {
            await api.getConversation(targetConvId);
          } catch {
            setLoadingStatus('Creating conversation...');
            const created = await api.createConversation({
              title: withUser.title,
              modelId: settings.selectedModelId,
              promptVersionId: settings.selectedPromptVersionId,
            });
            targetConvId = created.id;
          }
        }
        setLoadingStatus(`Calling LLM (${settings.selectedModelId}) & generating response...`);
        const updated = await api.sendMessage(targetConvId, {
          content: q,
          modelId: settings.selectedModelId,
          promptVersionId: settings.selectedPromptVersionId,
        });
        setLoadingStatus('Extracting & saving response...');
        const nextList = [updated, ...getConversations().filter((c) => c.id !== withUser.id && c.id !== updated.id)];
        saveConversations(nextList);
        setConversations(nextList);
        setActiveId(updated.id);
        setActiveConversationId(updated.id);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to get response from AI Bot.';
        const match = msg.match(/wait\s+(\d+)\s*s/i);
        if (match) setCooldownSec(Number(match[1]));
        setChatError(msg);
      } finally {
        setRateLimitWait(null);
        setLoading(false);
        setLoadingStatus(null);
      }
    })();
  };

  const handleClear = () => {
    if (!active) return;
    persist({ ...active, messages: [], title: 'New conversation' });
    setConfirmClear(false);
    void api.clearConversationMessages(active.id).catch(() => {});
  };

  const handleDeleteConversation = (id: string) => {
    setConversations((prev) => {
      const next = prev.filter((c) => c.id !== id);
      saveConversations(next);
      if (activeId === id) {
        const nextActive = next[0]?.id ?? null;
        setActiveId(nextActive);
        setActiveConversationId(nextActive);
      }
      return next;
    });
    void api.deleteConversation(id).catch(() => {});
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

      <div className="flex min-h-0 flex-1 gap-4">
        <aside className="hidden w-64 shrink-0 flex-col rounded-xl border border-gray-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900 md:flex">
          <div className="mb-2 flex items-center justify-between px-1">
            <span className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-slate-400">
              Chat History
            </span>
            <span className="text-[11px] text-gray-400">{conversations.length}</span>
          </div>
          <div className="flex-1 space-y-1 overflow-y-auto">
            {conversations.length === 0 ? (
              <p className="px-2 py-4 text-center text-xs text-gray-400 dark:text-slate-500">
                No conversations yet
              </p>
            ) : (
              conversations.map((c) => (
                <div
                  key={c.id}
                  className={`group flex items-center justify-between gap-1 rounded-lg px-2.5 py-2 text-xs transition-colors ${
                    c.id === activeId
                      ? 'bg-teal-50 font-medium text-teal-700 dark:bg-teal-500/10 dark:text-teal-400'
                      : 'text-gray-600 hover:bg-gray-50 dark:text-slate-300 dark:hover:bg-slate-800/60'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setActiveConversationId(c.id);
                      setActiveId(c.id);
                    }}
                    className="flex min-w-0 flex-1 items-center gap-2 text-left"
                  >
                    <MessageSquare size={13} className="shrink-0" />
                    <span className="truncate">{c.title}</span>
                  </button>
                  <button
                    type="button"
                    title="Delete conversation"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDeleteConversation(c.id);
                    }}
                    className="rounded p-1 text-gray-400 opacity-0 transition-opacity hover:bg-red-50 hover:text-red-600 group-hover:opacity-100 dark:hover:bg-red-950/40 dark:hover:text-red-400"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              ))
            )}
          </div>
        </aside>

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
          {chatError && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
              {chatError}
            </div>
          )}
          {rateLimitWait && rateLimitWait.waitSeconds > 0 && (
            <div className="flex items-center gap-3 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-300">
              <Spinner className="h-4 w-4 shrink-0 text-amber-600" />
              <div>
                <p className="font-semibold">
                  Server is busy — please wait {rateLimitWait.waitSeconds}s
                </p>
                <p className="mt-0.5">
                  Your message is saved on the backend and will be sent automatically once the timer finishes. No need to resend.
                </p>
              </div>
            </div>
          )}
          {loading && (
            <div className="flex items-center gap-2 text-xs text-gray-500 dark:text-slate-400">
              <span className="h-2 w-2 animate-pulse rounded-full bg-brand-600" />
              <span>
                {rateLimitWait && rateLimitWait.waitSeconds > 0
                  ? `Waiting ${rateLimitWait.waitSeconds}s before retrying automatically…`
                  : loadingStatus || 'Generating response...'}
              </span>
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
              disabled={loading || cooldownSec > 0}
              placeholder={
                loading
                  ? 'Waiting for response…'
                  : cooldownSec > 0
                    ? `Rate limit active — wait ${cooldownSec}s…`
                    : 'Ask about services, plans, pricing, support…'
              }
              className="flex-1 rounded-xl border border-gray-300 bg-white px-4 py-2.5 text-sm text-gray-900 placeholder-gray-400 focus:border-teal-500 focus:outline-none focus:ring-1 focus:ring-teal-500 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder-slate-500"
            />
            <Button type="submit" disabled={!input.trim() || loading || cooldownSec > 0}>
              <Send size={15} /> {cooldownSec > 0 ? `Wait ${cooldownSec}s` : 'Send'}
            </Button>
          </form>
        </div>
      </Card>
      </div>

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
