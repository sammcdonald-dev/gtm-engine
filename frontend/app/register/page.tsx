"use client";

import { FormEvent, Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import { ApiError } from "@/lib/api";
import ErrorBanner from "@/components/ErrorBanner";
import Spinner from "@/components/Spinner";

function RegisterForm() {
  const { register } = useAuth();
  const searchParams = useSearchParams();
  const fromAudit = searchParams.get("from") === "audit";
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await register(email, password, name);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Something went wrong. Try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="w-full max-w-sm">
      <h1 className="mb-1 text-2xl font-semibold text-white">Create your account</h1>
      <p className="mb-8 text-sm text-slate-400">
        Set up your GTM engine in under two minutes.
      </p>

      {fromAudit && (
        <div className="mb-4 rounded-lg border border-accent-500/30 bg-accent-500/10 px-4 py-3 text-sm text-accent-300">
          Continuing from your GTM audit — we&apos;ll link your plan automatically
          once you sign up with the same email.
        </div>
      )}

      <ErrorBanner message={error} />

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="label" htmlFor="name">
            Full name
          </label>
          <input
            id="name"
            type="text"
            required
            autoComplete="name"
            className="input"
            placeholder="Jordan Rivera"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </div>
        <div>
          <label className="label" htmlFor="email">
            Work email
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
            minLength={8}
            autoComplete="new-password"
            className="input"
            placeholder="At least 8 characters"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>
        <button type="submit" disabled={loading} className="btn-primary w-full">
          {loading && <Spinner className="h-4 w-4" />}
          Create account
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-slate-500">
        Already have an account?{" "}
        <Link href="/login" className="font-medium text-accent-400 hover:text-accent-300">
          Sign in
        </Link>
      </p>
    </div>
  );
}

export default function RegisterPage() {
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
          <h2 className="text-2xl font-medium leading-snug text-slate-200">
            Ship content. Book meetings. Know your next move.
          </h2>
          <p className="mt-4 text-sm text-slate-500">
            Momentum combines an AI content pipeline, automated outbound, and a
            GTM strategy engine — so growth doesn&apos;t stall between
            product releases.
          </p>
        </div>
        <p className="text-xs text-slate-600">
          Free to start. Runs in mock mode with zero API keys required.
        </p>
      </div>

      <div className="flex w-full items-center justify-center px-6 lg:w-1/2">
        <Suspense fallback={<Spinner className="h-6 w-6 text-accent-500" />}>
          <RegisterForm />
        </Suspense>
      </div>
    </div>
  );
}
