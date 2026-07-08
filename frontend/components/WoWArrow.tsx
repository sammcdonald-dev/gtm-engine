// Small week-over-week delta indicator: an up/down/flat arrow + signed
// percentage, colored by direction. Used on dashboard v2 workspace cards
// (STAGE3_SPEC #1).

import { formatWoWDelta, wowDeltaColor } from "@/lib/format";

export default function WoWArrow({ delta, label }: { delta: number; label?: string }) {
  const color = wowDeltaColor(delta);
  return (
    <span className={`inline-flex items-center gap-1 text-xs font-medium ${color}`}>
      <ArrowIcon delta={delta} />
      {formatWoWDelta(delta)}
      {label && <span className="font-normal text-slate-500">{label}</span>}
    </span>
  );
}

function ArrowIcon({ delta }: { delta: number }) {
  if (delta > 0) {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} className="h-3 w-3">
        <path d="M6 18L18 6M18 6H9M18 6v9" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  if (delta < 0) {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} className="h-3 w-3">
        <path d="M6 6l12 12M18 18H9M18 18V9" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} className="h-3 w-3">
      <path d="M5 12h14" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
