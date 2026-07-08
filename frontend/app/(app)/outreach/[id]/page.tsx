"use client";

import { ChangeEvent, FormEvent, useCallback, useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import {
  addContactsCsv,
  addContactsJson,
  campaignResultsExportUrl,
  contactsExportUrl,
  getCampaign,
  getCampaignReport,
  sendCampaign,
  ApiError,
} from "@/lib/api";
import { useWorkspace } from "@/lib/workspace-context";
import type { CampaignDetail, CampaignReport, SendRunSummary } from "@/lib/types";
import ErrorBanner from "@/components/ErrorBanner";
import Spinner from "@/components/Spinner";
import { CampaignStatusBadge, ClassificationBadge } from "@/components/StatusBadge";
import SendRunSummaryPanel from "@/components/SendRunSummaryPanel";

export default function CampaignDetailPage() {
  const params = useParams<{ id: string }>();
  const { activeWorkspace } = useWorkspace();
  const [campaign, setCampaign] = useState<CampaignDetail | null>(null);
  const [report, setReport] = useState<CampaignReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);
  const [sending, setSending] = useState(false);
  const [sendLimit, setSendLimit] = useState("");
  const [manualRows, setManualRows] = useState("");
  const [lastSendSummary, setLastSendSummary] = useState<SendRunSummary | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const load = useCallback(async () => {
    try {
      const [detail, rep] = await Promise.all([
        getCampaign(params.id),
        getCampaignReport(params.id).catch(() => null),
      ]);
      setCampaign(detail);
      setReport(rep);
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to load campaign");
    } finally {
      setLoading(false);
    }
  }, [params.id]);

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
      const res = await addContactsCsv(params.id, file);
      setNotice(`Imported ${res.count} contacts.`);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "CSV import failed");
    } finally {
      setImporting(false);
    }
  }

  async function handleManualImport(e: FormEvent) {
    e.preventDefault();
    setImporting(true);
    setNotice(null);
    setError(null);
    try {
      const lines = manualRows
        .split("\n")
        .map((l) => l.trim())
        .filter(Boolean);
      const contacts = lines.map((line) => {
        const [name, company, email, website] = line.split(",").map((s) => s?.trim() ?? "");
        return { name, company: company || undefined, email, website: website || undefined };
      });
      const res = await addContactsJson(params.id, contacts);
      setNotice(`Imported ${res.count} contacts.`);
      setManualRows("");
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Import failed");
    } finally {
      setImporting(false);
    }
  }

  async function handleSend() {
    setSending(true);
    setNotice(null);
    setError(null);
    setLastSendSummary(null);
    try {
      const limit = sendLimit ? parseInt(sendLimit, 10) : undefined;
      const res = await sendCampaign(params.id, limit);
      setLastSendSummary(res);
      await load();
    } catch (err) {
      if (err instanceof ApiError && err.status === 403) {
        // Backend enforces "verify your email before sending outreach
        // campaigns" (see backend/app/services/outreach_service.py) — surface
        // its exact detail message rather than a generic failure toast.
        setError(err.message || "Verify your email before sending outreach campaigns.");
      } else {
        setError(err instanceof ApiError ? err.message : "Failed to send campaign");
      }
    } finally {
      setSending(false);
    }
  }

  if (loading) {
    return (
      <div className="flex justify-center py-20">
        <Spinner className="h-6 w-6 text-accent-500" />
      </div>
    );
  }

  if (!campaign) {
    return <ErrorBanner message={error ?? "Campaign not found."} />;
  }

  return (
    <div>
      <Link href="/outreach" className="mb-6 inline-flex items-center gap-1 text-sm text-slate-400 hover:text-slate-200">
        &larr; Back to campaigns
      </Link>

      <ErrorBanner message={error} />
      {notice && (
        <div className="mb-4 rounded-lg border border-signal-green/30 bg-signal-green/10 px-4 py-3 text-sm text-signal-green">
          {notice}
        </div>
      )}

      <div className="mb-8 flex items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-semibold text-white">{campaign.name}</h1>
            <CampaignStatusBadge status={campaign.status} />
          </div>
          <p className="mt-1 text-sm text-slate-400">{campaign.goal}</p>
        </div>
      </div>

      <div className="mb-8 grid grid-cols-3 gap-4">
        <div className="card p-5">
          <p className="text-3xl font-semibold text-white">{campaign.stats.sent}</p>
          <p className="mt-1 text-sm text-slate-400">Sent</p>
        </div>
        <div className="card p-5">
          <p className="text-3xl font-semibold text-white">{campaign.stats.replies}</p>
          <p className="mt-1 text-sm text-slate-400">Replies</p>
        </div>
        <div className="card p-5">
          <p className="text-3xl font-semibold text-white">{campaign.stats.interested}</p>
          <p className="mt-1 text-sm text-slate-400">Interested</p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card p-6">
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">
            Import contacts
          </h2>
          <div className="mb-4">
            <button
              className="btn-secondary w-full"
              disabled={importing}
              onClick={() => fileInputRef.current?.click()}
            >
              {importing ? <Spinner className="h-4 w-4" /> : "Upload CSV"}
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              onChange={handleCsvChange}
            />
            <p className="mt-1 text-xs text-slate-500">
              Columns: name, company, email, website
            </p>
          </div>
          <div className="border-t border-base-700 pt-4">
            <form onSubmit={handleManualImport} className="space-y-2">
              <label className="label" htmlFor="manual">
                Or paste rows (one per line: name, company, email, website)
              </label>
              <textarea
                id="manual"
                rows={4}
                className="input resize-none"
                placeholder="Jane Doe, Acme Inc, jane@acme.com, acme.com"
                value={manualRows}
                onChange={(e) => setManualRows(e.target.value)}
              />
              <button type="submit" className="btn-secondary w-full" disabled={importing || !manualRows.trim()}>
                {importing && <Spinner className="h-4 w-4" />}
                Add contacts
              </button>
            </form>
          </div>
        </div>

        <div className="card p-6">
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">
            Send campaign
          </h2>
          <p className="mb-4 text-sm text-slate-400">
            Each pending contact gets an AI-personalized email based on your
            templates. With no email provider configured, sends are simulated
            and recorded for testing.
          </p>
          <div className="mb-3">
            <label className="label" htmlFor="limit">
              Limit (optional)
            </label>
            <input
              id="limit"
              type="number"
              min={1}
              className="input"
              placeholder="Send to all pending contacts"
              value={sendLimit}
              onChange={(e) => setSendLimit(e.target.value)}
            />
          </div>
          <button className="btn-primary w-full" disabled={sending} onClick={handleSend}>
            {sending && <Spinner className="h-4 w-4" />}
            Send now
          </button>
          {lastSendSummary && <SendRunSummaryPanel summary={lastSendSummary} />}

          {activeWorkspace && (
            <div className="mt-4 flex gap-2 border-t border-base-700 pt-4">
              <a
                href={contactsExportUrl(params.id, activeWorkspace.id)}
                download
                className="btn-secondary flex-1 text-center text-xs"
              >
                Export contacts CSV
              </a>
              <a
                href={campaignResultsExportUrl(params.id, activeWorkspace.id)}
                download
                className="btn-secondary flex-1 text-center text-xs"
              >
                Export results CSV
              </a>
            </div>
          )}
        </div>
      </div>

      <div className="mt-8">
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">
          Reply classifications
        </h2>
        {!report || report.classified_replies.length === 0 ? (
          <div className="card p-8 text-center text-sm text-slate-500">
            No replies yet.
          </div>
        ) : (
          <div className="space-y-3">
            {report.classified_replies.map((msg) => (
              <div key={msg.id} className="card p-4">
                <div className="mb-2 flex items-center justify-between">
                  <ClassificationBadge classification={msg.classification} />
                  <span className="text-xs text-slate-500">
                    {msg.sent_at ? new Date(msg.sent_at).toLocaleString() : ""}
                  </span>
                </div>
                {msg.subject && <p className="mb-1 text-sm font-medium text-slate-200">{msg.subject}</p>}
                <p className="whitespace-pre-wrap text-sm text-slate-400">{msg.body}</p>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="mt-8">
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">
          All messages
        </h2>
        {!report || report.messages.length === 0 ? (
          <div className="card p-8 text-center text-sm text-slate-500">
            No messages sent yet.
          </div>
        ) : (
          <div className="card overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-base-700 text-xs uppercase tracking-wide text-slate-500">
                  <th className="px-4 py-3">Direction</th>
                  <th className="px-4 py-3">Subject</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Classification</th>
                  <th className="px-4 py-3">Sent</th>
                </tr>
              </thead>
              <tbody>
                {report.messages.map((msg) => (
                  <tr key={msg.id} className="border-b border-base-800 last:border-0">
                    <td className="px-4 py-3 capitalize text-slate-300">{msg.direction}</td>
                    <td className="px-4 py-3 text-slate-300">{msg.subject ?? "—"}</td>
                    <td className="px-4 py-3 capitalize text-slate-400">{msg.status}</td>
                    <td className="px-4 py-3">
                      <ClassificationBadge classification={msg.classification} />
                    </td>
                    <td className="px-4 py-3 text-slate-500">
                      {msg.sent_at ? new Date(msg.sent_at).toLocaleString() : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
