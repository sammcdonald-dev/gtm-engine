import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "For Agencies — White-label GTM for every client — Momentum",
  description:
    "Run every client's content pipeline and outreach engine from one dashboard, with a white-labeled client portal for review and reporting.",
  openGraph: {
    title: "For Agencies — White-label GTM for every client — Momentum",
    description:
      "Run every client's content pipeline and outreach engine from one dashboard, with a white-labeled client portal for review and reporting.",
    type: "website",
  },
};

export default function ForAgenciesLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
