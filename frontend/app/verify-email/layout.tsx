import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Verify your email — Momentum",
  description: "Confirm your email address to unlock outreach sending on Momentum.",
  openGraph: {
    title: "Verify your email — Momentum",
    description: "Confirm your email address to unlock outreach sending on Momentum.",
    type: "website",
  },
};

export default function VerifyEmailLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
