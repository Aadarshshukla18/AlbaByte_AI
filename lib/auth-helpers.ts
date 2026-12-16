import { createClient } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function normalizePhone(raw: string): string | null {
  const cleaned = String(raw || "").replace(/[\s\-().]/g, "");
  if (!cleaned) return null;
  if (cleaned.startsWith("+")) {
    return /^\+[1-9]\d{7,14}$/.test(cleaned) ? cleaned : null;
  }
  if (/^\d{10}$/.test(cleaned)) {
    return `+91${cleaned}`;
  }
  if (/^[1-9]\d{9,14}$/.test(cleaned)) {
    return `+${cleaned}`;
  }
  return null;
}

export async function findAuthUserByPhone(phone: string) {
  const target = normalizePhone(phone);
  if (!target) return null;
  const targetDigits = target.replace(/\D/g, "");

  let page = 1;
  while (page <= 10) {
    const { data, error } = await supabase.auth.admin.listUsers({
      page,
      perPage: 200,
    });
    if (error || !data?.users?.length) break;
    const match = data.users.find((u) => {
      const uPhone = normalizePhone(u.phone || u.user_metadata?.phone || "");
      if (!uPhone) return false;
      return uPhone === target || uPhone.replace(/\D/g, "") === targetDigits;
    });
    if (match) return match;
    if (data.users.length < 200) break;
    page += 1;
  }
  return null;
}

export async function findAuthUserByEmail(email: string) {
  const target = String(email || "").trim().toLowerCase();
  if (!target) return null;

  let page = 1;
  while (page <= 10) {
    const { data, error } = await supabase.auth.admin.listUsers({
      page,
      perPage: 200,
    });
    if (error || !data?.users?.length) break;
    const match = data.users.find(
      (u) => (u.email || "").trim().toLowerCase() === target
    );
    if (match) return match;
    if (data.users.length < 200) break;
    page += 1;
  }
  return null;
}

export function isEmailIdentifier(val: string): boolean {
  return EMAIL_RE.test(String(val || "").trim());
}

export function getAnonSupabase() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } }
  );
}
