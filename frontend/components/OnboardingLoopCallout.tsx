"use client";

// One-time dismissible callout explaining the core review loop, shown on the
// content queue after onboarding (STAGE3_SPEC #4). Persisted via a
// localStorage flag so it only ever shows once per browser.

import { useEffect, useState } from "react";

const FLAG_KEY = "gtm_onboarding_seen";

export default function OnboardingLoopCallout() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!window.localStorage.getItem(FLAG_KEY)) {
      setVisible(true);
    }
  }, []);

  function dismiss() {
    if (typeof window !== "undefined") {
      window.localStorage.setItem(FLAG_KEY, "1");
    }
    setVisible(false);
  }

  if (!visible) return null;

  return (
    <div className="card relative mb-6 border-accent-500/30 bg-accent-500/5 p-5">
      <button
        onClick={dismiss}
        aria-label="Dismiss"
        className="absolute right-3 top-3 text-slate-400 hover:text-slate-200"
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="h-4 w-4">
          <path d="M18 6L6 18M6 6l12 12" />
        </svg>
      </button>
      <h3 className="mb-1.5 pr-6 text-sm font-semibold text-white">
        Generate &rarr; Review &rarr; Approve &rarr; Publish
      </h3>
      <p className="max-w-xl text-sm text-slate-400">
        This is the loop you&apos;ll repeat every week. New content lands here for
        your review — approve what&apos;s good, regenerate what isn&apos;t, and
        publish when you&apos;re ready.
      </p>
    </div>
  );
}
