"use client";

// Portal report view (STAGE2_SPEC.md #2, #4): GET /portal/report?month=,
// the same payload shape agency reporting uses — rendered with the shared
// ReportView component so client and agency never see different numbers.

import { useCallback, useEffect, useState } from "react";
import { getPortalReport } from "@/lib/portal-api";
import { ApiError } from "@/lib/api";
import type { WorkspaceReport } from "@/lib/types";
import PortalShell from "@/components/portal/PortalShell";
import ReportView from "@/components/ReportView";
import MonthPicker, { currentMonth } from "@/components/MonthPicker";
import ErrorBanner from "@/components/ErrorBanner";
import Spinner from "@/components/Spinner";

export default function PortalReportPage() {
  return (
    <PortalShell>
      <PortalReport />
    </PortalShell>
  );
}

function PortalReport() {
  const [month, setMonth] = useState(currentMonth());
  const [report, setReport] = useState<WorkspaceReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (m: string) => {
    setLoading(true);
    try {
      const data = await getPortalReport(m);
      setReport(data);
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to load report");
      setReport(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load(month);
  }, [month, load]);

  return (
    <div>
      <div className="mb-6 flex items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-white">Monthly report</h1>
          <p className="mt-1 text-sm text-slate-400">Content and outreach activity.</p>
        </div>
        <MonthPicker value={month} onChange={setMonth} />
      </div>

      <ErrorBanner message={error} />

      {loading ? (
        <div className="flex justify-center py-16">
          <Spinner className="h-6 w-6 text-brand" />
        </div>
      ) : report ? (
        <ReportView report={report} />
      ) : null}
    </div>
  );
}
