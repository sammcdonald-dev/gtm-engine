"use client";

// Agency-side workspace report (STAGE2_SPEC.md #4): month picker + the same
// ReportView component the portal report uses, plus a download link to the
// self-contained branded report.html for printing/sharing outside the app.

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { getWorkspaceReport, reportHtmlUrl, ApiError } from "@/lib/api";
import { useWorkspace } from "@/lib/workspace-context";
import type { WorkspaceReport } from "@/lib/types";
import ReportView from "@/components/ReportView";
import MonthPicker, { currentMonth } from "@/components/MonthPicker";
import ErrorBanner from "@/components/ErrorBanner";
import Spinner from "@/components/Spinner";

export default function WorkspaceReportPage() {
  const { activeWorkspace } = useWorkspace();
  const [month, setMonth] = useState(currentMonth());
  const [report, setReport] = useState<WorkspaceReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    async (m: string) => {
      if (!activeWorkspace) return;
      setLoading(true);
      try {
        const data = await getWorkspaceReport(activeWorkspace.id, m);
        setReport(data);
        setError(null);
      } catch (err) {
        setError(err instanceof ApiError ? err.message : "Failed to load report");
        setReport(null);
      } finally {
        setLoading(false);
      }
    },
    [activeWorkspace]
  );

  useEffect(() => {
    load(month);
  }, [month, load]);

  if (!activeWorkspace) {
    return (
      <div className="flex justify-center py-20">
        <Spinner className="h-6 w-6 text-accent-500" />
      </div>
    );
  }

  return (
    <div>
      <Link href="/workspace" className="mb-6 inline-flex items-center gap-1 text-sm text-slate-400 hover:text-slate-200">
        &larr; Back to workspace
      </Link>

      <div className="mb-8 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-white">Monthly report</h1>
          <p className="mt-1 text-sm text-slate-400">{activeWorkspace.name}</p>
        </div>
        <div className="flex items-center gap-3">
          <MonthPicker value={month} onChange={setMonth} />
          <a
            href={reportHtmlUrl(activeWorkspace.id, month)}
            target="_blank"
            rel="noreferrer"
            className="btn-secondary"
          >
            Download report.html
          </a>
        </div>
      </div>

      <ErrorBanner message={error} />

      {loading ? (
        <div className="flex justify-center py-20">
          <Spinner className="h-6 w-6 text-accent-500" />
        </div>
      ) : report ? (
        <ReportView report={report} />
      ) : null}
    </div>
  );
}
