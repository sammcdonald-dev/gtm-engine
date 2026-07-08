import type { Playbook } from "@/lib/types";

export default function PlaybookCard({ playbook }: { playbook: Playbook }) {
  const isProven = playbook.category === "proven";
  return (
    <div
      className={`rounded-lg border p-5 ${
        isProven ? "border-signal-green/30 bg-signal-green/5" : "border signal border-signal-amber/30 bg-signal-amber/5"
      }`}
    >
      <div className="mb-2 flex items-center justify-between">
        <h4 className="font-semibold text-slate-100">{playbook.name}</h4>
        <span
          className={`badge ${
            isProven ? "bg-signal-green/15 text-signal-green" : "bg-signal-amber/15 text-signal-amber"
          }`}
        >
          {isProven ? "Proven" : "Experimental"}
        </span>
      </div>
      <p className="mb-3 text-sm text-slate-400">{playbook.description}</p>

      <div className="mb-3">
        <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">
          Channels
        </p>
        <div className="flex flex-wrap gap-1.5">
          {playbook.channels.map((c) => (
            <span key={c} className="rounded-full bg-base-800 px-2 py-0.5 text-xs text-slate-300">
              {c}
            </span>
          ))}
        </div>
      </div>

      <div className="mb-3">
        <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">
          First steps
        </p>
        <ul className="space-y-1 text-sm text-slate-400">
          {playbook.first_steps.map((step, i) => (
            <li key={i} className="flex gap-2">
              <span className="text-slate-600">{i + 1}.</span>
              {step}
            </li>
          ))}
        </ul>
      </div>

      <div>
        <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">
          KPIs
        </p>
        <div className="flex flex-wrap gap-1.5">
          {playbook.kpis.map((k) => (
            <span key={k} className="rounded-full bg-base-800 px-2 py-0.5 text-xs text-slate-300">
              {k}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
