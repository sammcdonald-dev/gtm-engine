import type { Metadata } from "next";
import "./globals.css";
import { AuthProvider } from "@/lib/auth-context";
import { WorkspaceProvider } from "@/lib/workspace-context";
import AppBrandingProvider from "@/components/AppBrandingProvider";

export const metadata: Metadata = {
  title: "Momentum — GTM Engine for SaaS",
  description:
    "Momentum runs your content pipeline and outreach engine so your SaaS ships GTM motion every single day, not just when someone remembers to.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        <WorkspaceProvider>
          <AuthProvider>
            <AppBrandingProvider>{children}</AppBrandingProvider>
          </AuthProvider>
        </WorkspaceProvider>
      </body>
    </html>
  );
}
