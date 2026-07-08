"use client";

import { ChangeEvent, useCallback, useEffect, useRef, useState } from "react";
import { assetUrl, listAssets, uploadAsset, ApiError } from "@/lib/api";
import type { Asset } from "@/lib/types";
import ErrorBanner from "@/components/ErrorBanner";
import Spinner from "@/components/Spinner";

export default function AssetsPage() {
  const [assets, setAssets] = useState<Asset[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const load = useCallback(async () => {
    try {
      const data = await listAssets();
      setAssets(data);
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to load assets");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function handleFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    setUploading(true);
    setError(null);
    try {
      for (const file of Array.from(files)) {
        await uploadAsset(file);
      }
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  }

  function onInputChange(e: ChangeEvent<HTMLInputElement>) {
    handleFiles(e.target.files);
    e.target.value = "";
  }

  return (
    <div>
      <div className="mb-8">
        <h1 className="text-2xl font-semibold text-white">Assets</h1>
        <p className="mt-1 text-sm text-slate-400">
          Upload brand footage, images, or audio to repurpose into content.
        </p>
      </div>

      <ErrorBanner message={error} />

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          handleFiles(e.dataTransfer.files);
        }}
        onClick={() => fileInputRef.current?.click()}
        className={`mb-8 flex cursor-pointer flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed p-12 text-center transition-colors ${
          dragging ? "border-accent-500 bg-accent-500/5" : "border-base-600 hover:border-base-500"
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept="image/*,video/*,audio/*"
          className="hidden"
          onChange={onInputChange}
        />
        {uploading ? (
          <>
            <Spinner className="h-6 w-6 text-accent-500" />
            <p className="text-sm text-slate-400">Uploading...</p>
          </>
        ) : (
          <>
            <UploadIcon className="h-8 w-8 text-slate-500" />
            <p className="text-sm text-slate-300">
              Drag files here, or <span className="text-accent-400">browse</span>
            </p>
            <p className="text-xs text-slate-500">Images, video, or audio</p>
          </>
        )}
      </div>

      {loading ? (
        <div className="flex justify-center py-20">
          <Spinner className="h-6 w-6 text-accent-500" />
        </div>
      ) : assets.length === 0 ? (
        <div className="card p-16 text-center text-sm text-slate-500">
          No assets uploaded yet.
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
          {assets.map((asset) => (
            <div key={asset.id} className="card overflow-hidden">
              <div className="flex aspect-square items-center justify-center bg-base-850">
                {asset.kind === "image" ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={assetUrl(asset.url)}
                    alt={asset.filename}
                    className="h-full w-full object-cover"
                  />
                ) : asset.kind === "video" ? (
                  <video src={assetUrl(asset.url)} className="h-full w-full object-cover" muted />
                ) : (
                  <AudioIcon className="h-10 w-10 text-slate-500" />
                )}
              </div>
              <div className="p-3">
                <p className="truncate text-sm font-medium text-slate-200">{asset.filename}</p>
                <p className="mt-0.5 text-xs uppercase text-slate-500">{asset.kind}</p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function UploadIcon(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6} {...props}>
      <path d="M12 16V4M12 4l-4 4M12 4l4 4" />
      <path d="M4 16v3a2 2 0 002 2h12a2 2 0 002-2v-3" />
    </svg>
  );
}

function AudioIcon(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6} {...props}>
      <path d="M9 18V5l12-2v13" />
      <circle cx="6" cy="18" r="3" />
      <circle cx="18" cy="16" r="3" />
    </svg>
  );
}
