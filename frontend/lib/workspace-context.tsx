"use client";

// Active-workspace state for the app. Hydrated either from the login/register
// payload ({token, user, org, workspaces}) or, on a fresh page load with an
// existing session, from GET /workspaces + GET /orgs/me. The selected
// workspace id is persisted to localStorage (`gtm_workspace_id`, see
// lib/api.ts) so lib/api.ts can attach it as `X-Workspace-Id` on every
// request without every page having to thread it through.

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  ReactNode,
} from "react";
import {
  ApiError,
  getActiveWorkspaceId,
  getOrgMe,
  listWorkspaces,
  setActiveWorkspaceId as persistActiveWorkspaceId,
} from "./api";
import type { Organization, OrgMeResponse, Workspace } from "./types";

interface WorkspaceContextValue {
  org: Organization | null;
  orgInfo: OrgMeResponse | null;
  workspaces: Workspace[];
  activeWorkspace: Workspace | null;
  loading: boolean;
  setActiveWorkspaceId: (id: number) => void;
  /** Seed state directly from a login/register response — no extra round-trip. */
  hydrateFromAuth: (org: Organization, workspaces: Workspace[]) => void;
  /** Re-fetch workspaces + org info from the API (e.g. after creating a workspace or upgrading). */
  refresh: () => Promise<void>;
  reset: () => void;
}

const WorkspaceContext = createContext<WorkspaceContextValue | undefined>(undefined);

function pickActiveWorkspace(
  workspaces: Workspace[],
  preferredId: string | null
): Workspace | null {
  if (workspaces.length === 0) return null;
  if (preferredId) {
    const match = workspaces.find((w) => String(w.id) === preferredId);
    if (match) return match;
  }
  return workspaces[0];
}

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const [org, setOrg] = useState<Organization | null>(null);
  const [orgInfo, setOrgInfo] = useState<OrgMeResponse | null>(null);
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [activeWorkspace, setActiveWorkspace] = useState<Workspace | null>(null);
  const [loading, setLoading] = useState(true);

  const applyWorkspaces = useCallback((list: Workspace[]) => {
    setWorkspaces(list);
    const preferredId = getActiveWorkspaceId();
    const next = pickActiveWorkspace(list, preferredId);
    setActiveWorkspace(next);
    if (next) persistActiveWorkspaceId(next.id);
  }, []);

  const hydrateFromAuth = useCallback(
    (nextOrg: Organization, nextWorkspaces: Workspace[]) => {
      setOrg(nextOrg);
      applyWorkspaces(nextWorkspaces);
      setLoading(false);
    },
    [applyWorkspaces]
  );

  const refresh = useCallback(async () => {
    try {
      const [info, list] = await Promise.all([getOrgMe(), listWorkspaces()]);
      setOrg(info.org);
      setOrgInfo(info);
      applyWorkspaces(list);
    } catch (err) {
      if (!(err instanceof ApiError && err.status === 401)) {
        // eslint-disable-next-line no-console
        console.error("Failed to refresh workspace context", err);
      }
    } finally {
      setLoading(false);
    }
  }, [applyWorkspaces]);

  const reset = useCallback(() => {
    setOrg(null);
    setOrgInfo(null);
    setWorkspaces([]);
    setActiveWorkspace(null);
    setLoading(false);
  }, []);

  // Best-effort background fetch of the fuller /orgs/me payload (plan, usage,
  // limits) whenever we have an org but haven't loaded usage details yet.
  useEffect(() => {
    if (org && !orgInfo) {
      getOrgMe()
        .then(setOrgInfo)
        .catch(() => {
          /* non-fatal — usage widgets just stay hidden */
        });
    }
  }, [org, orgInfo]);

  const setActiveWorkspaceIdFn = useCallback(
    (id: number) => {
      const match = workspaces.find((w) => w.id === id);
      if (!match) return;
      setActiveWorkspace(match);
      persistActiveWorkspaceId(match.id);
    },
    [workspaces]
  );

  const value = useMemo<WorkspaceContextValue>(
    () => ({
      org,
      orgInfo,
      workspaces,
      activeWorkspace,
      loading,
      setActiveWorkspaceId: setActiveWorkspaceIdFn,
      hydrateFromAuth,
      refresh,
      reset,
    }),
    [org, orgInfo, workspaces, activeWorkspace, loading, setActiveWorkspaceIdFn, hydrateFromAuth, refresh, reset]
  );

  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
}

export function useWorkspace(): WorkspaceContextValue {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) throw new Error("useWorkspace must be used within WorkspaceProvider");
  return ctx;
}
