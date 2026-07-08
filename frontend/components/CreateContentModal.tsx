"use client";

import { FormEvent, useEffect, useState } from "react";
import { createContent, listAssets, ApiError } from "@/lib/api";
import type { Asset, ContentKind, SocialPlatform } from "@/lib/types";
import ErrorBanner from "./ErrorBanner";
import Spinner from "./Spinner";

const KIND_OPTIONS: { value: ContentKind; label: string }[] = [
  { value: "short_video", label: "Short video" },
  { value: "clip", label: "Clip / repurpose" },
  { value: "image_post", label: "Image post" },
];

const PLATFORM_OPTIONS: { value: SocialPlatform; label: string }[] = [
  { value: "youtube", label: "YouTube" },
  { value: "tiktok", label: "TikTok" },
  { value: "meta", label: "Meta (FB/IG)" },
  { value: "x", label: "X" },
  { value: "linkedin", label: "LinkedIn" },
];

export default function CreateContentModal({
  onClose,
  onCreated,
}: {
  onClose: () => void;
  onCreated: () => void;
}) {
  const [title, setTitle] = useState("");
  const [prompt, setPrompt] = useState("");
  const [kind, setKind] = useState<ContentKind>("short_video");
  const [platform, setPlatform] = useState<SocialPlatform>("youtube");
  const [assets, setAssets] = useState<Asset[]>([]);
  const [selectedAssetIds, setSelectedAssetIds] = useState<number[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    listAssets()
      .then(setAssets)
      .catch(() => setAssets([]));
  }, []);

  function toggleAsset(id: number) {
    setSelectedAssetIds((prev) =>
      prev.includes(id) ? prev.filter((a) => a !== id) : [...prev, id]
    );
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await createContent({
        title,
        prompt,
        kind,
        platform,
        source_asset_ids: selectedAssetIds.length ? selectedAssetIds : undefined,
      });
      onCreated();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to create content");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4">
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto card p-6">
        <div className="mb-5 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-white">New content</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-200">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="h-5 w-5">
              <path d="M18 6L6 18M6 6l12 12" />
            </svg>
          </button>
        </div>

        <ErrorBanner message={error} />

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="label" htmlFor="title">
              Title
            </label>
            <input
              id="title"
              required
              className="input"
              placeholder="e.g. 3 reasons SaaS teams switch to us"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>

          <div>
            <label className="label" htmlFor="prompt">
              Prompt
            </label>
            <textarea
              id="prompt"
              required
              rows={4}
              className="input resize-none"
              placeholder="Describe the angle, hook, or message you want this piece to deliver..."
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="label" htmlFor="kind">
                Format
              </label>
              <select
                id="kind"
                className="input"
                value={kind}
                onChange={(e) => setKind(e.target.value as ContentKind)}
              >
                {KIND_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="platform">
                Platform
              </label>
              <select
                id="platform"
                className="input"
                value={platform}
                onChange={(e) => setPlatform(e.target.value as SocialPlatform)}
              >
                {PLATFORM_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="label">Source assets (optional)</label>
            {assets.length === 0 ? (
              <p className="text-sm text-slate-500">
                No uploaded assets yet. Momentum will generate everything from scratch.
              </p>
            ) : (
              <div className="grid max-h-40 grid-cols-4 gap-2 overflow-y-auto">
                {assets.map((asset) => {
                  const selected = selectedAssetIds.includes(asset.id);
                  return (
                    <button
                      type="button"
                      key={asset.id}
                      onClick={() => toggleAsset(asset.id)}
                      className={`flex aspect-square flex-col items-center justify-center rounded-lg border p-2 text-center text-[10px] transition-colors ${
                        selected
                          ? "border-accent-500 bg-accent-500/10 text-accent-400"
                          : "border-base-600 bg-base-850 text-slate-400 hover:border-base-500"
                      }`}
                      title={asset.filename}
                    >
                      <span className="truncate w-full">{asset.filename}</span>
                      <span className="mt-1 uppercase text-slate-500">{asset.kind}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={onClose} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={loading} className="btn-primary">
              {loading && <Spinner className="h-4 w-4" />}
              Create &amp; generate
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
