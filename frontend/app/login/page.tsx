"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/lib/auth-context";
import { ApiError } from "@/lib/api";
import ErrorBanner from "@/components/ErrorBanner";
import Spinner from "@/components/Spinner";

export default function LoginPage() {
  const { login } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await login(email, password);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Something went wrong. Try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen bg-base-950 bg-grid-fade">
      <div className="hidden w-1/2 flex-col justify-between border-r border-base-800 p-12 lg:flex">
        <Link href="/" className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent-500 text-white font-bold">
            M
          </div>
          <span className="text-lg font-semibold text-white">Momentum</span>
        </Link>
        <div>
          <blockquote className="text-2xl font-medium leading-snug text-slate-200">
            &ldquo;We stopped debating what to post and who to email. Momentum
            queues the work — we just approve it.&rdquo;
          </blockquote>
          <p className="mt-4 text-sm text-slate-500">
            The GTM motion that runs itself, built for SaaS teams without a
            dedicated growth hire.
          </p>
        </div>
        <p className="text-xs text-slate-600">
          Momentum — content pipeline, outreach engine, and GTM strategist in one place.
        </p>
      </div>

      <div className="flex w-full items-center justify-center px-6 lg:w-1/2">
        <div className="w-full max-w-sm">
          <h1 className="mb-1 text-2xl font-semibold text-white">Welcome back</h1>
          <p className="mb-8 text-sm text-slate-400">
            Sign in to keep your GTM motion running.
          </p>

          <ErrorBanner message={error} />

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="label" htmlFor="email">
                Email
              </label>
              <input
                id="email"
                type="email"
                required
                autoComplete="email"
                className="input"
                placeholder="you@company.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <div>
              <label className="label" htmlFor="password">
                Password
              </label>
              <input
                id="password"
                type="password"
                required
                autoComplete="current-password"
                className="input"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
            <button type="submit" disabled={loading} className="btn-primary w-full">
              {loading && <Spinner className="h-4 w-4" />}
              Sign in
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-slate-500">
            Don&apos;t have an account?{" "}
            <Link href="/register" className="font-medium text-accent-400 hover:text-accent-300">
              Create one free
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
