"use client";

// Magic-link landing (STAGE2_SPEC.md #2): GET /portal/auth?token=... exchanges
// the one-time invite token for a short-lived portal JWT. No session exists
// yet, so this page uses BrandingProvider in "public" mode (unauthed
// GET /public/branding) rather than PortalShell. On success we store the
// portal JWT under its own localStorage key (lib/portal-api.ts,
// `gtm_portal_token` — kept separate from the app's `gtm_token` so the two
// sessions never collide) and redirect into the review queue.

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { exchangePortalToken, setPortalToken } from "@/lib/portal-api";
import { ApiError } from "@/lib/api";
import { BrandingProvider, useResolvedBranding } from "@/lib/branding-context";
import Spinner from "@/components/Spinner";

export default function PortalAuthPage() {
  return (
    <BrandingProvider source={{ mode: "public" }}>
      <Suspense fallback={<AuthFallback />}>
        <PortalAuthInner />
      </Suspense>
    </BrandingProvider>
  );
}

function AuthFallback() {
  return (
    <div className="flex min-h-screen items-center justify-center">
      <Spinner className="h-6 w-6 text-brand" />
    </div>
  );
}

type Status = "exchanging" | "success" | "error" | "missing";

function PortalAuthInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { appName, logoUrl } = useResolvedBranding();
  const [status, setStatus] = useState<Status>("exchanging");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const token = searchParams.get("token");
    if (!token) {
      setStatus("missing");
      return;
    }
    exchangePortalToken(token)
      .then((res) => {
        setPortalToken(res.token);
        setStatus("success");
        router.replace("/portal/review");
      })
      .catch((err) => {
        setStatus("error");
        setError(err instanceof ApiError ? err.message : "This link is invalid or has expired.");
      });
  }, [router, searchParams]);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-6 text-center">
      <div className="mb-6 flex items-center gap-2">
        {logoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={logoUrl} alt={appName} className="h-9 w-9 rounded-lg object-contain" />
        ) : (
          <div
            className="flex h-9 w-9 items-center justify-center rounded-lg text-base font-bold text-white"
            style={{ backgroundColor: "var(--brand-accent)" }}
          >
            {appName[0]?.toUpperCase() ?? "P"}
          </div>
        )}
        <span className="text-lg font-semibold text-white">{appName}</span>
      </div>

      {status === "exchanging" && (
        <div className="flex flex-col items-center gap-3">
          <Spinner className="h-6 w-6 text-brand" />
          <p className="text-sm text-slate-400">Signing you in...</p>
        </div>
      )}

      {status === "missing" && (
        <div className="max-w-sm">
          <p className="text-sm text-slate-300">
            This portal link is missing its access token. Ask your agency contact
            to resend the invite.
          </p>
        </div>
      )}

      {status === "error" && (
        <div className="max-w-sm">
          <p className="text-sm text-red-400">{error}</p>
          <p className="mt-2 text-sm text-slate-500">
            Links expire after a while for security — ask your agency contact
            for a fresh one.
          </p>
        </div>
      )}
    </div>
  );
}
