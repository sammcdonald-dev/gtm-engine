"use client";

// Shared audience graph (STAGE3_SPEC #2): org-wide contact list built from
// interested outreach replies + manual CSV import, filterable by tag/source
// workspace, exportable, and the entry point for the cross-promo engine.

import { ChangeEvent, useCallback, useEffect, useRef, useState } from "react";
import {
  audienceExportUrl,
  importAudienceCsv,
  listAudience,
  ApiError,
} from "@/lib/api";
import { useWorkspace } from "@/lib/workspace-context";
import { formatDate } from "@/lib/format";
import type { AudienceContact } from "@/lib/types";
import ErrorBanner from "@/components/ErrorBanner";
import Spinner from "@/components/Spinner";
import CrossPromoModal from "@/components/CrossPromoModal";

export default function AudiencePage() {
  const { workspaces } = useWorkspace();
  const [contacts, setContacts] = useState<AudienceContact[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [tag, setTag] = useState("");
  const [sourceWorkspace, setSourceWorkspace] = useState("");
  const [importing, setImporting] = useState(false);
  const [showCrossPromo, setShowCrossPromo] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const workspaceNameById = useCallback(
    (id: number | null) => {
      if (id == null) return "—";
      return workspaces.find((w) => w.id === id)?.name ?? `Workspace #${id}`;
    },
    [workspaces]
  );

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await listAudience({
        tag: tag.trim() || undefined,
        source_workspace: sourceWorkspace || undefined,
      });
      setContacts(data);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to load audience");
    } finally {
      setLoading(false);
    }
  }, [tag, sourceWorkspace]);

  useEffect(() => {
    load();
  }, [load]);

  async function handleCsvChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setImporting(true);
    setNotice(null);
    setError(null);
    try {
      const res = await importAudienceCsv(file);
      setNotice(`Imported ${res.count} row${res.count === 1 ? "" : "s"} — ${res.deduped} merged into existing contacts.`);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "CSV import failed");
    } finally {
      setImporting(false);
    }
  }

  return (
    <div>
      <div className="mb-8 flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-white">Audience</h1>
          <p className="mt-1 text-sm text-slate-400">
            One shared contact graph across every workspace in your org — the moat for
            running a portfolio, not just a single product.
          </p>
        </div>
        <div className="flex shrink-0 gap-2">
          <button
            className="btn-secondary"
            disabled={importing}
            onClick={() => fileInputRef.current?.click()}
          >
            {importing ? <Spinner className="h-4 w-4" /> : "Import CSV"}
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,text/csv"
            className="hidden"
            onChange={handleCsvChange}
          />
          <a
            href={audienceExportUrl({ tag: tag.trim() || undefined, source_workspace: sourceWorkspace || undefined })}
            download
            className="btn-secondary"
          >
            Export CSV
          </a>
          <button className="btn-primary" onClick={() => setShowCrossPromo(true)} disabled={workspaces.length < 2}>
            + Cross-promote
          </button>
        </div>
      </div>

      {workspaces.length < 2 && (
        <p className="mb-4 text-xs text-slate-500">
          Cross-promo needs at least two workspaces — create another one to unlock it.
        </p>
      )}

      <ErrorBanner message={error} />
      {notice && (
        <div className="mb-4 rounded-lg border border-signal-green/30 bg-signal-green/10 px-4 py-3 text-sm text-signal-green">
          {notice}
        </div>
      )}

      <div className="mb-6 flex flex-wrap gap-3">
        <input
          className="input max-w-xs"
          placeholder="Filter by tag..."
          value={tag}
          onChange={(e) => setTag(e.target.value)}
        />
        <select
          className="input max-w-xs"
          value={sourceWorkspace}
          onChange={(e) => setSourceWorkspace(e.target.value)}
        >
          <option value="">All source workspaces</option>
          {workspaces.map((w) => (
            <option key={w.id} value={w.id}>
              {w.name}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <div className="flex justify-center py-20">
          <Spinner className="h-6 w-6 text-accent-500" />
        </div>
      ) : contacts.length === 0 ? (
        <div className="card flex flex-col items-center justify-center gap-2 p-16 text-center">
          <p className="text-slate-300">No audience contacts yet.</p>
          <p className="max-w-sm text-sm text-slate-500">
            Contacts land here automatically when outreach replies come back
            interested, or import a CSV to seed the graph manually.
          </p>
        </div>
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-base-700 text-xs uppercase tracking-wide text-slate-500">
                <th className="px-4 py-3">Email</th>
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Company</th>
                <th className="px-4 py-3">Source workspace</th>
                <th className="px-4 py-3">Tags</th>
                <th className="px-4 py-3">Added</th>
              </tr>
            </thead>
            <tbody>
              {contacts.map((c) => (
                <tr key={c.id} className="border-b border-base-800 last:border-0">
                  <td className="px-4 py-3 text-slate-200">{c.email}</td>
                  <td className="px-4 py-3 text-slate-300">{c.name ?? "—"}</td>
                  <td className="px-4 py-3 text-slate-300">{c.company ?? "—"}</td>
                  <td className="px-4 py-3 text-slate-400">{workspaceNameById(c.source_workspace_id)}</td>
                  <td className="px-4 py-3">
                    {c.tags.length === 0 ? (
                      <span className="text-slate-600">—</span>
                    ) : (
                      <div className="flex flex-wrap gap-1">
                        {c.tags.map((t) => (
                          <span key={t} className="badge bg-base-800 text-slate-400">
                            {t}
                          </span>
                        ))}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3 text-slate-500">{formatDate(c.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {showCrossPromo && <CrossPromoModal onClose={() => setShowCrossPromo(false)} />}
    </div>
  );
}
