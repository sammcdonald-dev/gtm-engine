"use client";

// Comments thread on the content detail page (STAGE2_SPEC.md #2): surfaces
// ContentComment rows from both agency and portal actors. Agency-side add
// goes through POST /content/{id}/comments (author_kind="agency" is implied
// by hitting the app endpoint) — approve/reject-with-comment on the portal
// side create comments as a side effect of POST /portal/content/{id}/approve
// | reject, they show up here automatically on refresh.

import { FormEvent, useEffect, useState } from "react";
import { addContentComment, listContentComments, ApiError } from "@/lib/api";
import type { ContentComment } from "@/lib/types";
import ErrorBanner from "@/components/ErrorBanner";
import Spinner from "@/components/Spinner";

export default function CommentsThread({ contentId }: { contentId: number | string }) {
  const [comments, setComments] = useState<ContentComment[]>([]);
  const [loading, setLoading] = useState(true);
  const [body, setBody] = useState("");
  const [posting, setPosting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    try {
      const data = await listContentComments(contentId);
      setComments(data);
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to load comments");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [contentId]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!body.trim()) return;
    setPosting(true);
    setError(null);
    try {
      await addContentComment(contentId, body.trim());
      setBody("");
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to post comment");
    } finally {
      setPosting(false);
    }
  }

  return (
    <div className="card p-6">
      <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">
        Comments
      </h2>

      <ErrorBanner message={error} />

      {loading ? (
        <div className="flex justify-center py-6">
          <Spinner className="h-5 w-5 text-accent-500" />
        </div>
      ) : comments.length === 0 ? (
        <p className="mb-4 text-sm text-slate-500">No comments yet.</p>
      ) : (
        <div className="mb-4 space-y-3">
          {comments.map((c) => (
            <div key={c.id} className="rounded-lg border border-base-700 p-3">
              <div className="mb-1 flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-sm font-medium text-slate-200">
                  {c.author_name}
                  <span
                    className={`badge ${
                      c.author_kind === "client"
                        ? "bg-signal-amber/15 text-signal-amber"
                        : "bg-accent-500/15 text-accent-400"
                    }`}
                  >
                    {c.author_kind}
                  </span>
                </span>
                <span className="text-xs text-slate-500">
                  {new Date(c.created_at).toLocaleString()}
                </span>
              </div>
              <p className="whitespace-pre-wrap text-sm text-slate-400">{c.body}</p>
            </div>
          ))}
        </div>
      )}

      <form onSubmit={handleSubmit} className="flex gap-2">
        <input
          className="input"
          placeholder="Add a comment..."
          value={body}
          onChange={(e) => setBody(e.target.value)}
        />
        <button type="submit" className="btn-secondary shrink-0" disabled={posting || !body.trim()}>
          {posting ? <Spinner className="h-4 w-4" /> : "Post"}
        </button>
      </form>
    </div>
  );
}
