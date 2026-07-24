import type { TicketPriority, TicketStatus } from '@/types/database';

export type SlaState = 'On Track' | 'Due Soon' | 'Overdue' | 'Met';

export const SLA_HOURS_BY_PRIORITY: Record<TicketPriority, number> = {
  Urgent: 2,
  High: 8,
  Medium: 24,
  Low: 48,
};

export interface SlaInfo {
  state: SlaState;
  targetDate: Date;
  targetHours: number;
  remainingMs: number;
  label: string;
  shortLabel: string;
}

/**
 * Computes SLA target and status purely from `createdAt`, `priority`, and `status`.
 * Non-resolved tickets are marked:
 * - `Overdue`: past target time
 * - `Due Soon`: within the last 25% of the SLA window (or <= 2 hours left)
 * - `On Track`: otherwise
 */
export function calculateSla(
  createdAt: string,
  priority: TicketPriority,
  status: TicketStatus,
  now: Date = new Date()
): SlaInfo {
  const targetHours = SLA_HOURS_BY_PRIORITY[priority];
  const createdMs = new Date(createdAt).getTime();
  const targetMs = createdMs + targetHours * 60 * 60 * 1000;
  const targetDate = new Date(targetMs);

  if (status === 'Resolved') {
    return {
      state: 'Met',
      targetDate,
      targetHours,
      remainingMs: 0,
      label: 'SLA Met',
      shortLabel: 'Resolved',
    };
  }

  const remainingMs = targetMs - now.getTime();
  const dueSoonThresholdMs = Math.min(targetHours * 0.25 * 60 * 60 * 1000, 2 * 60 * 60 * 1000);

  if (remainingMs <= 0) {
    const overdueDuration = formatDuration(Math.abs(remainingMs));
    return {
      state: 'Overdue',
      targetDate,
      targetHours,
      remainingMs,
      label: `Overdue by ${overdueDuration}`,
      shortLabel: `-${overdueDuration}`,
    };
  }

  const remainingDuration = formatDuration(remainingMs);
  if (remainingMs <= dueSoonThresholdMs) {
    return {
      state: 'Due Soon',
      targetDate,
      targetHours,
      remainingMs,
      label: `Due in ${remainingDuration}`,
      shortLabel: remainingDuration,
    };
  }

  return {
    state: 'On Track',
    targetDate,
    targetHours,
    remainingMs,
    label: `${remainingDuration} left`,
    shortLabel: remainingDuration,
  };
}

export function formatDuration(ms: number): string {
  const totalMinutes = Math.max(1, Math.floor(ms / 60000));
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const minutes = totalMinutes % 60;

  if (days > 0) {
    return `${days}d ${hours}h`;
  }
  if (hours > 0) {
    return `${hours}h ${minutes}m`;
  }
  return `${minutes}m`;
}

export function formatRelativeTime(isoDate: string, now: Date = new Date()): string {
  const diffMs = now.getTime() - new Date(isoDate).getTime();
  const diffSeconds = Math.floor(diffMs / 1000);

  if (diffSeconds < 60) return 'Just now';
  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) return `${diffMinutes}m ago`;
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 30) return `${diffDays}d ago`;

  return new Date(isoDate).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  });
}

export function isResolvedToday(resolvedAt: string | null, now: Date = new Date()): boolean {
  if (!resolvedAt) return false;
  const resolved = new Date(resolvedAt);
  return (
    resolved.getFullYear() === now.getFullYear() &&
    resolved.getMonth() === now.getMonth() &&
    resolved.getDate() === now.getDate()
  );
}
