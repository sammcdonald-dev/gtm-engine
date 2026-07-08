"use client";

// Publish kit copy-paste panel (STAGE2_SPEC.md #3 "Publish kit fallback"):
// shown on content detail when an item is approved but has no connected
// publisher for its platform (item.needs_publish_kit). GET
// /content/{id}/publish-kit -> {video_url, caption, hashtags, checklist[]}.
// Pure display + per-field "copy" affordance; posting is manual, the
// existing mark-published flow (already on the content detail page) closes
// the loop once the agency has actually posted it.

import { useEffect, useState } from "react";
import { getPublishKit, ApiError } from "@/lib/api";
import type { PublishKit } from "@/lib/types";
import ErrorBanner from "@/components/ErrorBanner";
import Spinner from "@/components/Spinner";

export default function PublishKitPanel({ contentId }: { contentId: number | string }) {
  const [kit, setKit] = useState<PublishKit | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  useEffect(() => {
    getPublishKit(contentId)
      .then(setKit)
      .catch((err) => setError(err instanceof ApiError ? err.message : "Failed to load publish kit"))
      .finally(() => setLoading(false));
  }, [contentId]);

  async function copy(field: string, value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(field);
      setTimeout(() => setCopiedField((f) => (f === field ? null : f)), 1500);
    } catch {
      // clipboard API unavailable — value is still visible/selectable
    }
  }

  if (loading) {
    return (
      <div className="card p-6">
        <div className="flex justify-center py-6">
          <Spinner className="h-5 w-5 text-accent-500" />
        </div>
      </div>
    );
  }

  if (error || !kit) {
    return (
      <div className="card p-6">
        <ErrorBanner message={error ?? "Publish kit unavailable."} />
      </div>
    );
  }

  const hashtagsText = kit.hashtags.map((h) => (h.startsWith("#") ? h : `#${h}`)).join(" ");

  return (
    <div className="card border-signal-amber/30 p-6">
      <div className="mb-1 flex items-center gap-2">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-signal-amber">
          Publish kit
        </h2>
        <span className="badge bg-signal-amber/15 text-signal-amber">Needs manual publish</span>
      </div>
      <p className="mb-4 text-xs text-slate-500">
        No connected publisher for this platform yet — copy these into your
        native tool, post it, then mark it published below.
      </p>

      <div className="space-y-4">
        {kit.video_url && (
          <CopyField label="Video URL" value={kit.video_url} field="video_url" copiedField={copiedField} onCopy={copy} mono />
        )}
        <CopyField label="Caption" value={kit.caption} field="caption" copiedField={copiedField} onCopy={copy} multiline />
        <CopyField label="Hashtags" value={hashtagsText} field="hashtags" copiedField={copiedField} onCopy={copy} />

        {kit.checklist.length > 0 && (
          <div>
            <p className="label mb-2">Checklist</p>
            <ul className="space-y-1.5">
              {kit.checklist.map((step, i) => (
                <li key={i} className="flex items-start gap-2 text-sm text-slate-300">
                  <span className="mt-0.5 text-slate-600">☐</span>
                  {step}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}

function CopyField({
  label,
  value,
  field,
  copiedField,
  onCopy,
  multiline,
  mono,
}: {
  label: string;
  value: string;
  field: string;
  copiedField: string | null;
  onCopy: (field: string, value: string) => void;
  multiline?: boolean;
  mono?: boolean;
}) {
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between">
        <p className="label mb-0">{label}</p>
        <button
          type="button"
          className="text-xs text-accent-400 hover:text-accent-300"
          onClick={() => onCopy(field, value)}
        >
          {copiedField === field ? "Copied" : "Copy"}
        </button>
      </div>
      <p
        className={`rounded-lg border border-base-700 bg-base-850 px-3 py-2 text-sm text-slate-300 ${
          multiline ? "whitespace-pre-wrap" : "truncate"
        } ${mono ? "break-all font-mono text-xs" : ""}`}
      >
        {value || "—"}
      </p>
    </div>
  );
}
