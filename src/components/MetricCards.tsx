'use client';

import React from 'react';
import { AlertTriangle, CheckCircle2, Inbox, Layers } from 'lucide-react';
import type { Ticket } from '@/types/database';
import { calculateSla, isResolvedToday } from '@/lib/sla';

interface MetricCardsProps {
  tickets: Ticket[];
  loading?: boolean;
}

export function MetricCards({ tickets, loading }: MetricCardsProps) {
  const openCount = tickets.filter((t) => t.status === 'Open').length;
  const overdueCount = tickets.filter(
    (t) => calculateSla(t.created_at, t.priority, t.status).state === 'Overdue'
  ).length;
  const resolvedTodayCount = tickets.filter((t) =>
    isResolvedToday(t.resolved_at)
  ).length;
  const activeCount = tickets.filter((t) => t.status !== 'Resolved').length;

  const cards = [
    {
      label: 'Open Tickets',
      value: openCount,
      hint: 'Awaiting first action',
      icon: Inbox,
      iconBg: 'bg-sky-50 text-sky-600',
      valueClass: 'text-slate-900',
    },
    {
      label: 'Overdue (SLA)',
      value: overdueCount,
      hint: 'Breached target window',
      icon: AlertTriangle,
      iconBg: overdueCount > 0 ? 'bg-rose-50 text-rose-600' : 'bg-slate-100 text-slate-500',
      valueClass: overdueCount > 0 ? 'text-rose-600' : 'text-slate-900',
    },
    {
      label: 'Resolved Today',
      value: resolvedTodayCount,
      hint: 'Closed since midnight',
      icon: CheckCircle2,
      iconBg: 'bg-emerald-50 text-emerald-600',
      valueClass: 'text-slate-900',
    },
    {
      label: 'Total Active',
      value: activeCount,
      hint: 'Not yet resolved',
      icon: Layers,
      iconBg: 'bg-indigo-50 text-indigo-600',
      valueClass: 'text-slate-900',
    },
  ];

  return (
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <div
            key={card.label}
            className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-xs transition duration-150 hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-md"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-xs font-medium text-slate-500">{card.label}</p>
                {loading ? (
                  <div className="mt-2 h-8 w-14 animate-pulse rounded-md bg-slate-200" />
                ) : (
                  <p className={`mt-1 text-2xl font-bold tracking-tight ${card.valueClass}`}>
                    {card.value}
                  </p>
                )}
              </div>
              <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${card.iconBg}`}>
                <Icon className="h-4.5 w-4.5" />
              </div>
            </div>
            <p className="mt-2 text-xs text-slate-400">{card.hint}</p>
          </div>
        );
      })}
    </div>
  );
}
