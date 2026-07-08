import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Sign in — Momentum",
  description: "Sign in to your Momentum account.",
  openGraph: {
    title: "Sign in — Momentum",
    description: "Sign in to your Momentum account.",
    type: "website",
  },
};

export default function LoginLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
