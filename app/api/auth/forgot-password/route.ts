import crypto from "crypto";
import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import {
  findAuthUserByPhone,
  getAnonSupabase,
  isEmailIdentifier,
  normalizePhone,
} from "@/lib/auth-helpers";

const OTP_TTL_MS = 10 * 60 * 1000;
const OTP_COOLDOWN_MS = 45 * 1000;
const OTP_MAX_WINDOW_MS = 15 * 60 * 1000;
const OTP_MAX_SENDS_PER_WINDOW = 4;
const OTP_MAX_VERIFY_ATTEMPTS = 5;

function phoneToUuid(phone: string): string {
  const hash = crypto.createHash("sha256").update(`corex-otp:${phone}`).digest("hex");
  return `${hash.slice(0, 8)}-${hash.slice(8, 12)}-4${hash.slice(13, 16)}-a${hash.slice(17, 20)}-${hash.slice(20, 32)}`;
}

function hashOtp(otp: string, salt: string): string {
  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY || "corex-otp-fallback";
  return crypto
    .createHmac("sha256", secret)
    .update(`${salt}:${otp}`)
    .digest("hex");
}

function safeEqualHex(a: string, b: string): boolean {
  if (!a || !b || a.length !== b.length) return false;
  return crypto.timingSafeEqual(Buffer.from(a, "hex"), Buffer.from(b, "hex"));
}

