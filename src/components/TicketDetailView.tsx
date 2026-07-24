'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Clock,
  Loader2,
  Lock,
  MessageSquare,
  Send,
  ShieldCheck,
  User,
} from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/components/AuthProvider';
import { useToast } from '@/components/ToastProvider';
import {
  TICKET_PRIORITIES,
  TICKET_STATUSES,
  type Ticket,
  type TicketMessage,
  type TicketPriority,
  type TicketStatus,
} from '@/types/database';
import { calculateSla, formatRelativeTime } from '@/lib/sla';
import {
  CategoryBadge,
  PriorityBadge,
  SlaBadge,
  StatusBadge,
} from '@/components/StatusBadges';

interface TicketDetailViewProps {
  ticketId: string;
}

export function TicketDetailView({ ticketId }: TicketDetailViewProps) {
  const { user, profile } = useAuth();
  const { showToast } = useToast();
  const isAgent = profile?.role === 'agent';

  const [ticket, setTicket] = useState<Ticket | null>(null);
  const [messages, setMessages] = useState<TicketMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  const [replyText, setReplyText] = useState('');
  const [isInternal, setIsInternal] = useState(false);
  const [sending, setSending] = useState(false);
  const [updatingMeta, setUpdatingMeta] = useState(false);

  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([
      supabase
        .from('tickets')
        .select(
          '*, customer:profiles!tickets_customer_id_fkey(id, full_name, role), assigned_agent:profiles!tickets_assigned_agent_id_fkey(id, full_name, role)'
        )
        .eq('id', ticketId)
        .maybeSingle(),
      supabase
        .from('ticket_messages')
        .select('*, sender:profiles!ticket_messages_sender_id_fkey(id, full_name, role)')
        .eq('ticket_id', ticketId)
        .order('created_at', { ascending: true }),
    ]).then(([ticketRes, messagesRes]) => {
      if (!active) return;
      if (ticketRes.error || !ticketRes.data) {
        setNotFound(true);
        setTicket(null);
      } else {
        setNotFound(false);
        setTicket(ticketRes.data as Ticket);
      }

      if (!messagesRes.error && messagesRes.data) {
        setMessages(messagesRes.data as TicketMessage[]);
      }
      setLoading(false);
    });

    return () => {
      active = false;
    };
  }, [ticketId]);

  // Realtime subscription for live ticket updates and new replies
  useEffect(() => {
    const channel = supabase
      .channel(`ticket-detail-${ticketId}`)
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'tickets',
          filter: `id=eq.${ticketId}`,
        },
        (payload) => {
          setTicket((prev) => (prev ? { ...prev, ...(payload.new as Partial<Ticket>) } : prev));
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'ticket_messages',
          filter: `ticket_id=eq.${ticketId}`,
        },
        async (payload) => {
          const newMsg = payload.new as TicketMessage;
          // Double-check client-side as defense in depth (RLS already filters on server)
          if (!isAgent && newMsg.is_internal) return;

          const { data: fullMsg } = await supabase
            .from('ticket_messages')
            .select('*, sender:profiles!ticket_messages_sender_id_fkey(id, full_name, role)')
            .eq('id', newMsg.id)
            .maybeSingle();

          setMessages((prev) => {
            if (prev.some((m) => m.id === newMsg.id)) return prev;
            return [...prev, (fullMsg ?? newMsg) as TicketMessage];
          });
          setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 100);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [ticketId, isAgent]);

  const handleUpdateField = async (
    field: 'status' | 'priority',
    value: TicketStatus | TicketPriority
  ) => {
    if (!ticket || !isAgent) return;
    setUpdatingMeta(true);

    const updates: Partial<Ticket> & { assigned_agent_id?: string | null } = {
      [field]: value,
    };
    if (!ticket.assigned_agent_id && user) {
      updates.assigned_agent_id = user.id;
    }

    const { data, error } = await supabase
      .from('tickets')
      .update(updates)
      .eq('id', ticket.id)
      .select(
        '*, customer:profiles!tickets_customer_id_fkey(id, full_name, role), assigned_agent:profiles!tickets_assigned_agent_id_fkey(id, full_name, role)'
      )
      .single();

    setUpdatingMeta(false);

    if (error) {
      showToast(`Could not update ${field}`, { description: error.message, type: 'error' });
      return;
    }

    setTicket(data as Ticket);
    showToast(`${field === 'status' ? 'Status' : 'Priority'} updated to ${value}`);
  };

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = replyText.trim();
    if (!trimmed || !user || !ticket) return;

    setSending(true);
    const { data, error } = await supabase
      .from('ticket_messages')
      .insert({
        ticket_id: ticket.id,
        sender_id: user.id,
        message: trimmed,
        is_internal: isAgent ? isInternal : false,
      })
      .select('*, sender:profiles!ticket_messages_sender_id_fkey(id, full_name, role)')
      .single();

    setSending(false);

    if (error) {
      showToast('Failed to send reply', { description: error.message, type: 'error' });
      return;
    }

    const inserted = data as TicketMessage;
    setMessages((prev) => (prev.some((m) => m.id === inserted.id) ? prev : [...prev, inserted]));
    setReplyText('');
    showToast(isAgent && isInternal ? 'Internal note saved' : 'Reply sent');
    setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 100);
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-5 w-32 animate-pulse rounded bg-slate-200" />
        <div className="h-40 animate-pulse rounded-2xl border border-slate-200 bg-white" />
        <div className="h-64 animate-pulse rounded-2xl border border-slate-200 bg-white" />
      </div>
    );
  }

  if (notFound || !ticket) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center">
        <h2 className="text-lg font-semibold text-slate-900">Ticket not found</h2>
        <p className="mt-1 text-sm text-slate-500">
          This ticket may have been removed or you may not have permission to view it.
        </p>
        <Link
          href="/dashboard"
          className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Dashboard
        </Link>
      </div>
    );
  }

  const sla = calculateSla(ticket.created_at, ticket.priority, ticket.status);

  return (
    <div className="space-y-6">
      <Link
        href="/dashboard"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 transition hover:text-indigo-600"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Dashboard
      </Link>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Left: Ticket description + Conversation thread */}
        <div className="space-y-6 lg:col-span-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-sm font-bold text-indigo-600">
                {ticket.ticket_code}
              </span>
              <StatusBadge status={ticket.status} />
              <PriorityBadge priority={ticket.priority} />
              <CategoryBadge category={ticket.category} />
              <SlaBadge state={sla.state} label={sla.label} />
            </div>

            <h1 className="mt-3 text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
              {ticket.title}
            </h1>

            <p className="mt-1 text-xs text-slate-500">
              Opened by{' '}
              <span className="font-medium text-slate-700">
                {ticket.customer?.full_name || 'Customer'}
              </span>{' '}
              · {formatRelativeTime(ticket.created_at)}
            </p>

            <div className="mt-5 whitespace-pre-wrap rounded-xl border border-slate-100 bg-slate-50 p-4 text-sm leading-relaxed text-slate-800">
              {ticket.description}
            </div>
          </div>

          {/* Conversation thread */}
          <div className="rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="flex items-center gap-2 border-b border-slate-100 px-6 py-4">
              <MessageSquare className="h-4 w-4 text-slate-400" />
              <h2 className="text-sm font-semibold text-slate-900">
                Conversation ({messages.length})
              </h2>
            </div>

            <div className="divide-y divide-slate-100">
              {messages.length === 0 ? (
                <div className="px-6 py-10 text-center text-sm text-slate-500">
                  No replies yet. Start the conversation below.
                </div>
              ) : (
                messages.map((msg) => {
                  const senderIsAgent = msg.sender?.role === 'agent';
                  const isMine = msg.sender_id === user?.id;
                  return (
                    <div
                      key={msg.id}
                      className={`px-6 py-4 ${
                        msg.is_internal
                          ? 'border-l-4 border-amber-400 bg-amber-50/70'
                          : isMine
                            ? 'bg-white'
                            : 'bg-slate-50/40'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span
                            className={`flex h-7 w-7 items-center justify-center rounded-full text-xs ${
                              senderIsAgent
                                ? 'bg-indigo-100 text-indigo-700'
                                : 'bg-slate-200 text-slate-700'
                            }`}
                          >
                            {senderIsAgent ? (
                              <ShieldCheck className="h-3.5 w-3.5" />
                            ) : (
                              <User className="h-3.5 w-3.5" />
                            )}
                          </span>
                          <span className="text-sm font-semibold text-slate-900">
                            {msg.sender?.full_name || (senderIsAgent ? 'Support Agent' : 'Customer')}
                          </span>
                          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-600">
                            {senderIsAgent ? 'Agent' : 'Customer'}
                          </span>
                          {msg.is_internal && (
                            <span className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-800">
                              <Lock className="h-2.5 w-2.5" />
                              Internal Note
                            </span>
                          )}
                        </div>
                        <span className="text-xs text-slate-400">
                          {formatRelativeTime(msg.created_at)}
                        </span>
                      </div>
                      <p className="mt-2.5 whitespace-pre-wrap pl-9 text-sm leading-relaxed text-slate-800">
                        {msg.message}
                      </p>
                    </div>
                  );
                })
              )}
              <div ref={bottomRef} />
            </div>

            {/* Reply composer */}
            <form
              onSubmit={handleSendReply}
              className={`border-t border-slate-200 p-5 ${
                isAgent && isInternal ? 'bg-amber-50/50' : 'bg-slate-50/60'
              } rounded-b-2xl`}
            >
              {isAgent && (
                <div className="mb-3 flex items-center justify-between gap-2">
                  <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700">
                    <input
                      type="checkbox"
                      checked={isInternal}
                      onChange={(e) => setIsInternal(e.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 text-amber-600 focus:ring-amber-500"
                    />
                    <Lock className={`h-3.5 w-3.5 ${isInternal ? 'text-amber-700' : 'text-slate-400'}`} />
                    <span>Internal Note (hidden from customer)</span>
                  </label>
                </div>
              )}

              <textarea
                rows={3}
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                placeholder={
                  isAgent && isInternal
                    ? 'Write a private note for support agents only...'
                    : 'Write a reply...'
                }
                className={`w-full rounded-xl border px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 transition focus:outline-none focus:ring-2 ${
                  isAgent && isInternal
                    ? 'border-amber-300 bg-white focus:border-amber-500 focus:ring-amber-500/20'
                    : 'border-slate-300 bg-white focus:border-indigo-500 focus:ring-indigo-500/20'
                }`}
              />

              <div className="mt-3 flex items-center justify-between">
                <span className="text-xs text-slate-400">
                  {isAgent && isInternal
                    ? 'Protected by Supabase RLS — customers cannot read this.'
                    : 'Updates live for both customer and agent.'}
                </span>
                <button
                  type="submit"
                  disabled={sending || !replyText.trim()}
                  className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium text-white shadow-sm transition disabled:cursor-not-allowed disabled:opacity-60 ${
                    isAgent && isInternal
                      ? 'bg-amber-600 hover:bg-amber-700'
                      : 'bg-indigo-600 hover:bg-indigo-700'
                  }`}
                >
                  {sending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : isAgent && isInternal ? (
                    <Lock className="h-4 w-4" />
                  ) : (
                    <Send className="h-4 w-4" />
                  )}
                  {isAgent && isInternal ? 'Save Note' : 'Send Reply'}
                </button>
              </div>
            </form>
          </div>
        </div>

        {/* Right: Metadata & Agent controls */}
        <aside className="space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Ticket Details
            </h3>

            <dl className="mt-4 space-y-4 text-sm">
              <div>
                <dt className="text-xs font-medium text-slate-500">Status</dt>
                <dd className="mt-1">
                  {isAgent ? (
                    <select
                      disabled={updatingMeta}
                      value={ticket.status}
                      onChange={(e) =>
                        handleUpdateField('status', e.target.value as TicketStatus)
                      }
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:opacity-60"
                    >
                      {TICKET_STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <StatusBadge status={ticket.status} />
                  )}
                </dd>
              </div>

              <div>
                <dt className="text-xs font-medium text-slate-500">Priority</dt>
                <dd className="mt-1">
                  {isAgent ? (
                    <select
                      disabled={updatingMeta}
                      value={ticket.priority}
                      onChange={(e) =>
                        handleUpdateField('priority', e.target.value as TicketPriority)
                      }
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:opacity-60"
                    >
                      {TICKET_PRIORITIES.map((p) => (
                        <option key={p} value={p}>
                          {p}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <PriorityBadge priority={ticket.priority} />
                  )}
                </dd>
              </div>

              <div>
                <dt className="text-xs font-medium text-slate-500">SLA Target</dt>
                <dd className="mt-1 space-y-1">
                  <SlaBadge state={sla.state} label={sla.label} />
                  <p className="flex items-center gap-1 text-xs text-slate-500">
                    <Clock className="h-3 w-3" />
                    {sla.targetHours}h window · Due{' '}
                    {sla.targetDate.toLocaleString(undefined, {
                      month: 'short',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </p>
                </dd>
              </div>

              <div className="border-t border-slate-100 pt-3">
                <dt className="text-xs font-medium text-slate-500">Category</dt>
                <dd className="mt-1">
                  <CategoryBadge category={ticket.category} />
                </dd>
              </div>

              <div>
                <dt className="text-xs font-medium text-slate-500">Created</dt>
                <dd className="mt-0.5 text-xs text-slate-700">
                  {new Date(ticket.created_at).toLocaleString()}
                </dd>
              </div>

              <div>
                <dt className="text-xs font-medium text-slate-500">Last Updated</dt>
                <dd className="mt-0.5 text-xs text-slate-700">
                  {new Date(ticket.updated_at).toLocaleString()}
                </dd>
              </div>
            </dl>
          </div>
        </aside>
      </div>
    </div>
  );
}
