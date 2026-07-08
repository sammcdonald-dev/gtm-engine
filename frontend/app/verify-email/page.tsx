"use client";

// Public page reached via the signed verify-email link
// ({FRONTEND_URL}/verify-email?token=...). No auth required to view — the
// token itself is the credential. GET /auth/verify-email returns the full
// UserOut (200) with verified_at populated, or 400 if invalid/expired.

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { verifyEmail, ApiError } from "@/lib/api";
import Spinner from "@/components/Spinner";

type State = "loading" | "success" | "error" | "missing";

function VerifyEmailContent() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token");
  const [state, setState] = useState<State>("loading");
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!token) {
      setState("missing");
      return;
    }
    verifyEmail(token)
      .then(() => setState("success"))
      .catch((err) => {
        setMessage(err instanceof ApiError ? err.message : "Verification failed.");
        setState("error");
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  return (
    <div className="w-full max-w-md text-center">
      {state === "loading" && (
        <div className="flex flex-col items-center gap-4">
          <Spinner className="h-8 w-8 text-accent-500" />
          <p className="text-slate-400">Verifying your email...</p>
        </div>
      )}

      {state === "missing" && (
        <div className="card p-8">
          <h1 className="mb-2 text-xl font-semibold text-white">Missing verification link</h1>
          <p className="text-sm text-slate-400">
            This page needs a verification token — use the link from your signup email.
          </p>
        </div>
      )}

      {state === "success" && (
        <div className="card p-8">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-signal-green/15 text-signal-green">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} className="h-6 w-6">
              <path d="M5 13l4 4L19 7" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
          <h1 className="mb-2 text-xl font-semibold text-white">Email verified</h1>
          <p className="mb-6 text-sm text-slate-400">
            You can now send outreach campaigns.
          </p>
          <Link href="/dashboard" className="btn-primary">
            Go to dashboard
          </Link>
        </div>
      )}

      {state === "error" && (
        <div className="card p-8">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-signal-red/15 text-signal-red">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} className="h-6 w-6">
              <path d="M6 18L18 6M6 6l12 12" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
          <h1 className="mb-2 text-xl font-semibold text-white">Verification failed</h1>
          <p className="mb-6 text-sm text-slate-400">
            {message ?? "This link is invalid or has expired."}
          </p>
          <Link href="/login" className="btn-secondary">
            Back to sign in
          </Link>
        </div>
      )}
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-base-950 bg-grid-fade px-6">
      <Suspense fallback={<Spinner className="h-8 w-8 text-accent-500" />}>
        <VerifyEmailContent />
      </Suspense>
    </div>
  );
}
