import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Reset password — Momentum",
  description: "Choose a new password for your Momentum account.",
  openGraph: {
    title: "Reset password — Momentum",
    description: "Choose a new password for your Momentum account.",
    type: "website",
  },
};

export default function ResetPasswordLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
