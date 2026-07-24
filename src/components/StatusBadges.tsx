import React from 'react';
import { Clock, AlertTriangle, CheckCircle2, CircleDot } from 'lucide-react';
import type { TicketCategory, TicketPriority, TicketStatus } from '@/types/database';
import type { SlaState } from '@/lib/sla';

export function StatusBadge({ status }: { status: TicketStatus }) {
  const styles: Record<TicketStatus, string> = {
    Open: 'bg-sky-50 text-sky-700 border-sky-200',
    'In Progress': 'bg-indigo-50 text-indigo-700 border-indigo-200',
    'Waiting on Customer': 'bg-amber-50 text-amber-700 border-amber-200',
    Resolved: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${styles[status]}`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current opacity-80" />
      {status}
    </span>
  );
}

export function PriorityBadge({ priority }: { priority: TicketPriority }) {
  const styles: Record<TicketPriority, string> = {
    Low: 'bg-slate-100 text-slate-700 border-slate-200',
    Medium: 'bg-blue-50 text-blue-700 border-blue-200',
    High: 'bg-orange-50 text-orange-700 border-orange-200',
    Urgent: 'bg-rose-50 text-rose-700 border-rose-200',
  };

  return (
    <span
      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-semibold whitespace-nowrap ${styles[priority]}`}
    >
      {priority}
    </span>
  );
}

export function CategoryBadge({ category }: { category: TicketCategory }) {
  return (
    <span className="inline-flex items-center rounded-md border border-slate-200 bg-white px-2 py-0.5 text-xs font-medium text-slate-600 whitespace-nowrap">
      {category}
    </span>
  );
}

export function SlaBadge({ state, label }: { state: SlaState; label: string }) {
  const config: Record<
    SlaState,
    { classes: string; icon: React.ComponentType<{ className?: string }> }
  > = {
    'On Track': {
      classes: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      icon: CircleDot,
    },
    'Due Soon': {
      classes: 'bg-amber-50 text-amber-800 border-amber-200',
      icon: Clock,
    },
    Overdue: {
      classes: 'bg-rose-50 text-rose-700 border-rose-200',
      icon: AlertTriangle,
    },
    Met: {
      classes: 'bg-slate-100 text-slate-600 border-slate-200',
      icon: CheckCircle2,
    },
  };

  const { classes, icon: Icon } = config[state];

  return (
    <span
      title={label}
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${classes}`}
    >
      <Icon className="h-3 w-3 shrink-0" />
      <span>{state === 'Met' ? 'Resolved' : state}</span>
      {state !== 'Met' && <span className="hidden opacity-75 sm:inline">· {label}</span>}
    </span>
  );
}
