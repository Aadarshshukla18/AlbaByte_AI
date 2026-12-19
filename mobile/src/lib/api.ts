import { COREX_CONFIG } from "./config";

export type CoreXUser = {
  id: string;
  email: string;
  phone?: string;
  full_name: string;
};

export type AuthSessionPayload = {
  session: {
    access_token: string;
    refresh_token: string;
  };
  user: CoreXUser;
};

export async function apiRequest<T>(
  path: string,
  options: RequestInit & { token?: string } = {}
): Promise<T> {
  const { token, headers, ...rest } = options;
  const res = await fetch(`${COREX_CONFIG.apiBaseUrl}${path}`, {
    ...rest,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(headers || {}),
    },
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export const corexAuthApi = {
  login: (identifier: string, password: string) =>
    apiRequest<AuthSessionPayload>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ identifier, password }),
    }),

  signup: (payload: {
    fullName: string;
    email: string;
    phone: string;
    password: string;
    confirmPassword: string;
  }) =>
    apiRequest<{ message?: string; session?: AuthSessionPayload["session"]; user?: CoreXUser }>(
      "/api/auth/signup",
      {
        method: "POST",
        body: JSON.stringify(payload),
      }
    ),

  forgotPassword: (payload: Record<string, unknown>) =>
    apiRequest<{ message?: string; ok?: boolean }>("/api/auth/forgot-password", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
};
