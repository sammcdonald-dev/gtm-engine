"use client";

// One review-queue card: video/image preview + approve/reject with an
// optional comment. Approve/reject calls POST /portal/content/{id}/approve|
// reject — the backend reuses the existing content service functions and
// just adds an author trail (ContentComment, author_kind="client"), so this
// component doesn't need to know anything about content state machines.

import { useState } from "react";
import { approvePortalContent, rejectPortalContent } from "@/lib/portal-api";
import { getPortalToken } from "@/lib/portal-api";
import { ApiError, assetUrl } from "@/lib/api";
import type { ContentItem } from "@/lib/types";
import Spinner from "@/components/Spinner";
import ErrorBanner from "@/components/ErrorBanner";

export default function PortalContentCard({
  item,
  onUpdated,
}: {
  item: ContentItem;
  onUpdated: (item: ContentItem) => void;
}) {
  const [comment, setComment] = useState("");
  const [showComment, setShowComment] = useState<"approve" | "reject" | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // /assets/{id}/file is rendered directly as an <img>/<video> src, which
  // can't carry an Authorization header — pass the portal token explicitly
  // (assetUrl defaults to the app token, which doesn't exist in this
  // context) so the backend's app-or-portal media dependency accepts it.
  const previewUrl =
    item.asset_url || (item.asset_id ? assetUrl(`/assets/${item.asset_id}/file`, getPortalToken()) : null);
  const isVideo = item.kind === "short_video" || item.kind === "clip";

  async function submit(action: "approve" | "reject") {
    setBusy(true);
    setError(null);
    try {
      const updated =
        action === "approve"
          ? await approvePortalContent(item.id, comment || undefined)
          : await rejectPortalContent(item.id, comment || undefined);
      onUpdated(updated);
      setComment("");
      setShowComment(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : `Failed to ${action}`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card overflow-hidden">
      {previewUrl ? (
        isVideo ? (
          <video controls className="aspect-video w-full bg-black" src={previewUrl} />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={previewUrl} alt={item.title} className="aspect-video w-full object-cover" />
        )
      ) : (
        <div className="flex aspect-video items-center justify-center bg-base-850 text-sm text-slate-500">
          No preview available
        </div>
      )}

      <div className="p-4">
        <h3 className="font-medium text-slate-100">{item.title}</h3>
        <p className="mt-1 text-xs text-slate-500">
          {item.kind.replace("_", " ")} &middot; {item.platform}
        </p>
        {item.script && (
          <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-slate-400">
            {item.script}
          </p>
        )}

        <ErrorBanner message={error} />

        {showComment && (
          <textarea
            className="input mt-3 resize-none"
            rows={3}
            placeholder={showComment === "approve" ? "Optional note for the agency..." : "What needs to change?"}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            autoFocus
          />
        )}

        <div className="mt-3 flex gap-2">
          {showComment ? (
            <>
              <button className="btn-secondary flex-1" disabled={busy} onClick={() => setShowComment(null)}>
                Cancel
              </button>
              <button
                className={showComment === "approve" ? "btn-brand flex-1" : "btn-danger flex-1"}
                disabled={busy}
                onClick={() => submit(showComment)}
              >
                {busy && <Spinner className="h-4 w-4" />}
                Confirm {showComment === "approve" ? "approval" : "rejection"}
              </button>
            </>
          ) : (
            <>
              <button
                className="btn-danger flex-1"
                disabled={busy}
                onClick={() => setShowComment("reject")}
              >
                Reject
              </button>
              <button
                className="btn-brand flex-1"
                disabled={busy}
                onClick={() => setShowComment("approve")}
              >
                Approve
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