async function sendSmsOtp(phone: string, otp: string): Promise<{ sent: boolean; provider: string }> {
  const sid = process.env.TWILIO_ACCOUNT_SID;
  const token = process.env.TWILIO_AUTH_TOKEN;
  const from = process.env.TWILIO_FROM_NUMBER;

  if (sid && token && from) {
    try {
      const body = new URLSearchParams({
        To: phone,
        From: from,
        Body: `Your AlbaByte password reset OTP is ${otp}. It expires in 10 minutes. Do not share this code.`,
      });
      const res = await fetch(
        `https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`,
        {
          method: "POST",
          headers: {
            Authorization: `Basic ${Buffer.from(`${sid}:${token}`).toString("base64")}`,
            "Content-Type": "application/x-www-form-urlencoded",
          },
          body: body.toString(),
        }
      );
      if (res.ok) return { sent: true, provider: "twilio" };
    } catch {}
  }

  const webhook = process.env.SMS_WEBHOOK_URL;
  if (webhook) {
    try {
      const res = await fetch(webhook, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          to: phone,
          message: `Your AlbaByte password reset OTP is ${otp}. Valid for 10 minutes.`,
        }),
      });
      if (res.ok) return { sent: true, provider: "webhook" };
    } catch {}
  }

  return { sent: false, provider: "none" };
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const mode = String(body?.mode || "");

    // 1. EMAIL PASSWORD RESET LINK
    if (mode === "email") {
      const email = String(body?.email || "").trim().toLowerCase();
      if (!isEmailIdentifier(email)) {
        return NextResponse.json(
          { error: "Please enter a valid email address." },
          { status: 400 }
        );
      }

      const origin =
        req.headers.get("origin") ||
        process.env.NEXT_PUBLIC_SITE_URL ||
        "https://albabyte-kappa.vercel.app";

      const anon = getAnonSupabase();
      const { error: resetErr } = await anon.auth.resetPasswordForEmail(email, {
        redirectTo: `${origin}/reset-password`,
      });

      if (resetErr) {
        const msg = String(resetErr.message || "");
        if (/rate\s*limit/i.test(msg)) {
          return NextResponse.json(
            {
              error:
                "Too many reset emails requested. Please wait a few minutes and try again.",
            },
            { status: 429 }
          );
        }
        return NextResponse.json(
          { error: msg || "Unable to send password reset email right now." },
          { status: 400 }
        );
      }

      return NextResponse.json({
        ok: true,
        message:
          "Password reset link sent! Please check your email inbox (and Spam/Promotions folder).",
      });
    }

    // 2. MOBILE OTP SEND
    if (mode === "mobile_send") {
      const phone = normalizePhone(String(body?.phone || ""));
      if (!phone) {
        return NextResponse.json(
          { error: "Please enter a valid mobile number with country code (e.g. +919876543210)." },
          { status: 400 }
        );
      }

      const otpUserId = phoneToUuid(phone);
      const now = Date.now();

      const { data: existingRows } = await supabase
        .from("chat_messages")
        .select("id, message")
        .eq("user_id", otpUserId)
        .eq("role", "otp_reset")
        .order("created_at", { ascending: false })
        .limit(1);

      let prevRecord: any = null;
      if (existingRows?.[0]?.message) {
        try {
          prevRecord = JSON.parse(existingRows[0].message);
        } catch {}
      }

      if (prevRecord) {
        if (prevRecord.lastSentAt && now - prevRecord.lastSentAt < OTP_COOLDOWN_MS) {
          const waitSec = Math.ceil((OTP_COOLDOWN_MS - (now - prevRecord.lastSentAt)) / 1000);
          return NextResponse.json(
            { error: `Please wait ${waitSec}s before requesting another OTP.` },
            { status: 429 }
          );
        }
        const recentSends: number[] = Array.isArray(prevRecord.sendTimestamps)
          ? prevRecord.sendTimestamps.filter((ts: number) => now - ts < OTP_MAX_WINDOW_MS)
          : [];
        if (recentSends.length >= OTP_MAX_SENDS_PER_WINDOW) {
          return NextResponse.json(
            { error: "Too many OTP requests. Please try again in 15 minutes." },
            { status: 429 }
          );
        }
      }

      const matchedUser = await findAuthUserByPhone(phone);
      const smsConfigured = Boolean(
        (process.env.TWILIO_ACCOUNT_SID &&
          process.env.TWILIO_AUTH_TOKEN &&
          process.env.TWILIO_FROM_NUMBER) ||
          process.env.SMS_WEBHOOK_URL
      );

      // Try Supabase Phone OTP if no custom SMS gateway is configured
      let supabaseOtpSent = false;
      if (!smsConfigured && matchedUser) {
        const anon = getAnonSupabase();
        const { error: otpErr } = await anon.auth.signInWithOtp({
          phone,
          options: { shouldCreateUser: false },
        });
        if (!otpErr) supabaseOtpSent = true;
      }

      if (!smsConfigured && !supabaseOtpSent) {
        // Fallback: if this mobile number is linked to an account with an email, send a reset link there!
        if (matchedUser?.email) {
          const origin =
            req.headers.get("origin") ||
            process.env.NEXT_PUBLIC_SITE_URL ||
            "https://albabyte-kappa.vercel.app";
          const anon = getAnonSupabase();
          const { error: fallbackErr } = await anon.auth.resetPasswordForEmail(
            matchedUser.email,
            { redirectTo: `${origin}/reset-password` }
          );

          if (!fallbackErr) {
            const [localPart, domainPart] = matchedUser.email.split("@");
            const maskedEmail =
              localPart && domainPart
                ? `${localPart.slice(0, 2)}***@${domainPart}`
                : "your registered email";
            return NextResponse.json({
              ok: true,
              channel: "email_fallback",
              maskedEmail,
              message: `SMS OTP is not enabled yet, so we sent a password reset link to your linked email (${maskedEmail}). Please check your inbox or spam folder.`,
            });
          }

          if (/rate\s*limit/i.test(String(fallbackErr.message || ""))) {
            return NextResponse.json(
              {
                error:
                  "Too many reset requests. Please wait a few minutes and try again.",
              },
              { status: 429 }
            );
          }
        }

        return NextResponse.json(
          {
            error: matchedUser
              ? "SMS OTP delivery is not configured on the server yet. Please use Reset via Email."
              : "No account was found for this mobile number. Please check the number (include country code like +91) or use Reset via Email.",
            requiresSmsConfig: Boolean(matchedUser),
          },
          { status: matchedUser ? 503 : 404 }
        );
      }

      if (matchedUser && smsConfigured) {
        const otp = String(crypto.randomInt(100000, 1000000));
        const salt = crypto.randomBytes(16).toString("hex");
        const otpHash = hashOtp(otp, salt);

        const prevTimestamps: number[] = Array.isArray(prevRecord?.sendTimestamps)
          ? prevRecord.sendTimestamps.filter((ts: number) => now - ts < OTP_MAX_WINDOW_MS)
          : [];

        const recordPayload = JSON.stringify({
          hash: otpHash,
          salt,
          expiresAt: now + OTP_TTL_MS,
          attempts: 0,
          lastSentAt: now,
          sendTimestamps: [...prevTimestamps, now],
          channel: "custom_sms",
        });

        await supabase
          .from("chat_messages")
          .delete()
          .eq("user_id", otpUserId)
          .eq("role", "otp_reset");

        await supabase.from("chat_messages").insert([
          {
            user_id: otpUserId,
            role: "otp_reset",
            message: recordPayload,
          },
        ]);

        await sendSmsOtp(phone, otp);
      }

      return NextResponse.json({
        ok: true,
        channel: smsConfigured ? "custom_sms" : "supabase_sms",
        message:
          "If an account is registered with that mobile number, an OTP has been sent.",
      });
    }

    // 3. MOBILE OTP VERIFY + RESET PASSWORD
    if (mode === "mobile_verify") {
      const phone = normalizePhone(String(body?.phone || ""));
      const otp = String(body?.otp || "").trim();
      const newPassword = String(body?.newPassword || "");
      const confirmPassword = String(body?.confirmPassword || "");

      if (!phone) {
        return NextResponse.json(
          { error: "Please enter a valid mobile number." },
          { status: 400 }
        );
      }
      if (!/^\d{6}$/.test(otp)) {
        return NextResponse.json(
          { error: "Please enter the 6-digit OTP." },
          { status: 400 }
        );
      }
      if (newPassword.length < 6) {
        return NextResponse.json(
          { error: "New password must be at least 6 characters." },
          { status: 400 }
        );
      }
      if (newPassword !== confirmPassword) {
        return NextResponse.json(
          { error: "Passwords do not match." },
          { status: 400 }
        );
      }

      const matchedUser = await findAuthUserByPhone(phone);
      const otpUserId = phoneToUuid(phone);

      const { data: rows } = await supabase
        .from("chat_messages")
        .select("id, message")
        .eq("user_id", otpUserId)
        .eq("role", "otp_reset")
        .order("created_at", { ascending: false })
        .limit(1);

      if (rows?.[0]?.message) {
        let rec: any = null;
        try {
          rec = JSON.parse(rows[0].message);
        } catch {}

        if (!rec || Date.now() > Number(rec.expiresAt || 0)) {
          await supabase
            .from("chat_messages")
            .delete()
            .eq("user_id", otpUserId)
            .eq("role", "otp_reset");
          return NextResponse.json(
            { error: "OTP is invalid or has expired." },
            { status: 400 }
          );
        }

        if (Number(rec.attempts || 0) >= OTP_MAX_VERIFY_ATTEMPTS) {
          return NextResponse.json(
            { error: "Too many failed attempts. Please request a new OTP." },
            { status: 429 }
          );
        }

        const candidateHash = hashOtp(otp, String(rec.salt || ""));
        if (!safeEqualHex(candidateHash, String(rec.hash || "")) || !matchedUser) {
          await supabase
            .from("chat_messages")
            .update({
              message: JSON.stringify({
                ...rec,
                attempts: Number(rec.attempts || 0) + 1,
              }),
            })
            .eq("id", rows[0].id);

          return NextResponse.json(
            { error: "OTP is invalid or has expired." },
            { status: 400 }
          );
        }

        const { error: updErr } = await supabase.auth.admin.updateUserById(
          matchedUser.id,
          { password: newPassword }
        );
        if (updErr) {
          return NextResponse.json(
            { error: "Could not reset password. Please try again." },
            { status: 500 }
          );
        }

        await supabase
          .from("chat_messages")
          .delete()
          .eq("user_id", otpUserId)
          .eq("role", "otp_reset");

        return NextResponse.json({
          ok: true,
          message: "Password updated successfully. You can now sign in.",
        });
      }

      // Fallback: verify Supabase native SMS OTP if configured
      const anon = getAnonSupabase();
      const { data: verifyData, error: verifyErr } = await anon.auth.verifyOtp({
        phone,
        token: otp,
        type: "sms",
      });

      if (verifyErr || !verifyData.user) {
        return NextResponse.json(
          { error: "OTP is invalid or has expired." },
          { status: 400 }
        );
      }

      const { error: updErr } = await supabase.auth.admin.updateUserById(
        verifyData.user.id,
        { password: newPassword }
      );
      if (updErr) {
        return NextResponse.json(
          { error: "Could not reset password. Please try again." },
          { status: 500 }
        );
      }

      return NextResponse.json({
        ok: true,
        message: "Password updated successfully. You can now sign in.",
      });
    }

    return NextResponse.json({ error: "Invalid request mode." }, { status: 400 });
  } catch {
    return NextResponse.json(
      { error: "Password recovery failed. Please try again." },
      { status: 500 }
    );
  }
}
