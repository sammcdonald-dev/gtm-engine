import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Create your account — Momentum",
  description: "Set up your GTM engine in under two minutes — free to start.",
  openGraph: {
    title: "Create your account — Momentum",
    description: "Set up your GTM engine in under two minutes — free to start.",
    type: "website",
  },
};

export default function RegisterLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
