import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Forgot password — Momentum",
  description: "Reset your Momentum password.",
  openGraph: {
    title: "Forgot password — Momentum",
    description: "Reset your Momentum password.",
    type: "website",
  },
};

export default function ForgotPasswordLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
