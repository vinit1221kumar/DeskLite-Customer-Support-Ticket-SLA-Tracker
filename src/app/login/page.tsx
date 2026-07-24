'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  Headset,
  Loader2,
  ShieldCheck,
  User,
} from 'lucide-react';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';
import { useAuth } from '@/components/AuthProvider';
import { useToast } from '@/components/ToastProvider';

const DEMO_CUSTOMER_EMAIL = process.env.NEXT_PUBLIC_DEMO_CUSTOMER_EMAIL ?? '';
const DEMO_CUSTOMER_PASSWORD = process.env.NEXT_PUBLIC_DEMO_CUSTOMER_PASSWORD ?? '';
const DEMO_AGENT_EMAIL = process.env.NEXT_PUBLIC_DEMO_AGENT_EMAIL ?? '';
const DEMO_AGENT_PASSWORD = process.env.NEXT_PUBLIC_DEMO_AGENT_PASSWORD ?? '';

export default function LoginPage() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const { showToast } = useToast();

  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [demoLoading, setDemoLoading] = useState<'customer' | 'agent' | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!authLoading && user) {
      router.replace('/dashboard');
    }
  }, [user, authLoading, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!isSupabaseConfigured) {
      setError(
        'Supabase is not configured yet. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to .env.local.'
      );
      return;
    }

    setSubmitting(true);

    if (mode === 'signin') {
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      setSubmitting(false);

      if (signInError) {
        setError(signInError.message);
        return;
      }

      showToast('Welcome back!', { type: 'success' });
      router.push('/dashboard');
    } else {
      const { data, error: signUpError } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: {
            full_name: fullName.trim() || email.split('@')[0],
            role: 'customer',
          },
        },
      });
      setSubmitting(false);

      if (signUpError) {
        setError(signUpError.message);
        return;
      }

      if (data.session) {
        showToast('Account created!', { description: 'Redirecting to your dashboard...' });
        router.push('/dashboard');
      } else {
        showToast('Check your email', {
          description: 'Please confirm your email address to sign in.',
          type: 'info',
        });
        setMode('signin');
      }
    }
  };

  const handleDemoLogin = async (role: 'customer' | 'agent') => {
    setError(null);

    const demoEmail = role === 'customer' ? DEMO_CUSTOMER_EMAIL : DEMO_AGENT_EMAIL;
    const demoPassword = role === 'customer' ? DEMO_CUSTOMER_PASSWORD : DEMO_AGENT_PASSWORD;

    if (!isSupabaseConfigured) {
      setError(
        'Supabase environment variables are missing. See README.md for setup instructions.'
      );
      return;
    }

    if (!demoEmail || !demoPassword) {
      setError(
        `${role === 'agent' ? 'Agent' : 'Customer'} quick-access credentials are not set in .env.local. See README.md for setup instructions.`
      );
      return;
    }

    setDemoLoading(role);
    const { error: signInError } = await supabase.auth.signInWithPassword({
      email: demoEmail,
      password: demoPassword,
    });
    setDemoLoading(null);

    if (signInError) {
      setError(
        `${role === 'agent' ? 'Agent' : 'Customer'} sign-in failed: ${signInError.message}. Verify the account exists in Supabase Auth.`
      );
      return;
    }

    showToast(`Signed in as ${role === 'agent' ? 'Agent' : 'Customer'}`);
    router.push('/dashboard');
  };

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-slate-50 px-4 py-12">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 left-1/2 h-[420px] w-[720px] -translate-x-1/2 rounded-full bg-indigo-100/70 blur-3xl"
      />
      <div className="relative w-full max-w-md">
        {/* Brand */}
        <div className="mb-8 flex flex-col items-center text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-600 text-white shadow-lg shadow-indigo-600/25">
            <Headset className="h-6 w-6" />
          </div>
          <h1 className="mt-4 text-2xl font-bold tracking-tight text-slate-900">
            DeskLite
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Customer Support Ticket &amp; SLA Tracker
          </p>
        </div>

        {/* Auth Card */}
        <div className="rounded-2xl border border-slate-200/80 bg-white/95 p-6 shadow-xl shadow-slate-900/5 backdrop-blur-sm sm:p-7">
          {/* Mode Tabs */}
          <div className="mb-6 grid grid-cols-2 rounded-lg bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => {
                setMode('signin');
                setError(null);
              }}
              className={`rounded-md py-1.5 text-sm font-medium transition ${mode === 'signin'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
                }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('signup');
                setError(null);
              }}
              className={`rounded-md py-1.5 text-sm font-medium transition ${mode === 'signup'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
                }`}
            >
              Create Account
            </button>
          </div>

          {error && (
            <div className="mb-4 flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'signup' && (
              <div>
                <label htmlFor="full-name" className="mb-1 block text-xs font-medium text-slate-700">
                  Full Name
                </label>
                <input
                  id="full-name"
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Alex Rivera"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder-slate-400 transition focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>
            )}

            <div>
              <label htmlFor="email" className="mb-1 block text-xs font-medium text-slate-700">
                Email Address
              </label>
              <input
                id="email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@company.com"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder-slate-400 transition focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>

            <div>
              <label htmlFor="password" className="mb-1 block text-xs font-medium text-slate-700">
                Password
              </label>
              <input
                id="password"
                type="password"
                required
                minLength={6}
                autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder-slate-400 transition focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>

            <button
              type="submit"
              disabled={submitting || demoLoading !== null}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              {mode === 'signin' ? 'Sign In' : 'Create Customer Account'}
            </button>
          </form>

          {/* Quick Access Section */}
          <div className="mt-6 border-t border-slate-200 pt-5">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Quick Access
              </span>
              <span className="text-[11px] text-slate-400">One-click access</span>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <button
                type="button"
                disabled={submitting || demoLoading !== null}
                onClick={() => handleDemoLogin('customer')}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-800 transition hover:border-slate-300 hover:bg-slate-100 disabled:opacity-60"
              >
                {demoLoading === 'customer' ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <User className="h-3.5 w-3.5 text-slate-600" />
                )}
                Customer
              </button>

              <button
                type="button"
                disabled={submitting || demoLoading !== null}
                onClick={() => handleDemoLogin('agent')}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-semibold text-indigo-800 transition hover:border-indigo-300 hover:bg-indigo-100 disabled:opacity-60"
              >
                {demoLoading === 'agent' ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <ShieldCheck className="h-3.5 w-3.5 text-indigo-600" />
                )}
                Agent
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
