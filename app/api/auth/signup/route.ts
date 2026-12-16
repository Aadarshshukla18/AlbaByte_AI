import { supabase } from "@/lib/supabase";
import {
  findAuthUserByEmail,
  findAuthUserByPhone,
  isEmailIdentifier,
  normalizePhone,
} from "@/lib/auth-helpers";

export async function POST(req: Request) {
  try {
    const { fullName, email, phone, password, confirmPassword } = await req.json();
    const cleanName = String(fullName || "").trim();
    const cleanEmail = String(email || "").trim().toLowerCase();
    const cleanPhone = normalizePhone(String(phone || ""));

    if (!cleanName || cleanName.length < 2) {
      return Response.json(
        { error: "Please enter your full name." },
        { status: 400 }
      );
    }

    if (!isEmailIdentifier(cleanEmail)) {
      return Response.json(
        { error: "Please enter a valid email address." },
        { status: 400 }
      );
    }

    if (!cleanPhone) {
      return Response.json(
        { error: "Please enter a valid mobile number with country code (e.g. +919876543210)." },
        { status: 400 }
      );
    }

    if (!password || String(password).length < 6) {
      return Response.json(
        { error: "Password must be at least 6 characters." },
        { status: 400 }
      );
    }

    if (confirmPassword !== undefined && password !== confirmPassword) {
      return Response.json(
        { error: "Passwords do not match." },
        { status: 400 }
      );
    }

    const [existingEmail, existingPhone] = await Promise.all([
      findAuthUserByEmail(cleanEmail),
      findAuthUserByPhone(cleanPhone),
    ]);

    if (existingEmail) {
      return Response.json(
        { error: "An account with this email address already exists." },
        { status: 409 }
      );
    }

    if (existingPhone) {
      return Response.json(
        { error: "An account with this mobile number already exists." },
        { status: 409 }
      );
    }

    const { data, error } = await supabase.auth.admin.createUser({
      email: cleanEmail,
      phone: cleanPhone,
      password: String(password),
      email_confirm: true,
      phone_confirm: true,
      user_metadata: {
        full_name: cleanName,
        phone: cleanPhone,
      },
    });

    if (error) {
      return Response.json(
        { error: error.message || "Could not create account." },
        { status: 400 }
      );
    }

    return Response.json({
      user: {
        id: data.user?.id,
        email: data.user?.email,
        phone: data.user?.phone || cleanPhone,
        full_name:
          data.user?.user_metadata?.full_name || cleanName,
      },
    });
  } catch (err: any) {
    return Response.json(
      { error: err?.message || "Signup failed." },
      { status: 500 }
    );
  }
}
