// Portal API client. Mirrors lib/api.ts but scoped to the client-portal
// surface (STAGE2_SPEC.md "Client approval portal"): a separate, short-lived
// portal JWT stored under its own localStorage key so it never collides with
// (or gets sent alongside) the agency app token in lib/api.ts. Both clients
// share the same low-level fetch/error handling via `requestCore` exported
// from lib/api.ts — this file only owns the portal token lifecycle and the
// portal-specific endpoints.

import { ApiError, requestCore } from "./api";
import type {
  ContentComment,
  ContentItem,
  ContentStatus,
  PortalAuthResponse,
  PortalMeResponse,
  WorkspaceReport,
} from "./types";

const PORTAL_TOKEN_KEY = "gtm_portal_token";

export function getPortalToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(PORTAL_TOKEN_KEY);
}

export function setPortalToken(token: string): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(PORTAL_TOKEN_KEY, token);
}

export function clearPortalToken(): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(PORTAL_TOKEN_KEY);
}

function redirectToPortalAuth() {
  if (typeof window === "undefined") return;
  clearPortalToken();
  if (window.location.pathname !== "/portal/auth") {
    window.location.href = "/portal/auth";
  }
}

interface PortalRequestOptions {
  method?: string;
  body?: unknown;
  /** Skip attaching the stored portal bearer token (used only by the unauthed magic-link exchange). */
  unauthed?: boolean;
  skipAuthRedirect?: boolean;
}

async function portalRequest<T>(path: string, opts: PortalRequestOptions = {}): Promise<T> {
  const { unauthed = false, skipAuthRedirect = false, ...rest } = opts;
  const token = unauthed ? null : getPortalToken();
  const extraHeaders: Record<string, string> = {};
  if (token) extraHeaders["Authorization"] = `Bearer ${token}`;

  return requestCore<T>(path, {
    ...rest,
    extraHeaders,
    skipAuthRedirect: true, // portal has its own redirect target, never /login
    onUnauthorized: () => {
      if (!skipAuthRedirect) redirectToPortalAuth();
      return true;
    },
  });
}

// ---------- Auth ----------

/** Exchanges a magic-link token for a portal session JWT (GET /portal/auth?token=). */
export async function exchangePortalToken(token: string): Promise<PortalAuthResponse> {
  return portalRequest<PortalAuthResponse>(`/portal/auth?token=${encodeURIComponent(token)}`, {
    unauthed: true,
  });
}

export async function getPortalMe(): Promise<PortalMeResponse> {
  return portalRequest<PortalMeResponse>("/portal/me");
}

// ---------- Content ----------

export async function listPortalContent(status?: ContentStatus): Promise<ContentItem[]> {
  const qs = status ? `?status=${encodeURIComponent(status)}` : "";
  return portalRequest<ContentItem[]>(`/portal/content${qs}`);
}

export async function approvePortalContent(
  id: number | string,
  comment?: string
): Promise<ContentItem> {
  return portalRequest<ContentItem>(`/portal/content/${id}/approve`, {
    method: "POST",
    body: comment ? { comment } : {},
  });
}

export async function rejectPortalContent(
  id: number | string,
  comment?: string
): Promise<ContentItem> {
  return portalRequest<ContentItem>(`/portal/content/${id}/reject`, {
    method: "POST",
    body: comment ? { comment } : {},
  });
}

export async function listPortalComments(
  contentId: number | string
): Promise<ContentComment[]> {
  return portalRequest<ContentComment[]>(`/portal/content/${contentId}/comments`);
}

// ---------- Reports ----------

export async function getPortalReport(month?: string): Promise<WorkspaceReport> {
  const qs = month ? `?month=${encodeURIComponent(month)}` : "";
  return portalRequest<WorkspaceReport>(`/portal/report${qs}`);
}

export { ApiError };
