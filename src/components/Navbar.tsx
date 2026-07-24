'use client';

import React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Headset, LogOut, Plus, ShieldCheck, User } from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';
import { useToast } from '@/components/ToastProvider';

interface NavbarProps {
  onNewTicket?: () => void;
}

export function Navbar({ onNewTicket }: NavbarProps) {
  const { user, profile, signOut } = useAuth();
  const router = useRouter();
  const { showToast } = useToast();

  const handleSignOut = async () => {
    await signOut();
    showToast('Signed out', { type: 'info' });
    router.push('/login');
  };

  const displayName =
    profile?.full_name || user?.email?.split('@')[0] || 'User';
  const isAgent = profile?.role === 'agent';

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Link
          href="/dashboard"
          className="flex items-center gap-2.5 transition hover:opacity-90"
        >
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm shadow-indigo-600/20">
            <Headset className="h-5 w-5" />
          </div>
          <div className="leading-tight">
            <span className="block text-base font-bold tracking-tight text-slate-900">
              DeskLite
            </span>
            <span className="block text-[11px] font-medium text-slate-500">
              {isAgent ? 'Agent Console' : 'Customer Portal'}
            </span>
          </div>
        </Link>

        <div className="flex items-center gap-3">
          {onNewTicket && !isAgent && (
            <button
              type="button"
              onClick={onNewTicket}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2"
            >
              <Plus className="h-4 w-4" />
              <span className="hidden sm:inline">New Ticket</span>
            </button>
          )}

          <div className="hidden items-center gap-2 rounded-full border border-slate-200 bg-slate-50 py-1 pl-2 pr-3 sm:flex">
            <span
              className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold ${
                isAgent
                  ? 'bg-indigo-100 text-indigo-700'
                  : 'bg-slate-200 text-slate-700'
              }`}
            >
              {isAgent ? <ShieldCheck className="h-3.5 w-3.5" /> : <User className="h-3.5 w-3.5" />}
            </span>
            <div className="flex items-center gap-2 text-xs">
              <span className="font-medium text-slate-800">{displayName}</span>
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                  isAgent
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-200 text-slate-700'
                }`}
              >
                {profile?.role ?? 'customer'}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={handleSignOut}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 hover:text-slate-900"
            title="Sign out"
          >
            <LogOut className="h-4 w-4" />
            <span className="hidden sm:inline">Sign Out</span>
          </button>
        </div>
      </div>
    </header>
  );
}
