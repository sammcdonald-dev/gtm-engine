import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Free 90-Day GTM Audit — Momentum",
  description:
    "Get a free, tailored 90-day go-to-market plan — positioning, channel sequence, and a week-by-week action plan built from proven playbooks.",
  openGraph: {
    title: "Free 90-Day GTM Audit — Momentum",
    description:
      "Get a free, tailored 90-day go-to-market plan — positioning, channel sequence, and a week-by-week action plan built from proven playbooks.",
    type: "website",
  },
};

export default function AuditLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
