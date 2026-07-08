"use client";

// Published list (STAGE2_SPEC.md #2): read-only calendar/list of content
// that already shipped, so clients can see what went out without digging
// through the agency app. GET /portal/content?status=published.

import { useCallback, useEffect, useState } from "react";
import { listPortalContent } from "@/lib/portal-api";
import { ApiError } from "@/lib/api";
import type { ContentItem } from "@/lib/types";
import PortalShell from "@/components/portal/PortalShell";
import ErrorBanner from "@/components/ErrorBanner";
import Spinner from "@/components/Spinner";

export default function PortalPublishedPage() {
  return (
    <PortalShell>
      <PublishedList />
    </PortalShell>
  );
}

function PublishedList() {
  const [items, setItems] = useState<ContentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const data = await listPortalContent("published");
      setItems(
        [...data].sort((a, b) => {
          const ta = a.published_at ? new Date(a.published_at).getTime() : 0;
          const tb = b.published_at ? new Date(b.published_at).getTime() : 0;
          return tb - ta;
        })
      );
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to load published content");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-xl font-semibold text-white">Published</h1>
        <p className="mt-1 text-sm text-slate-400">Everything that&apos;s already live.</p>
      </div>

      <ErrorBanner message={error} />

      {loading ? (
        <div className="flex justify-center py-16">
          <Spinner className="h-6 w-6 text-brand" />
        </div>
      ) : items.length === 0 ? (
        <div className="card flex flex-col items-center gap-2 p-12 text-center">
          <p className="text-slate-300">Nothing published yet.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((item) => (
            <div key={item.id} className="card flex items-center justify-between gap-4 p-4">
              <div className="min-w-0">
                <p className="truncate font-medium text-slate-100">{item.title}</p>
                <p className="mt-1 text-xs text-slate-500">
                  {item.kind.replace("_", " ")} &middot; {item.platform}
                  {item.published_at ? ` · ${new Date(item.published_at).toLocaleDateString()}` : ""}
                </p>
              </div>
              {item.platform_url && (
                <a
                  href={item.platform_url}
                  target="_blank"
                  rel="noreferrer"
                  className="shrink-0 text-sm text-brand hover:underline"
                >
                  View
                </a>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
