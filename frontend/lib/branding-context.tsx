"use client";

// White-label theming (STAGE2_SPEC.md "Branding engine"). One provider, two
// modes:
//  - "app": authed agency app — pulls branding off the Organization the user
//    is already loaded into via WorkspaceProvider (org.branding, merged with
//    the active workspace's branding client-side; the backend performs the
//    canonical merge, but workspace.branding still wins for anything it sets
//    so the UI reacts instantly to a workspace switch without waiting on a
//    round trip).
//  - "portal": unauthed/portal-authed client surface — fetches the public,
//    unauthed GET /public/branding?subdomain= (or, once portal-authed, reuses
//    GET /portal/me's `branding` field, which is already the merged result).
//
// In both modes the provider's only job is: resolve a Branding object, then
// set CSS custom properties on <html> so every themed component (buttons,
// links, the portal shell) just reads `var(--brand-accent)` etc. — no prop
// drilling, no per-tenant builds.

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  ReactNode,
} from "react";
import { API_BASE_URL } from "./api";
import type { Branding } from "./types";

export const DEFAULT_BRANDING: Required<Pick<Branding, "app_name" | "accent_color">> &
  Branding = {
  app_name: "Momentum",
  accent_color: "#5b6cf9",
  logo_url: undefined,
  from_name: undefined,
  from_email: undefined,
};

interface BrandingContextValue {
  branding: Branding;
  loading: boolean;
  /** Push a freshly-fetched/merged branding object in directly (e.g. portal /portal/me response). */
  setBranding: (next: Branding) => void;
}

const BrandingContext = createContext<BrandingContextValue | undefined>(undefined);

function applyCssVariables(branding: Branding) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  const accent = branding.accent_color || DEFAULT_BRANDING.accent_color;
  root.style.setProperty("--brand-accent", accent);
  root.style.setProperty("--brand-accent-rgb", hexToRgb(accent));
  root.style.setProperty("--brand-app-name", `"${(branding.app_name || DEFAULT_BRANDING.app_name).replace(/"/g, '\\"')}"`);
  if (branding.logo_url) {
    root.style.setProperty("--brand-logo-url", `url("${branding.logo_url}")`);
  } else {
    root.style.removeProperty("--brand-logo-url");
  }
}

function hexToRgb(hex: string): string {
  const clean = hex.replace("#", "");
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((c) => c + c)
          .join("")
      : clean;
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return "91,108,249";
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `${r},${g},${b}`;
}

async function fetchPublicBranding(subdomain?: string): Promise<Branding> {
  const qs = subdomain ? `?subdomain=${encodeURIComponent(subdomain)}` : "";
  const res = await fetch(`${API_BASE_URL}/public/branding${qs}`);
  if (!res.ok) return {};
  return (await res.json()) as Branding;
}

/**
 * `source` controls how branding is resolved:
 *  - `{ mode: "static", branding }` — caller already has the merged branding
 *    (portal: from /portal/me; app: pass org+workspace merged branding).
 *  - `{ mode: "public", subdomain? }` — fetch the unauthed endpoint directly
 *    (portal landing/auth pages before a token exists).
 *  - `{ mode: "none" }` — platform defaults only (marketing pages, login).
 */
type BrandingSource =
  | { mode: "static"; branding: Branding }
  | { mode: "public"; subdomain?: string }
  | { mode: "none" };

export function BrandingProvider({
  source = { mode: "none" },
  children,
}: {
  source?: BrandingSource;
  children: ReactNode;
}) {
  const [branding, setBrandingState] = useState<Branding>(
    source.mode === "static" ? source.branding : {}
  );
  const [loading, setLoading] = useState(source.mode === "public");

  useEffect(() => {
    if (source.mode !== "public") return;
    let cancelled = false;
    setLoading(true);
    fetchPublicBranding(source.subdomain)
      .then((b) => {
        if (!cancelled) setBrandingState(b);
      })
      .catch(() => {
        if (!cancelled) setBrandingState({});
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [source.mode, source.mode === "public" ? source.subdomain : undefined]);

  useEffect(() => {
    if (source.mode === "static") setBrandingState(source.branding);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [source.mode === "static" ? JSON.stringify(source.branding) : undefined]);

  useEffect(() => {
    applyCssVariables(branding);
  }, [branding]);

  const value = useMemo<BrandingContextValue>(
    () => ({ branding, loading, setBranding: setBrandingState }),
    [branding, loading]
  );

  return <BrandingContext.Provider value={value}>{children}</BrandingContext.Provider>;
}

export function useBranding(): BrandingContextValue {
  const ctx = useContext(BrandingContext);
  if (!ctx) throw new Error("useBranding must be used within BrandingProvider");
  return ctx;
}

/** Convenience accessor for display purposes — always falls back to platform defaults. */
export function useResolvedBranding(): { appName: string; logoUrl: string | null; accentColor: string } {
  const { branding } = useBranding();
  return {
    appName: branding.app_name || DEFAULT_BRANDING.app_name,
    logoUrl: branding.logo_url || null,
    accentColor: branding.accent_color || DEFAULT_BRANDING.accent_color,
  };
}
