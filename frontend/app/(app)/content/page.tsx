"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  approveContent,
  listContent,
  regenerateContent,
  rejectContent,
  ApiError,
} from "@/lib/api";
import type { ContentItem, ContentStatus } from "@/lib/types";
import ErrorBanner from "@/components/ErrorBanner";
import Spinner from "@/components/Spinner";
import { ContentStatusBadge } from "@/components/StatusBadge";
import CreateContentModal from "@/components/CreateContentModal";
import OnboardingLoopCallout from "@/components/OnboardingLoopCallout";

const GROUPS: { status: ContentStatus; label: string }[] = [
  { status: "ready_for_review", label: "Ready for review" },
  { status: "generating", label: "Generating" },
  { status: "approved", label: "Approved" },
  { status: "scheduled", label: "Scheduled" },
  { status: "publishing", label: "Publishing" },
  { status: "published", label: "Published" },
  { status: "draft", label: "Draft" },
  { status: "failed", label: "Failed" },
  { status: "rejected", label: "Rejected" },
];

const ACTIVE_POLL_STATUSES: ContentStatus[] = ["generating", "publishing"];

export default function ContentQueuePage() {
  const [items, setItems] = useState<ContentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const load = useCallback(async () => {
    try {
      const data = await listContent();
      setItems(data);
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to load content");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    const hasActive = items.some((i) => ACTIVE_POLL_STATUSES.includes(i.status));
    if (hasActive && !pollRef.current) {
      pollRef.current = setInterval(load, 4000);
    }
    if (!hasActive && pollRef.current) {
      clearInterval(pollRef.current);
      pollRef.current = null;
    }
    return () => {
      if (pollRef.current) {
        clearInterval(pollRef.current);
        pollRef.current = null;
      }
    };
  }, [items, load]);

  async function handleApprove(id: number) {
    setBusyId(id);
    try {
      await approveContent(id);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to approve");
    } finally {
      setBusyId(null);
    }
  }

  async function handleReject(id: number) {
    setBusyId(id);
    try {
      await rejectContent(id);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to reject");
    } finally {
      setBusyId(null);
    }
  }

  async function handleRegenerate(id: number) {
    setBusyId(id);
    try {
      await regenerateContent(id);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to regenerate");
    } finally {
      setBusyId(null);
    }
  }

  const grouped = GROUPS.map((g) => ({
    ...g,
    items: items.filter((i) => i.status === g.status),
  })).filter((g) => g.items.length > 0);

  return (
    <div>
      <OnboardingLoopCallout />

      <div className="mb-8 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-white">Content queue</h1>
          <p className="mt-1 text-sm text-slate-400">
            Review, approve, and ship content without touching an editor.
          </p>
        </div>
        <button className="btn-primary" onClick={() => setShowCreate(true)}>
          + New content
        </button>
      </div>

      <ErrorBanner message={error} />

      {loading ? (
        <div className="flex justify-center py-20">
          <Spinner className="h-6 w-6 text-accent-500" />
        </div>
      ) : items.length === 0 ? (
        <div className="card flex flex-col items-center justify-center gap-3 p-16 text-center">
          <p className="text-slate-300">No content yet.</p>
          <p className="max-w-sm text-sm text-slate-500">
            Kick off your first piece — describe the angle and platform, and
            Momentum will draft, generate, and queue it for your review.
          </p>
          <button className="btn-primary mt-2" onClick={() => setShowCreate(true)}>
            + New content
          </button>
        </div>
      ) : (
        <div className="space-y-8">
          {grouped.map((group) => (
            <section key={group.status}>
              <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-slate-500">
                {group.label}
                <span className="rounded-full bg-base-800 px-2 py-0.5 text-xs text-slate-400">
                  {group.items.length}
                </span>
              </h2>
              <div className="space-y-3">
                {group.items.map((item) => (
                  <div key={item.id} className="card flex items-center justify-between gap-4 p-4">
                    <Link href={`/content/${item.id}`} className="min-w-0 flex-1">
                      <div className="flex items-center gap-3">
                        <h3 className="truncate font-medium text-slate-100">{item.title}</h3>
                        <ContentStatusBadge status={item.status} />
                      </div>
                      <p className="mt-1 truncate text-sm text-slate-500">{item.prompt}</p>
                      <p className="mt-1 text-xs text-slate-600">
                        {item.kind.replace("_", " ")} &middot; {item.platform}
                      </p>
                    </Link>
                    <div className="flex shrink-0 items-center gap-2">
                      {item.status === "ready_for_review" && (
                        <>
                          <button
                            className="btn-secondary"
                            disabled={busyId === item.id}
                            onClick={() => handleRegenerate(item.id)}
                          >
                            {busyId === item.id ? <Spinner className="h-4 w-4" /> : "Regenerate"}
                          </button>
                          <button
                            className="btn-danger"
                            disabled={busyId === item.id}
                            onClick={() => handleReject(item.id)}
                          >
                            Reject
                          </button>
                          <button
                            className="btn-primary"
                            disabled={busyId === item.id}
                            onClick={() => handleApprove(item.id)}
                          >
                            Approve
                          </button>
                        </>
                      )}
                      {item.status === "generating" && (
                        <span className="flex items-center gap-2 text-sm text-slate-500">
                          <Spinner className="h-4 w-4" /> Generating...
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

      {showCreate && (
        <CreateContentModal
          onClose={() => setShowCreate(false)}
          onCreated={() => {
            setShowCreate(false);
            load();
          }}
        />
      )}
    </div>
  );
}
