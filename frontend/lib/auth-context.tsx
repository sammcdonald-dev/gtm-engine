"use client";

// User/session state. On login or register the API now returns
// {token, user, org, workspaces} in one round-trip — we store the token,
// keep `user` here, and hand `org`/`workspaces` off to WorkspaceProvider via
// `hydrateFromAuth` so no extra fetches are needed on first paint.

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import {
  clearActiveWorkspaceId,
  clearToken,
  getMe,
  getToken,
  login as apiLogin,
  register as apiRegister,
  setToken,
} from "./api";
import { useWorkspace } from "./workspace-context";
import type { AuthResponse, User } from "./types";

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string, name: string) => Promise<void>;
  logout: () => void;
  refresh: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();
  const { hydrateFromAuth, refresh: refreshWorkspaces, reset: resetWorkspaces } = useWorkspace();

  const refresh = useCallback(async () => {
    const token = getToken();
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const me = await getMe();
      setUser(me);
      // We have a token but no login payload in memory (e.g. fresh page
      // load) — pull org + workspaces from the API instead.
      await refreshWorkspaces();
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, [refreshWorkspaces]);

  useEffect(() => {
    refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const applyAuthResponse = useCallback(
    (res: AuthResponse) => {
      setToken(res.token);
      setUser(res.user);
      hydrateFromAuth(res.org, res.workspaces);
    },
    [hydrateFromAuth]
  );

  const login = useCallback(
    async (email: string, password: string) => {
      const res = await apiLogin(email, password);
      applyAuthResponse(res);
      router.push("/dashboard");
    },
    [applyAuthResponse, router]
  );

  const register = useCallback(
    async (email: string, password: string, name: string) => {
      const res = await apiRegister(email, password, name);
      applyAuthResponse(res);
      // Register (not login) routes through the first-run onboarding wizard
      // (template picker -> first content -> review-queue callout). See
      // app/onboarding/page.tsx for the full ambiguity-resolution comment.
      router.push("/onboarding");
    },
    [applyAuthResponse, router]
  );

  const logout = useCallback(() => {
    clearToken();
    clearActiveWorkspaceId();
    setUser(null);
    resetWorkspaces();
    router.push("/login");
  }, [router, resetWorkspaces]);

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, refresh }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
