"use client";

// Connected accounts (STAGE2_SPEC.md #3): replaces the static "Not
// connected" placeholder list that lived in WorkspaceSettingsTab with a real
// YouTube OAuth connect flow (GET /social/youtube/auth-url -> redirect) plus
// a connected-account badge sourced from GET /social. Other platforms stay
// as placeholders — YouTube is the only OAuth publisher this stage ships.

import { useCallback, useEffect, useState } from "react";
import {
  disconnectSocialAccount,
  getYoutubeAuthUrl,
  listSocialAccounts,
  ApiError,
} from "@/lib/api";
import type { SocialAccount, SocialPlatform } from "@/lib/types";
import ErrorBanner from "@/components/ErrorBanner";
import Spinner from "@/components/Spinner";

const PLATFORMS: { value: SocialPlatform; label: string; connectable: boolean }[] = [
  { value: "youtube", label: "YouTube", connectable: true },
  { value: "tiktok", label: "TikTok", connectable: false },
  { value: "meta", label: "Meta (FB/IG)", connectable: false },
  { value: "x", label: "X", connectable: false },
  { value: "linkedin", label: "LinkedIn", connectable: false },
];

export default function SocialAccountsSection() {
  const [accounts, setAccounts] = useState<SocialAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [connecting, setConnecting] = useState(false);
  const [disconnectingId, setDisconnectingId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const data = await listSocialAccounts();
      setAccounts(data);
      setError(null);
    } catch (err) {
      // Non-fatal — the section still renders with everything "not connected".
      setAccounts([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function handleConnectYoutube() {
    setConnecting(true);
    setError(null);
    try {
      const { auth_url } = await getYoutubeAuthUrl();
      window.location.href = auth_url;
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to start YouTube connection");
      setConnecting(false);
    }
  }

  async function handleDisconnect(id: number) {
    setDisconnectingId(id);
    try {
      await disconnectSocialAccount(id);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to disconnect");
    } finally {
      setDisconnectingId(null);
    }
  }

  return (
    <div className="card p-6">
      <h2 className="mb-4 text-sm font-semibold uppercase tracking-wide text-slate-500">
        Connected accounts
      </h2>
      <ErrorBanner message={error} />
      <div className="space-y-2">
        {PLATFORMS.map((p) => {
          const account = accounts.find((a) => a.platform === p.value);
          return (
            <div
              key={p.value}
              className="flex items-center justify-between rounded-lg border border-base-700 px-4 py-3"
            >
              <div>
                <span className="text-sm text-slate-300">{p.label}</span>
                {account?.handle && (
                  <p className="text-xs text-slate-500">{account.handle}</p>
                )}
              </div>
              {account ? (
                <div className="flex items-center gap-2">
                  <span className="badge bg-signal-green/15 text-signal-green">Connected</span>
                  <button
                    className="text-xs text-slate-500 hover:text-red-400"
                    disabled={disconnectingId === account.id}
                    onClick={() => handleDisconnect(account.id)}
                  >
                    {disconnectingId === account.id ? <Spinner className="h-3.5 w-3.5" /> : "Disconnect"}
                  </button>
                </div>
              ) : p.connectable ? (
                <button
                  className="btn-secondary !px-3 !py-1.5 text-xs"
                  disabled={connecting || loading}
                  onClick={handleConnectYoutube}
                >
                  {connecting && <Spinner className="h-3.5 w-3.5" />}
                  Connect
                </button>
              ) : (
                <span className="badge bg-slate-500/15 text-slate-500">Not connected</span>
              )}
            </div>
          );
        })}
      </div>
      <p className="mt-3 text-xs text-slate-500">
        Without a connected publisher, approved content stays in a
        &quot;needs publish kit&quot; state — use the copy-paste kit on the
        content detail page to post it manually, then mark it published.
      </p>
    </div>
  );
}
