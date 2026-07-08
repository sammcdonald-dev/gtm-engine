"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { forgotPassword, ApiError } from "@/lib/api";
import ErrorBanner from "@/components/ErrorBanner";
import Spinner from "@/components/Spinner";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      // Backend always returns 200 {sent: true} regardless of whether the
      // email exists (non-leaking) — show the same generic success state
      // unconditionally rather than branching on the response.
      await forgotPassword(email);
      setSent(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Something went wrong. Try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-base-950 bg-grid-fade px-6">
      <div className="w-full max-w-sm">
        <Link href="/" className="mb-8 flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent-500 text-white font-bold">
            M
          </div>
          <span className="text-lg font-semibold text-white">Momentum</span>
        </Link>

        {sent ? (
          <div className="card p-6">
            <h1 className="mb-2 text-xl font-semibold text-white">Check your inbox</h1>
            <p className="text-sm text-slate-400">
              If that email exists, we&apos;ve sent a reset link. Follow it to set a new
              password — the link expires in an hour.
            </p>
            <Link href="/login" className="mt-6 inline-block text-sm font-medium text-accent-400 hover:text-accent-300">
              Back to sign in
            </Link>
          </div>
        ) : (
          <>
            <h1 className="mb-1 text-2xl font-semibold text-white">Forgot your password?</h1>
            <p className="mb-8 text-sm text-slate-400">
              Enter your email and we&apos;ll send you a reset link.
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
              <button type="submit" disabled={loading} className="btn-primary w-full">
                {loading && <Spinner className="h-4 w-4" />}
                Send reset link
              </button>
            </form>

            <p className="mt-6 text-center text-sm text-slate-500">
              Remembered it?{" "}
              <Link href="/login" className="font-medium text-accent-400 hover:text-accent-300">
                Sign in
              </Link>
            </p>
          </>
        )}
      </div>
    </div>
  );
}
