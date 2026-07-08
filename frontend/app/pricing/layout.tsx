import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Pricing — Momentum",
  description:
    "Simple plans for every stage — from solo founders trying Momentum for free to agencies running a full client portfolio.",
  openGraph: {
    title: "Pricing — Momentum",
    description:
      "Simple plans for every stage — from solo founders trying Momentum for free to agencies running a full client portfolio.",
    type: "website",
  },
};

export default function PricingLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
