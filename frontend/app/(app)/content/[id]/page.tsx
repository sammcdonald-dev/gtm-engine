"use client";

import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  approveContent,
  assetUrl,
  getContent,
  markPublished,
  regenerateContent,
  rejectContent,
  ApiError,
} from "@/lib/api";
import type { ContentItem } from "@/lib/types";
import ErrorBanner from "@/components/ErrorBanner";
import Spinner from "@/components/Spinner";
import { ContentStatusBadge } from "@/components/StatusBadge";
import CommentsThread from "@/components/CommentsThread";
import PublishKitPanel from "@/components/PublishKitPanel";

const ACTIVE_POLL_STATUSES = ["generating", "publishing"];

export default function ContentDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const [item, setItem] = useState<ContentItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [regenPrompt, setRegenPrompt] = useState("");
  const [showRegenBox, setShowRegenBox] = useState(false);
  const [scheduledAt, setScheduledAt] = useState("");
  const [platformUrl, setPlatformUrl] = useState("");
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const load = useCallback(async () => {
    try {
      const data = await getContent(params.id);
      setItem(data);
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to load content");
    } finally {
      setLoading(false);
    }
  }, [params.id]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    const active = item && ACTIVE_POLL_STATUSES.includes(item.status);
    if (active && !pollRef.current) {
      pollRef.current = setInterval(load, 3000);
    }
    if (!active && pollRef.current) {
      clearInterval(pollRef.current);
      pollRef.current = null;
    }
    return () => {
      if (pollRef.current) {
        clearInterval(pollRef.current);
        pollRef.current = null;
      }
    };
  }, [item, load]);

  async function handleApprove() {
    setBusy(true);
    try {
      await approveContent(params.id, scheduledAt || undefined);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to approve");
    } finally {
      setBusy(false);
    }
  }

  async function handleReject() {
    setBusy(true);
    try {
      await rejectContent(params.id);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to reject");
    } finally {
      setBusy(false);
    }
  }

  async function handleRegenerate(e?: FormEvent) {
    e?.preventDefault();
    setBusy(true);
    try {
      await regenerateContent(params.id, regenPrompt || undefined);
      setShowRegenBox(false);
      setRegenPrompt("");
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to regenerate");
    } finally {
      setBusy(false);
    }
  }

  async function handleMarkPublished(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await markPublished(params.id, platformUrl);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to mark as published");
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return (
      <div className="flex justify-center py-20">
        <Spinner className="h-6 w-6 text-accent-500" />
      </div>
    );
  }

  if (!item) {
    return (
      <div>
        <ErrorBanner message={error ?? "Content not found."} />
        <button className="btn-secondary" onClick={() => router.push("/content")}>
          Back to queue
        </button>
      </div>
    );
  }

  const previewUrl = item.asset_url || (item.asset_id ? assetUrl(`/assets/${item.asset_id}/file`) : null);
  const isVideo = item.kind === "short_video" || item.kind === "clip";

  return (
    <div>
      <Link href="/content" className="mb-6 inline-flex items-center gap-1 text-sm text-slate-400 hover:text-slate-200">
        &larr; Back to queue
      </Link>

      <ErrorBanner message={error} />

      <div className="mb-6 flex items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-semibold text-white">{item.title}</h1>
            <ContentStatusBadge status={item.status} />
          </div>
          <p className="mt-1 text-sm text-slate-500">
            {item.kind.replace("_", " ")} &middot; {item.platform} &middot; created{" "}
            {new Date(item.created_at).toLocaleString()}
          </p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <div className="card p-6">
            <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">
              Preview
            </h2>
            {item.status === "generating" ? (
              <div className="flex aspect-video flex-col items-center justify-center gap-3 rounded-lg bg-base-850 text-slate-500">
                <Spinner className="h-6 w-6 text-accent-500" />
                <p className="text-sm">Generating content...</p>
              </div>
            ) : previewUrl ? (
              isVideo ? (
                <video
                  controls
                  className="w-full rounded-lg bg-black"
                  src={previewUrl}
                  poster=""
                />
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={previewUrl} alt={item.title} className="w-full rounded-lg" />
              )
            ) : (
              <div className="flex aspect-video items-center justify-center rounded-lg bg-base-850 text-sm text-slate-500">
                No preview available yet.
              </div>
            )}
          </div>

          <div className="card p-6">
            <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">
              Prompt
            </h2>
            <p className="whitespace-pre-wrap text-sm text-slate-300">{item.prompt}</p>
          </div>

          {item.script && (
            <div className="card p-6">
              <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">
                Script
              </h2>
              <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-300">
                {item.script}
              </p>
            </div>
          )}

          {item.error && (
            <div className="card border-red-500/30 p-6">
              <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-red-400">
                Error
              </h2>
              <p className="text-sm text-red-400">{item.error}</p>
            </div>
          )}

          {item.status === "approved" && item.needs_publish_kit && (
            <PublishKitPanel contentId={item.id} />
          )}

          <CommentsThread contentId={item.id} />
        </div>

        <div className="space-y-6">
          <div className="card p-6">
            <h2 className="mb-4 text-sm font-semibold uppercase tracking-wide text-slate-500">
              Actions
            </h2>

            {item.status === "ready_for_review" && (
              <div className="space-y-3">
                <div>
                  <label className="label" htmlFor="scheduled_at">
                    Schedule for (optional)
                  </label>
                  <input
                    id="scheduled_at"
                    type="datetime-local"
                    className="input"
                    value={scheduledAt}
                    onChange={(e) => setScheduledAt(e.target.value)}
                  />
                  <p className="mt-1 text-xs text-slate-500">
                    Leave blank to auto-schedule per your posting cadence.
                  </p>
                </div>
                <button className="btn-primary w-full" disabled={busy} onClick={handleApprove}>
                  {busy && <Spinner className="h-4 w-4" />}
                  Approve
                </button>
                <button
                  className="btn-secondary w-full"
                  disabled={busy}
                  onClick={() => setShowRegenBox((v) => !v)}
                >
                  Regenerate
                </button>
                {showRegenBox && (
                  <form onSubmit={handleRegenerate} className="space-y-2 rounded-lg border border-base-700 p-3">
                    <textarea
                      className="input resize-none"
                      rows={3}
                      placeholder="Optional: refine the prompt before regenerating"
                      value={regenPrompt}
                      onChange={(e) => setRegenPrompt(e.target.value)}
                    />
                    <button type="submit" className="btn-primary w-full" disabled={busy}>
                      {busy && <Spinner className="h-4 w-4" />}
                      Regenerate now
                    </button>
                  </form>
                )}
                <button className="btn-danger w-full" disabled={busy} onClick={handleReject}>
                  Reject
                </button>
              </div>
            )}

            {(item.status === "approved" || item.status === "scheduled") && (
              <form onSubmit={handleMarkPublished} className="space-y-3">
                <p className="text-sm text-slate-400">
                  Using the manual publisher? Paste the live URL once it&apos;s posted.
                </p>
                <input
                  className="input"
                  placeholder="https://..."
                  required
                  value={platformUrl}
                  onChange={(e) => setPlatformUrl(e.target.value)}
                />
                <button type="submit" className="btn-primary w-full" disabled={busy}>
                  {busy && <Spinner className="h-4 w-4" />}
                  Mark as published
                </button>
              </form>
            )}

            {item.status === "published" && item.platform_url && (
              <div>
                <p className="mb-2 text-sm text-slate-400">Published at</p>
                <a
                  href={item.platform_url}
                  target="_blank"
                  rel="noreferrer"
                  className="break-all text-sm text-accent-400 hover:text-accent-300"
                >
                  {item.platform_url}
                </a>
              </div>
            )}

            {(item.status === "draft" ||
              item.status === "failed" ||
              item.status === "rejected") && (
              <button className="btn-secondary w-full" disabled={busy} onClick={() => handleRegenerate()}>
                {busy && <Spinner className="h-4 w-4" />}
                Regenerate
              </button>
            )}

            {item.status === "generating" && (
              <p className="flex items-center gap-2 text-sm text-slate-500">
                <Spinner className="h-4 w-4" /> Waiting for generation to finish...
              </p>
            )}
          </div>

          <div className="card p-6">
            <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">
              Details
            </h2>
            <dl className="space-y-2 text-sm">
              <div className="flex justify-between">
                <dt className="text-slate-500">Scheduled</dt>
                <dd className="text-slate-300">
                  {item.scheduled_at ? new Date(item.scheduled_at).toLocaleString() : "—"}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Published</dt>
                <dd className="text-slate-300">
                  {item.published_at ? new Date(item.published_at).toLocaleString() : "—"}
                </dd>
              </div>
            </dl>
          </div>
        </div>
      </div>
    </div>
  );
}
