import { getCoreBaseApiUrl } from "@/lib/corebase-client";

export async function POST(req: Request) {
  try {
    const { username, email, password } = await req.json();
    const loginId = (username || email || "").trim();

    if (!loginId || !password) {
      return Response.json(
        { error: "Email/username and password are required." },
        { status: 400 }
      );
    }

    const baseUrl = getCoreBaseApiUrl();
    const attemptLogin = async (userVal: string) => {
      const formData = new URLSearchParams();
      formData.append("username", userVal);
      formData.append("password", password);
      const res = await fetch(`${baseUrl}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: formData.toString(),
      });
      const data = await res.json().catch(() => ({}));
      return { res, data };
    };

    let { res, data } = await attemptLogin(loginId);
    if (!res.ok && loginId !== loginId.toLowerCase()) {
      const lowerAttempt = await attemptLogin(loginId.toLowerCase());
      if (lowerAttempt.res.ok) {
        res = lowerAttempt.res;
        data = lowerAttempt.data;
      }
    }

    if (!res.ok || !data?.access_token) {
      return Response.json(
        { error: data?.detail || data?.message || "Invalid CoreBase credentials." },
        { status: res.status || 401 }
      );
    }

    return Response.json({
      access_token: data.access_token,
      user: {
        id: String(data.user_id || ""),
        full_name: data.full_name || loginId.split("@")[0],
        email: loginId,
        role: data.role || "",
        department: data.department || "",
        company_id: data.company_id || "",
        company_type: data.company_type || "",
        is_superuser: !!data.is_superuser,
      },
    });
  } catch (err: any) {
    return Response.json(
      { error: err?.message || "CoreBase login failed." },
      { status: 500 }
    );
  }
}
