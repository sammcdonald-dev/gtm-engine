"use client";

// Shared shell for authed portal pages (review queue, published list,
// report). Handles: (1) redirecting to /portal/auth if there's no portal
// token, (2) loading GET /portal/me once and handing its merged `branding`
// to BrandingProvider (richer than the public endpoint since it reflects
// this specific client/workspace), (3) the mobile-first bottom-nav chrome
// used across portal pages. Magic-link landing (/portal/auth) does NOT use
// this shell — it has no session yet.

import { ReactNode, useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import Link from "next/link";
import { getPortalMe, getPortalToken, clearPortalToken } from "@/lib/portal-api";
import { ApiError } from "@/lib/api";
import { BrandingProvider, useResolvedBranding } from "@/lib/branding-context";
import type { PortalMeResponse } from "@/lib/types";
import Spinner from "@/components/Spinner";

export default function PortalShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [me, setMe] = useState<PortalMeResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!getPortalToken()) {
      router.replace("/portal/auth");
      return;
    }
    getPortalMe()
      .then(setMe)
      .catch((err) => {
        if (err instanceof ApiError && err.status === 401) {
          clearPortalToken();
          router.replace("/portal/auth");
          return;
        }
        setError(err instanceof ApiError ? err.message : "Failed to load portal");
      })
      .finally(() => setLoading(false));
  }, [router]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Spinner className="h-6 w-6 text-accent-500" />
      </div>
    );
  }

  if (error || !me) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 px-6 text-center">
        <p className="text-sm text-red-400">{error ?? "Session expired."}</p>
        <button className="btn-secondary" onClick={() => router.replace("/portal/auth")}>
          Back to sign-in
        </button>
      </div>
    );
  }

  return (
    <BrandingProvider source={{ mode: "static", branding: me.branding }}>
      <PortalChrome me={me}>{children}</PortalChrome>
    </BrandingProvider>
  );
}

function PortalChrome({ me, children }: { me: PortalMeResponse; children: ReactNode }) {
  const { appName, logoUrl } = useResolvedBranding();
  const router = useRouter();
  const pathname = usePathname();

  const NAV = [
    { href: "/portal/review", label: "Review", icon: ReviewIcon },
    { href: "/portal/published", label: "Published", icon: PublishedIcon },
    { href: "/portal/report", label: "Report", icon: ReportIcon },
  ];

  return (
    <div className="flex min-h-screen flex-col pb-16 sm:pb-0">
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-base-700 bg-base-900/90 px-4 py-3 backdrop-blur-sm sm:px-6">
        <div className="flex items-center gap-2">
          {logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={logoUrl} alt={appName} className="h-7 w-7 rounded-md object-contain" />
          ) : (
            <div
              className="flex h-7 w-7 items-center justify-center rounded-md text-sm font-bold text-white"
              style={{ backgroundColor: "var(--brand-accent)" }}
            >
              {appName[0]?.toUpperCase() ?? "P"}
            </div>
          )}
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-white">{appName}</p>
            <p className="truncate text-xs text-slate-500">{me.workspace.name}</p>
          </div>
        </div>
        <button
          onClick={() => {
            clearPortalToken();
            router.replace("/portal/auth");
          }}
          className="text-xs text-slate-500 hover:text-slate-300"
        >
          Sign out
        </button>
      </header>

      {/* Desktop nav */}
      <nav className="hidden gap-1 border-b border-base-700 px-6 py-2 sm:flex">
        {NAV.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors hover:bg-base-800 hover:text-slate-200 ${
              pathname?.startsWith(item.href) ? "text-brand" : "text-slate-400"
            }`}
          >
            {item.label}
          </Link>
        ))}
      </nav>

      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-6 sm:px-6">{children}</main>

      {/* Mobile bottom nav */}
      <nav className="fixed inset-x-0 bottom-0 z-30 flex border-t border-base-700 bg-base-900/95 backdrop-blur-sm sm:hidden">
        {NAV.map((item) => {
          const Icon = item.icon;
          const active = pathname?.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-1 flex-col items-center gap-1 py-2.5 ${active ? "text-brand" : "text-slate-400"}`}
            >
              <Icon className="h-5 w-5" />
              <span className="text-[11px] font-medium">{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}

function ReviewIcon(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} {...props}>
      <rect x="3" y="4" width="18" height="14" rx="2" />
      <path d="M10 9.5l5 2.5-5 2.5v-5z" fill="currentColor" stroke="none" />
    </svg>
  );
}
function PublishedIcon(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} {...props}>
      <path d="M20 6L9 17l-5-5" />
    </svg>
  );
}
function ReportIcon(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} {...props}>
      <path d="M3 3v18h18" />
      <path d="M7 15l4-4 3 3 5-6" />
    </svg>
  );
}
