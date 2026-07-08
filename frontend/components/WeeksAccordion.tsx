"use client";

// Collapsible 13-week accordion for the GTM audit plan. Each week shows its
// theme + exactly 3 actions ({action, playbook, cta?, cta_link?} — see
// lib/types.ts AuditPlanAction, matching backend GTMAuditWeekActionOut
// exactly). Actions with a non-null cta render a small CTA button linking to
// cta_link (always /register?from=audit when present, per pinned spec).

import { useState } from "react";
import Link from "next/link";
import type { AuditPlanWeek } from "@/lib/types";

export default function WeeksAccordion({ weeks }: { weeks: AuditPlanWeek[] }) {
  const [openWeek, setOpenWeek] = useState<number | null>(weeks[0]?.week ?? null);

  if (weeks.length === 0) {
    return <p className="text-sm text-slate-500">No week-by-week plan available.</p>;
  }

  return (
    <div className="space-y-2">
      {weeks.map((w) => {
        const isOpen = openWeek === w.week;
        return (
          <div key={w.week} className="card overflow-hidden">
            <button
              type="button"
              onClick={() => setOpenWeek(isOpen ? null : w.week)}
              className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left"
            >
              <div className="flex items-center gap-3">
                <span className="badge bg-accent-500/15 text-accent-400">Week {w.week}</span>
                <span className="text-sm font-medium text-slate-200">{w.theme}</span>
              </div>
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth={2}
                className={`h-4 w-4 shrink-0 text-slate-500 transition-transform ${isOpen ? "rotate-180" : ""}`}
              >
                <path d="M6 9l6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
            {isOpen && (
              <div className="space-y-3 border-t border-base-700 px-5 py-4">
                {w.actions.map((a, i) => (
                  <div key={i} className="rounded-lg border border-base-700 p-4">
                    <p className="text-sm font-medium text-slate-100">{a.action}</p>
                    <p className="mt-1 text-xs uppercase tracking-wide text-slate-500">{a.playbook}</p>
                    {a.cta && a.cta_link && (
                      <Link href={a.cta_link} className="btn-primary mt-3 inline-flex !px-3 !py-1.5 text-xs">
                        {a.cta}
                      </Link>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
