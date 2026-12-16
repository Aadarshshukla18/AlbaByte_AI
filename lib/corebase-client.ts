const DEFAULT_COREBASE_API_URL =
  "https://corebase-backend-git-329625459039.asia-south2.run.app/api/v1";

export function getCoreBaseApiUrl(): string {
  const raw =
    process.env.COREBASE_API_URL ||
    process.env.NEXT_PUBLIC_COREBASE_API_URL ||
    DEFAULT_COREBASE_API_URL;
  const trimmed = raw.replace(/\/$/, "");
  return trimmed.endsWith("/api/v1") ? trimmed : `${trimmed}/api/v1`;
}

export function parseJsonArg(val?: string | Record<string, any>): Record<string, any> | undefined {
  if (val === undefined || val === null || val === "") return undefined;
  if (typeof val === "object") return val;
  try {
    return JSON.parse(val);
  } catch {
    throw new Error(`Invalid JSON in data parameter: ${val}`);
  }
}

export function getCoreBaseToken(config?: any): string {
  const token = config?.configurable?.corebase_token;
  if (!token || typeof token !== "string") {
    throw new Error(
      "CoreBase account not connected. Please login with your CoreBase credentials first."
    );
  }
  return token;
}

export async function corebaseFetch<T = any>(
  token: string,
  path: string,
  options: {
    method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
    params?: Record<string, any>;
    body?: any;
  } = {}
): Promise<T> {
  const baseUrl = getCoreBaseApiUrl();
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${baseUrl}${normalizedPath}`);

  if (options.params) {
    for (const [key, val] of Object.entries(options.params)) {
      if (val !== undefined && val !== null && val !== "") {
        url.searchParams.set(key, String(val));
      }
    }
  }

  const headers: Record<string, string> = {
    Authorization: `Bearer ${token}`,
  };

  let fetchBody: string | undefined;
  if (options.body !== undefined) {
    headers["Content-Type"] = "application/json";
    fetchBody = JSON.stringify(options.body);
  }

  const res = await fetch(url.toString(), {
    method: options.method || "GET",
    headers,
    body: fetchBody,
  });

  const text = await res.text();
  let parsed: any = text;
  try {
    parsed = text ? JSON.parse(text) : {};
  } catch {
    // keep raw text
  }

  if (!res.ok) {
    if (res.status === 401 || res.status === 403) {
      const detail =
        typeof parsed === "object" && parsed?.detail
          ? parsed.detail
          : "Unauthorized";
      throw new Error(
        `CoreBase auth/permission error (${res.status}): ${detail}. Please re-login to CoreBase.`
      );
    }
    const detail =
      typeof parsed === "object" && (parsed?.detail || parsed?.message)
        ? parsed.detail || parsed.message
        : text || `HTTP ${res.status}`;
    throw new Error(`CoreBase API error (${res.status}): ${detail}`);
  }

  return parsed as T;
}

export async function verifyCoreBaseToken(
  token: string
): Promise<{ id: string; email?: string; company_id?: string } | null> {
  if (!token) return null;
  try {
    const me = await corebaseFetch<any>(token, "/auth/me");
    const id = String(me?.id || me?.user_id || "");
    if (!id) return null;
    return {
      id,
      email: me?.email || "",
      company_id: me?.company_id ? String(me.company_id) : "",
    };
  } catch {
    return null;
  }
}

export async function corebaseFetchWithFallback<T = any>(
  token: string,
  attempts: Array<{
    path: string;
    method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
    params?: Record<string, any>;
    body?: any;
  }>
): Promise<T> {
  let lastError: any;
  for (const attempt of attempts) {
    try {
      return await corebaseFetch<T>(token, attempt.path, attempt);
    } catch (err: any) {
      lastError = err;
      // Don't retry auth errors
      if (err?.message?.includes("(401)") || err?.message?.includes("(403)")) {
        throw err;
      }
    }
  }
  throw lastError;
}
