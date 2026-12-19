import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";
import { supabase } from "../lib/supabase";
import { corexAuthApi, CoreXUser } from "../lib/api";

export type SavedAccount = {
  id: string;
  email: string;
  full_name: string;
  access_token: string;
  refresh_token: string;
};

type AuthContextValue = {
  user: CoreXUser | null;
  token: string;
  loading: boolean;
  savedAccounts: SavedAccount[];
  signIn: (identifier: string, password: string) => Promise<void>;
  signUp: (payload: {
    fullName: string;
    email: string;
    phone: string;
    password: string;
    confirmPassword: string;
  }) => Promise<{ requiresEmailConfirm?: boolean; message?: string }>;
  switchAccount: (acc: SavedAccount) => Promise<void>;
  signOut: () => Promise<void>;
  refreshToken: () => Promise<string>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

const SAVED_ACCOUNTS_KEY = "corex_saved_accounts_v1";
const USER_KEY = "corex_active_user_v1";

async function getStoredJson<T>(key: string): Promise<T | null> {
  try {
    const raw =
      Platform.OS === "web"
        ? typeof localStorage !== "undefined"
          ? localStorage.getItem(key)
          : null
        : await SecureStore.getItemAsync(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

async function setStoredJson(key: string, val: unknown): Promise<void> {
  try {
    const raw = JSON.stringify(val);
    if (Platform.OS === "web") {
      if (typeof localStorage !== "undefined") localStorage.setItem(key, raw);
      return;
    }
    await SecureStore.setItemAsync(key, raw);
  } catch {}
}

async function removeStored(key: string): Promise<void> {
  try {
    if (Platform.OS === "web") {
      if (typeof localStorage !== "undefined") localStorage.removeItem(key);
      return;
    }
    await SecureStore.deleteItemAsync(key);
  } catch {}
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<CoreXUser | null>(null);
  const [token, setToken] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(true);
  const [savedAccounts, setSavedAccounts] = useState<SavedAccount[]>([]);

  const saveAccountEntry = useCallback(async (entry: SavedAccount) => {
    setSavedAccounts((prev) => {
      const next = [
        entry,
        ...prev.filter((a) => a.email.toLowerCase() !== entry.email.toLowerCase()),
      ].slice(0, 6);
      void setStoredJson(SAVED_ACCOUNTS_KEY, next);
      return next;
    });
  }, []);

  useEffect(() => {
    let mounted = true;
    const init = async () => {
      try {
        const [accounts, storedUser, sessionRes] = await Promise.all([
          getStoredJson<SavedAccount[]>(SAVED_ACCOUNTS_KEY),
          getStoredJson<CoreXUser>(USER_KEY),
          supabase.auth.getSession(),
        ]);
        if (!mounted) return;
        if (Array.isArray(accounts)) setSavedAccounts(accounts);

        const session = sessionRes?.data?.session;
        if (session?.access_token && session.user) {
          const normalized: CoreXUser = {
            id: session.user.id,
            email: session.user.email || storedUser?.email || "",
            phone: session.user.phone || storedUser?.phone || "",
            full_name:
              (session.user.user_metadata?.full_name as string) ||
              storedUser?.full_name ||
              session.user.email?.split("@")[0] ||
              "User",
          };
          setUser(normalized);
          setToken(session.access_token);
          await setStoredJson(USER_KEY, normalized);
        } else {
          setUser(null);
          setToken("");
        }
      } catch {
        if (mounted) {
          setUser(null);
          setToken("");
        }
      } finally {
        if (mounted) setLoading(false);
      }
    };
    void init();

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!mounted) return;
      if (session?.access_token && session.user) {
        const normalized: CoreXUser = {
          id: session.user.id,
          email: session.user.email || "",
          phone: session.user.phone || "",
          full_name:
            (session.user.user_metadata?.full_name as string) ||
            session.user.email?.split("@")[0] ||
            "User",
        };
        setUser(normalized);
        setToken(session.access_token);
        void setStoredJson(USER_KEY, normalized);
      } else {
        setUser(null);
        setToken("");
      }
    });

    return () => {
      mounted = false;
      sub?.subscription?.unsubscribe();
    };
  }, []);

  const signIn = useCallback(
    async (identifier: string, password: string) => {
      const res = await corexAuthApi.login(identifier.trim(), password);
      await supabase.auth.setSession({
        access_token: res.session.access_token,
        refresh_token: res.session.refresh_token,
      });
      setUser(res.user);
      setToken(res.session.access_token);
      await setStoredJson(USER_KEY, res.user);
      await saveAccountEntry({
        id: res.user.id,
        email: res.user.email,
        full_name: res.user.full_name,
        access_token: res.session.access_token,
        refresh_token: res.session.refresh_token,
      });
    },
    [saveAccountEntry]
  );

  const signUp = useCallback(
    async (payload: {
      fullName: string;
      email: string;
      phone: string;
      password: string;
      confirmPassword: string;
    }) => {
      const res = await corexAuthApi.signup(payload);
      if (res.session && res.user) {
        await supabase.auth.setSession({
          access_token: res.session.access_token,
          refresh_token: res.session.refresh_token,
        });
        setUser(res.user);
        setToken(res.session.access_token);
        await setStoredJson(USER_KEY, res.user);
        await saveAccountEntry({
          id: res.user.id,
          email: res.user.email,
          full_name: res.user.full_name,
          access_token: res.session.access_token,
          refresh_token: res.session.refresh_token,
        });
        return { requiresEmailConfirm: false };
      }
      return {
        requiresEmailConfirm: true,
        message: res.message || "Account created! Please sign in.",
      };
    },
    [saveAccountEntry]
  );

  const switchAccount = useCallback(
    async (acc: SavedAccount) => {
      const { data, error } = await supabase.auth.setSession({
        access_token: acc.access_token,
        refresh_token: acc.refresh_token,
      });
      if (error || !data.session) {
        throw new Error("Session expired for this account. Please log in again.");
      }
      const nextUser: CoreXUser = {
        id: acc.id,
        email: acc.email,
        full_name: acc.full_name,
      };
      setUser(nextUser);
      setToken(data.session.access_token);
      await setStoredJson(USER_KEY, nextUser);
      await saveAccountEntry({
        ...acc,
        access_token: data.session.access_token,
        refresh_token: data.session.refresh_token,
      });
    },
    [saveAccountEntry]
  );

  const signOut = useCallback(async () => {
    try {
      await supabase.auth.signOut();
    } catch {}
    await removeStored(USER_KEY);
    setUser(null);
    setToken("");
  }, []);

  const refreshToken = useCallback(async (): Promise<string> => {
    try {
      const { data } = await supabase.auth.refreshSession();
      if (data?.session?.access_token) {
        setToken(data.session.access_token);
        return data.session.access_token;
      }
    } catch {}
    return token;
  }, [token]);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        savedAccounts,
        signIn,
        signUp,
        switchAccount,
        signOut,
        refreshToken,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return ctx;
}
