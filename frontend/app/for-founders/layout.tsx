import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "For Founders — Run a portfolio of products — Momentum",
  description:
    "One shared audience graph across every product you run — cross-promote to your best leads and see what's working across your whole portfolio at a glance.",
  openGraph: {
    title: "For Founders — Run a portfolio of products — Momentum",
    description:
      "One shared audience graph across every product you run — cross-promote to your best leads and see what's working across your whole portfolio at a glance.",
    type: "website",
  },
};

export default function ForFoundersLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
