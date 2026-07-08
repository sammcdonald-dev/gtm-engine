"use client";

// Review queue (STAGE2_SPEC.md #2): GET /portal/content?status=ready_for_review
// rendered as a mobile-first stack of PortalContentCard. Approving/rejecting
// removes the item from the local list optimistically once the API confirms.

import { useCallback, useEffect, useState } from "react";
import { listPortalContent } from "@/lib/portal-api";
import { ApiError } from "@/lib/api";
import type { ContentItem } from "@/lib/types";
import PortalShell from "@/components/portal/PortalShell";
import PortalContentCard from "@/components/portal/PortalContentCard";
import ErrorBanner from "@/components/ErrorBanner";
import Spinner from "@/components/Spinner";

export default function PortalReviewPage() {
  return (
    <PortalShell>
      <ReviewQueue />
    </PortalShell>
  );
}

function ReviewQueue() {
  const [items, setItems] = useState<ContentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const data = await listPortalContent("ready_for_review");
      setItems(data);
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to load review queue");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  function handleUpdated(updated: ContentItem) {
    setItems((prev) => prev.filter((i) => i.id !== updated.id));
  }

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-xl font-semibold text-white">Review queue</h1>
        <p className="mt-1 text-sm text-slate-400">
          Approve or send back content before it goes out.
        </p>
      </div>

      <ErrorBanner message={error} />

      {loading ? (
        <div className="flex justify-center py-16">
          <Spinner className="h-6 w-6 text-brand" />
        </div>
      ) : items.length === 0 ? (
        <div className="card flex flex-col items-center gap-2 p-12 text-center">
          <p className="text-slate-300">Nothing waiting on you.</p>
          <p className="max-w-xs text-sm text-slate-500">
            New content will show up here as soon as it&apos;s ready for review.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {items.map((item) => (
            <PortalContentCard key={item.id} item={item} onUpdated={handleUpdated} />
          ))}
        </div>
      )}
    </div>
  );
}
