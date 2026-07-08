import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Privacy Policy — Momentum",
  description: "Privacy Policy for Momentum.",
  openGraph: {
    title: "Privacy Policy — Momentum",
    description: "Privacy Policy for Momentum.",
    type: "website",
  },
};

export default function PrivacyLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
