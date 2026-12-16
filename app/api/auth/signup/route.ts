import { supabase } from "@/lib/supabase";

export async function POST(req: Request) {
  try {
    const { fullName, email, password } = await req.json();
    const cleanEmail = String(email || "").trim().toLowerCase();
    const cleanName = String(fullName || "").trim();

    if (!cleanEmail || !password) {
      return Response.json(
        { error: "Email and password are required." },
        { status: 400 }
      );
    }

    if (String(password).length < 6) {
      return Response.json(
        { error: "Password must be at least 6 characters." },
        { status: 400 }
      );
    }

    const { data, error } = await supabase.auth.admin.createUser({
      email: cleanEmail,
      password: String(password),
      email_confirm: true,
      user_metadata: {
        full_name: cleanName || cleanEmail.split("@")[0],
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
        full_name:
          data.user?.user_metadata?.full_name || cleanEmail.split("@")[0],
      },
    });
  } catch (err: any) {
    return Response.json(
      { error: err?.message || "Signup failed." },
      { status: 500 }
    );
  }
}
