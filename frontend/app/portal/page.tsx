"use client";

// Bare /portal — redirect to the review queue if there's a session, else the
// magic-link landing page. Keeps the portal's entry point stable even though
// the actual pages live at /portal/review, /portal/auth, etc.

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { getPortalToken } from "@/lib/portal-api";

export default function PortalIndexPage() {
  const router = useRouter();

  useEffect(() => {
    router.replace(getPortalToken() ? "/portal/review" : "/portal/auth");
  }, [router]);

  return null;
}
