import crypto from "crypto";
import { supabase } from "@/lib/supabase";
import { verifyCoreBaseToken } from "@/lib/corebase-client";

export function isUuid(val: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(val);
}

export function toUserUuid(rawId: string): string {
  if (isUuid(rawId)) return rawId;
  const hash = crypto.createHash("sha256").update(`corex:${rawId}`).digest("hex");
  return `${hash.slice(0, 8)}-${hash.slice(8, 12)}-4${hash.slice(13, 16)}-a${hash.slice(17, 20)}-${hash.slice(20, 32)}`;
}

export function extractBearerToken(req: Request): string {
  const auth = req.headers.get("authorization") || "";
  return auth.toLowerCase().startsWith("bearer ") ? auth.slice(7).trim() : "";
}

export async function verifyUserToken(token: string): Promise<{ id: string; email?: string } | null> {
  if (!token) return null;
  try {
    const { data, error } = await supabase.auth.getUser(token);
    if (!error && data?.user?.id) {
      return { id: data.user.id, email: data.user.email };
    }
  } catch {}
  try {
    const verified = await verifyCoreBaseToken(token);
    if (verified && verified.id) {
      return { id: String(verified.id), email: verified.email };
    }
  } catch {}
  return null;
}

export function getCanonicalUserIds(verified: { id: string; email?: string }): {
  primaryId: string;
  legacyId: string | null;
} {
  const email = verified.email?.trim().toLowerCase();
  const primaryId = toUserUuid(email ? `email:${email}` : verified.id);
  const legacyId = toUserUuid(verified.id);
  return {
    primaryId,
    legacyId: legacyId !== primaryId ? legacyId : null,
  };
}
