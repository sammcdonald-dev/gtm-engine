"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import Sidebar from "@/components/Sidebar";
import Spinner from "@/components/Spinner";
import UnverifiedBanner from "@/components/UnverifiedBanner";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && !user) {
      router.replace("/login");
    }
  }, [loading, user, router]);

  if (loading || !user) {
    return (
      <div className="flex h-screen w-full items-center justify-center bg-base-950">
        <Spinner className="h-6 w-6 text-accent-500" />
      </div>
    );
  }

  return (
    <div className="flex h-screen w-full overflow-hidden bg-base-950 bg-grid-fade">
      <Sidebar />
      <main className="flex-1 overflow-y-auto">
        <UnverifiedBanner />
        <div className="mx-auto max-w-6xl px-8 py-10">{children}</div>
      </main>
    </div>
  );
}
