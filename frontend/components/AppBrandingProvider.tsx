"use client";

// Wires the authed app into BrandingProvider (lib/branding-context.tsx).
// Workspace.branding overrides Organization.branding, mirroring the backend
// merge in app/services/branding_service.py (STAGE2_SPEC.md #1) — the
// backend is the source of truth for anywhere branding is *sent* (emails,
// portal), this client-side merge just makes the authed app UI react
// instantly when the user switches workspaces, without waiting on a
// round-trip.

import { ReactNode, useMemo } from "react";
import { useWorkspace } from "@/lib/workspace-context";
import { BrandingProvider } from "@/lib/branding-context";
import type { Branding } from "@/lib/types";

export default function AppBrandingProvider({ children }: { children: ReactNode }) {
  const { org, activeWorkspace } = useWorkspace();

  const merged = useMemo<Branding>(() => {
    const orgBranding = org?.branding ?? {};
    const wsBranding = activeWorkspace?.branding ?? {};
    return { ...orgBranding, ...wsBranding };
  }, [org, activeWorkspace]);

  return <BrandingProvider source={{ mode: "static", branding: merged }}>{children}</BrandingProvider>;
}
