// Portal route group (STAGE2_SPEC.md #2): a separate shell from the authed
// app's (app)/layout.tsx — no Sidebar, mobile-first, and branded via
// BrandingProvider in "public" mode (unauthed GET /public/branding) as a
// baseline. Once a page has a portal session it can hand BrandingProvider
// the richer, already-merged `branding` field from GET /portal/me instead
// (see PortalShell) — either way, every themed element below just reads the
// CSS variables BrandingProvider sets, no prop drilling.

import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Client Portal",
  description: "Review and approve content from your agency.",
};

export default function PortalLayout({ children }: { children: React.ReactNode }) {
  return <div className="min-h-screen bg-base-950 bg-grid-fade">{children}</div>;
}
