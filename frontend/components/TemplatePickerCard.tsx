"use client";

import type { WorkspaceTemplate } from "@/lib/types";
import { WORKSPACE_TEMPLATE_DESCRIPTIONS, WORKSPACE_TEMPLATE_LABELS } from "@/lib/format";

export default function TemplatePickerCard({
  template,
  selected,
  onSelect,
}: {
  template: WorkspaceTemplate;
  selected: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      className={`card flex flex-col gap-2 p-5 text-left transition-colors ${
        selected ? "border-accent-500 bg-accent-500/5" : "hover:border-base-500"
      }`}
    >
      <h3 className="text-base font-semibold text-white">{WORKSPACE_TEMPLATE_LABELS[template]}</h3>
      <p className="text-sm text-slate-400">{WORKSPACE_TEMPLATE_DESCRIPTIONS[template]}</p>
    </button>
  );
}
