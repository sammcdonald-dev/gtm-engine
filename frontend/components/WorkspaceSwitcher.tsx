"use client";

// Sidebar workspace switcher: dropdown listing the org's workspaces (name +
// kind badge) plus a "+ New workspace" action. Enforces the plan's
// max_workspaces limit client-side (the API enforces it too) and shows an
// upsell hint pointing at Settings → Organization when the limit is hit.

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useWorkspace } from "@/lib/workspace-context";
import { WORKSPACE_KIND_LABELS, WORKSPACE_KIND_STYLES } from "@/lib/format";
import NewWorkspaceModal from "./NewWorkspaceModal";

export default function WorkspaceSwitcher() {
  const { workspaces, activeWorkspace, setActiveWorkspaceId, orgInfo } = useWorkspace();
  const [open, setOpen] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const router = useRouter();

  useEffect(() => {
    function onClickOutside(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, []);

  const atLimit = orgInfo ? workspaces.length >= orgInfo.limits.max_workspaces : false;

  return (
    <div className="relative border-b border-base-700 px-3 py-3" ref={ref}>
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left hover:bg-base-800"
      >
        <div className="min-w-0">
          <p className="truncate text-sm font-medium text-slate-100">
            {activeWorkspace?.name ?? "Select workspace"}
          </p>
          {activeWorkspace && (
            <span className={`badge mt-1 ${WORKSPACE_KIND_STYLES[activeWorkspace.kind]}`}>
              {WORKSPACE_KIND_LABELS[activeWorkspace.kind]}
            </span>
          )}
        </div>
        <ChevronIcon className={`h-4 w-4 shrink-0 text-slate-500 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <div className="absolute left-3 right-3 top-full z-40 mt-1 max-h-80 overflow-y-auto rounded-lg border border-base-700 bg-base-850 shadow-xl">
          <div className="p-1.5">
            {workspaces.map((ws) => (
              <button
                key={ws.id}
                onClick={() => {
                  setActiveWorkspaceId(ws.id);
                  setOpen(false);
                  router.push("/workspace");
                }}
                className={`flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-2 text-left text-sm transition-colors ${
                  ws.id === activeWorkspace?.id
                    ? "bg-accent-500/15 text-accent-400"
                    : "text-slate-300 hover:bg-base-800"
                }`}
              >
                <span className="truncate">{ws.name}</span>
                <span className={`badge shrink-0 ${WORKSPACE_KIND_STYLES[ws.kind]}`}>
                  {WORKSPACE_KIND_LABELS[ws.kind]}
                </span>
              </button>
            ))}
          </div>
          <div className="border-t border-base-700 p-1.5">
            <button
              onClick={() => {
                setOpen(false);
                setShowCreate(true);
              }}
              className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-sm font-medium text-accent-400 hover:bg-base-800"
            >
              <PlusIcon className="h-4 w-4" />
              New workspace
            </button>
            {atLimit && orgInfo && (
              <p className="px-2.5 pb-1 pt-0.5 text-xs text-slate-500">
                Free plan is capped at {orgInfo.limits.max_workspaces}. Upgrade in Settings to add more.
              </p>
            )}
          </div>
        </div>
      )}

      {showCreate && (
        <NewWorkspaceModal
          onClose={() => setShowCreate(false)}
          onCreated={(ws) => {
            setShowCreate(false);
            setActiveWorkspaceId(ws.id);
            router.push("/workspace");
          }}
        />
      )}
    </div>
  );
}

function ChevronIcon(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} {...props}>
      <path d="M6 9l6 6 6-6" />
    </svg>
  );
}
function PlusIcon(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} {...props}>
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}
