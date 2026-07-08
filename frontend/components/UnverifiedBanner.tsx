"use client";

// Persistent (non-dismissible) banner shown across the authed app shell while
// the signed-in user's email is unverified — outreach sends are blocked
// server-side until verified (STAGE3_SPEC #5). No "resend" button: the
// backend has no resend-verify-email endpoint (see STAGE3 backend gaps).

import { useAuth } from "@/lib/auth-context";

export default function UnverifiedBanner() {
  const { user } = useAuth();
  if (!user || user.verified_at) return null;

  return (
    <div className="border-b border-signal-amber/30 bg-signal-amber/10 px-6 py-2.5 text-center text-sm text-signal-amber">
      Your email isn&apos;t verified yet — outreach sending is disabled until you verify.
      Check your inbox for the link from when you signed up.
    </div>
  );
}
