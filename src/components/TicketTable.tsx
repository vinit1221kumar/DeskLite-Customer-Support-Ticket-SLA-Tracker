'use client';

import React from 'react';
import Link from 'next/link';
import { Inbox, ArrowRight } from 'lucide-react';
import {
  TICKET_STATUSES,
  type Ticket,
  type TicketStatus,
} from '@/types/database';
import { calculateSla, formatRelativeTime } from '@/lib/sla';
import {
  CategoryBadge,
  PriorityBadge,
  SlaBadge,
  StatusBadge,
} from '@/components/StatusBadges';

interface TicketTableProps {
  tickets: Ticket[];
  loading?: boolean;
  isAgent?: boolean;
  viewMode?: 'table' | 'kanban';
  emptyMessage?: string;
}

export function TicketTable({
  tickets,
  loading,
  isAgent = false,
  viewMode = 'table',
  emptyMessage = 'No tickets match your current filters.',
}: TicketTableProps) {
  if (loading) {
    return (
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="divide-y divide-slate-100">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="flex items-center gap-4 px-5 py-4">
              <div className="h-4 w-20 animate-pulse rounded bg-slate-200" />
              <div className="h-4 flex-1 animate-pulse rounded bg-slate-200" />
              <div className="hidden h-5 w-20 animate-pulse rounded-full bg-slate-200 sm:block" />
              <div className="hidden h-5 w-16 animate-pulse rounded-md bg-slate-200 md:block" />
              <div className="h-4 w-16 animate-pulse rounded bg-slate-200" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (tickets.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-400">
          <Inbox className="h-6 w-6" />
        </div>
        <h3 className="mt-3 text-sm font-semibold text-slate-900">No tickets found</h3>
        <p className="mt-1 max-w-sm text-sm text-slate-500">{emptyMessage}</p>
      </div>
    );
  }

  if (viewMode === 'kanban' && isAgent) {
    const grouped: Record<TicketStatus, Ticket[]> = {
      Open: [],
      'In Progress': [],
      'Waiting on Customer': [],
      Resolved: [],
    };
    tickets.forEach((t) => {
      grouped[t.status]?.push(t);
    });

    return (
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        {TICKET_STATUSES.map((status) => (
          <div
            key={status}
            className="flex flex-col rounded-xl border border-slate-200 bg-slate-50/70 p-3"
          >
            <div className="mb-3 flex items-center justify-between px-1">
              <StatusBadge status={status} />
              <span className="rounded-full bg-white px-2 py-0.5 text-xs font-semibold text-slate-600 shadow-xs">
                {grouped[status].length}
              </span>
            </div>

            <div className="flex flex-1 flex-col gap-2.5">
              {grouped[status].length === 0 ? (
                <div className="rounded-lg border border-dashed border-slate-200 bg-white/50 px-3 py-6 text-center text-xs text-slate-400">
                  No tickets
                </div>
              ) : (
                grouped[status].map((ticket) => {
                  const sla = calculateSla(ticket.created_at, ticket.priority, ticket.status);
                  return (
                    <Link
                      key={ticket.id}
                      href={`/tickets/${ticket.id}`}
                      className="group rounded-lg border border-slate-200 bg-white p-3 shadow-xs transition hover:border-indigo-300 hover:shadow-md"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs font-semibold text-indigo-600">
                          {ticket.ticket_code}
                        </span>
                        <PriorityBadge priority={ticket.priority} />
                      </div>
                      <p className="mt-1.5 line-clamp-2 text-sm font-medium text-slate-900 group-hover:text-indigo-700">
                        {ticket.title}
                      </p>
                      <div className="mt-3 flex items-center justify-between gap-2">
                        <SlaBadge state={sla.state} label={sla.shortLabel} />
                        <span className="text-[11px] text-slate-400">
                          {formatRelativeTime(ticket.updated_at)}
                        </span>
                      </div>
                    </Link>
                  );
                })
              )}
            </div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[680px] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <th className="px-4 py-3">Ticket</th>
              <th className="px-4 py-3">Category</th>
              <th className="px-4 py-3">Priority</th>
              <th className="px-4 py-3">Status</th>
              {isAgent && <th className="px-4 py-3">SLA</th>}
              <th className="px-4 py-3 text-right">Updated</th>
              <th className="w-10 px-3 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {tickets.map((ticket) => {
              const sla = calculateSla(ticket.created_at, ticket.priority, ticket.status);
              return (
                <tr
                  key={ticket.id}
                  className="group transition hover:bg-slate-50/90"
                >
                  <td className="px-4 py-3.5">
                    <Link href={`/tickets/${ticket.id}`} className="block">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-indigo-600">
                          {ticket.ticket_code}
                        </span>
                        {isAgent && ticket.customer?.full_name && (
                          <span className="text-xs text-slate-400">
                            · {ticket.customer.full_name}
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 font-medium text-slate-900 group-hover:text-indigo-700">
                        {ticket.title}
                      </p>
                    </Link>
                  </td>
                  <td className="px-4 py-3.5">
                    <CategoryBadge category={ticket.category} />
                  </td>
                  <td className="px-4 py-3.5">
                    <PriorityBadge priority={ticket.priority} />
                  </td>
                  <td className="px-4 py-3.5">
                    <StatusBadge status={ticket.status} />
                  </td>
                  {isAgent && (
                    <td className="px-4 py-3.5">
                      <SlaBadge state={sla.state} label={sla.shortLabel} />
                    </td>
                  )}
                  <td className="px-4 py-3.5 text-right text-xs text-slate-500 whitespace-nowrap">
                    {formatRelativeTime(ticket.updated_at)}
                  </td>
                  <td className="px-3 py-3.5 text-right">
                    <Link
                      href={`/tickets/${ticket.id}`}
                      aria-label={`Open ticket ${ticket.ticket_code}`}
                      className="inline-flex rounded-md p-1 text-slate-400 transition group-hover:bg-indigo-50 group-hover:text-indigo-600"
                    >
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
