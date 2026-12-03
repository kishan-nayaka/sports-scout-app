import { FormEvent, useMemo, useState } from 'react';
import { Lock, MessageSquare, RefreshCw, Send } from 'lucide-react';
import type { CurrentUser, DirectMessageItem } from '../types';
import { apiFetch } from '../lib/api';

interface DirectMessagesViewProps {
  currentUser: CurrentUser | null;
  messages: DirectMessageItem[];
  loading: boolean;
  error: string | null;
  onRefresh: () => Promise<void>;
}

interface ThreadGroup {
  key: string;
  athleteUserId: number;
  scoutUserId: number;
  counterpartName: string;
  counterpartRole: string;
  messages: DirectMessageItem[];
}

export function DirectMessagesView({
  currentUser,
  messages,
  loading,
  error,
  onRefresh,
}: DirectMessagesViewProps) {
  const [selectedThreadKey, setSelectedThreadKey] = useState<string | null>(null);
  const [replyBody, setReplyBody] = useState('');
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);

  const threads = useMemo<ThreadGroup[]>(() => {
    const map = new Map<string, ThreadGroup>();
    for (const msg of messages) {
      const key = `${msg.athleteUserId}-${msg.scoutUserId}`;
      const existing = map.get(key);
      if (existing) {
        existing.messages.push(msg);
      } else {
        const isCurrentAthlete = currentUser?.id === msg.athleteUserId;
        map.set(key, {
          key,
          athleteUserId: msg.athleteUserId,
          scoutUserId: msg.scoutUserId,
          counterpartName: isCurrentAthlete ? msg.scoutName : msg.athleteName,
          counterpartRole: isCurrentAthlete ? 'Authorized Scout' : 'Athlete',
          messages: [msg],
        });
      }
    }
    return Array.from(map.values());
  }, [messages, currentUser]);

  const activeThread =
    threads.find((t) => t.key === selectedThreadKey) ?? threads[0] ?? null;

  if (!currentUser || currentUser.role === 'guardian' || currentUser.role === 'admin') {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-3 max-w-xl mx-auto mt-6">
        <div className="w-11 h-11 rounded-lg bg-slate-100 flex items-center justify-center mx-auto">
          <Lock className="w-5 h-5 text-slate-600" aria-hidden="true" />
        </div>
        <h1 className="text-lg font-semibold text-slate-900">
          Direct Messages Restricted to Athletes &amp; Verified Scouts
        </h1>
        <p className="text-sm text-slate-600 leading-relaxed">
          To protect athlete privacy, direct messaging is only available between Athletes and
          Verified Same-Sport Scouts who have authorized contact access.
        </p>
      </div>
    );
  }

  async function handleReply(e: FormEvent) {
    e.preventDefault();
    if (!activeThread || !replyBody.trim()) return;
    setSending(true);
    setSendError(null);
    try {
      await apiFetch('/api/messages', {
        method: 'POST',
        body: JSON.stringify({
          athleteUserId: activeThread.athleteUserId,
          scoutUserId: activeThread.scoutUserId,
          body: replyBody.trim(),
        }),
      });
      setReplyBody('');
      await onRefresh();
    } catch (err: any) {
      setSendError(err.message || 'Could not send message.');
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-[#1B365D]">Direct Messages</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Private scouting threads between verified same-sport coaches and athletes on Drona
          </p>
        </div>
        <button
          type="button"
          onClick={() => onRefresh()}
          className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors self-start sm:self-auto"
        >
          <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Refresh Threads</span>
        </button>
      </div>

      {error ? (
        <div
          role="alert"
          className="p-4 bg-red-50 border border-red-200 rounded-lg text-sm text-red-800"
        >
          {error}
        </div>
      ) : null}

      {loading ? (
        <div className="h-96 bg-white border border-slate-200 rounded-xl animate-pulse" />
      ) : threads.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-2">
          <MessageSquare className="w-6 h-6 text-slate-400 mx-auto" aria-hidden="true" />
          <h2 className="text-base font-semibold text-slate-900">No conversations yet</h2>
          <p className="text-sm text-slate-500 max-w-md mx-auto">
            {currentUser.role === 'scout'
              ? 'Open an authorized same-sport athlete dossier in Talent Discovery to initiate your first direct message.'
              : 'Once a verified scout in your sport initiates contact (after your approval if manual approval is enabled), conversations will appear here.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 bg-white border border-slate-200 rounded-xl overflow-hidden min-h-[500px]">
          {/* Thread List */}
          <aside className="lg:col-span-4 border-b lg:border-b-0 lg:border-r border-slate-200 divide-y divide-slate-100">
            {threads.map((thread) => {
              const lastMsg = thread.messages[thread.messages.length - 1];
              const isSelected = activeThread?.key === thread.key;
              return (
                <button
                  key={thread.key}
                  type="button"
                  onClick={() => setSelectedThreadKey(thread.key)}
                  className={`w-full text-left p-4 transition-colors ${
                    isSelected ? 'bg-orange-50/70' : 'hover:bg-stone-50'
                  }`}
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-sm font-semibold text-slate-900 truncate">
                      {thread.counterpartName}
                    </span>
                    <span className="text-[11px] text-slate-500 shrink-0">
                      {thread.counterpartRole}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-1 line-clamp-2">
                    {lastMsg?.body}
                  </p>
                </button>
              );
            })}
          </aside>

          {/* Active Conversation */}
          <div className="lg:col-span-8 flex flex-col justify-between">
            {activeThread ? (
              <>
                <div className="px-5 py-4 border-b border-slate-200 bg-slate-50/50">
                  <h2 className="text-sm font-semibold text-slate-900">
                    {activeThread.counterpartName}
                  </h2>
                  <p className="text-xs text-slate-500">{activeThread.counterpartRole}</p>
                </div>

                <div className="flex-1 p-5 space-y-4 overflow-y-auto max-h-[380px]">
                  {activeThread.messages.map((msg) => {
                    const isMine = msg.senderUserId === currentUser.id;
                    return (
                      <div
                        key={msg.id}
                        className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                      >
                        <div
                          className={`max-w-[82%] rounded-xl px-4 py-3 text-sm leading-relaxed ${
                            isMine
                              ? 'bg-[#1B365D] text-white'
                              : 'bg-stone-100 text-slate-900'
                          }`}
                        >
                          <p>{msg.body}</p>
                        </div>
                        <span className="text-[11px] text-slate-400 mt-1 px-1">
                          {msg.senderName} ·{' '}
                          <span className="font-mono tabular-nums">
                            {new Date(msg.createdAt).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                        </span>
                      </div>
                    );
                  })}
                </div>

                <form
                  onSubmit={handleReply}
                  className="p-4 border-t border-slate-200 bg-slate-50/40 space-y-2"
                >
                  {sendError ? (
                    <p role="alert" className="text-xs text-red-700">
                      {sendError}
                    </p>
                  ) : null}
                  <div className="flex items-center gap-2">
                    <label htmlFor="dm-reply-input" className="sr-only">
                      Write a reply
                    </label>
                    <input
                      id="dm-reply-input"
                      type="text"
                      value={replyBody}
                      onChange={(e) => setReplyBody(e.target.value)}
                      placeholder={`Reply to ${activeThread.counterpartName}...`}
                      required
                      className="flex-1 px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-orange-600"
                    />
                    <button
                      type="submit"
                      disabled={sending || !replyBody.trim()}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium text-white bg-orange-700 hover:bg-orange-800 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
                    >
                      <Send className="w-4 h-4" aria-hidden="true" />
                      <span>{sending ? 'Sending...' : 'Send'}</span>
                    </button>
                  </div>
                </form>
              </>
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
}
