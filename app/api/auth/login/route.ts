import { NextResponse } from "next/server";
import {
  findAuthUserByPhone,
  getAnonSupabase,
  isEmailIdentifier,
  normalizePhone,
} from "@/lib/auth-helpers";

export async function POST(req: Request) {
  try {
    const { identifier, password } = await req.json();
    const rawId = String(identifier || "").trim();

    if (!rawId || !password) {
      return NextResponse.json(
        { error: "Please enter your email or mobile number and password." },
        { status: 400 }
      );
    }

    const anon = getAnonSupabase();

    if (isEmailIdentifier(rawId)) {
      const { data, error } = await anon.auth.signInWithPassword({
        email: rawId.toLowerCase(),
        password: String(password),
      });

      if (error || !data.session || !data.user) {
        return NextResponse.json(
          { error: "Invalid credentials." },
          { status: 401 }
        );
      }

      return NextResponse.json({
        session: {
          access_token: data.session.access_token,
          refresh_token: data.session.refresh_token,
        },
        user: {
          id: data.user.id,
          email: data.user.email,
          phone: data.user.phone || data.user.user_metadata?.phone || "",
          full_name:
            data.user.user_metadata?.full_name ||
            data.user.email?.split("@")[0] ||
            "User",
        },
      });
    }

    const phone = normalizePhone(rawId);
    if (!phone) {
      return NextResponse.json(
        { error: "Enter a valid email address or mobile number (with country code)." },
        { status: 400 }
      );
    }

    // Try native Supabase phone sign-in first, then fallback to email linked to that phone
    let signInData = await anon.auth.signInWithPassword({
      phone,
      password: String(password),
    });

    if (signInData.error || !signInData.data.session) {
      const matchedUser = await findAuthUserByPhone(phone);
      if (matchedUser?.email) {
        signInData = await anon.auth.signInWithPassword({
          email: matchedUser.email,
          password: String(password),
        });
      }
    }

    if (signInData.error || !signInData.data.session || !signInData.data.user) {
      return NextResponse.json(
        { error: "Invalid credentials." },
        { status: 401 }
      );
    }

    const u = signInData.data.user;
    return NextResponse.json({
      session: {
        access_token: signInData.data.session.access_token,
        refresh_token: signInData.data.session.refresh_token,
      },
      user: {
        id: u.id,
        email: u.email,
        phone: u.phone || u.user_metadata?.phone || phone,
        full_name:
          u.user_metadata?.full_name || u.email?.split("@")[0] || "User",
      },
    });
  } catch {
    return NextResponse.json(
      { error: "Unable to sign in right now. Please try again." },
      { status: 500 }
    );
  }
}
