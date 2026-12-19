import fs from "fs/promises";
import path from "path";
import { supabase } from "@/lib/supabase";

export const dynamic = "force-dynamic";

type SharedMsg = {
  role: "user" | "assistant";
  text: string;
  timestamp?: number;
};

async function loadSharedChat(id: string) {
  try {
    const { data, error } = await supabase
      .from("corex_shared_chats")
      .select("id, title, messages, scope, revoked, expires_at, created_at")
      .eq("id", id)
      .maybeSingle();
    if (!error && data) return data;
  } catch {}

  try {
    const raw = await fs.readFile(
      path.join(process.cwd(), ".corex-sync", "shares.json"),
      "utf8"
    );
    const list = JSON.parse(raw);
    if (Array.isArray(list)) {
      return list.find((item) => item.id === id) || null;
    }
  } catch {}

  return null;
}

export default async function SharedChatPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const share = await loadSharedChat(id);

  const expired =
    share?.expires_at && new Date(share.expires_at).getTime() <= Date.now();

  if (!share || share.revoked || expired) {
    return (
      <main className="min-h-screen bg-[#060a14] text-slate-100 flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-2xl border border-white/10 bg-[#0d1424] p-6 text-center space-y-3">
          <h1 className="text-xl font-bold text-white">Link Unavailable</h1>
          <p className="text-sm text-slate-400">
            This shared AlbaByte conversation does not exist, has been revoked,
            or has expired.
          </p>
        </div>
      </main>
    );
  }

  const msgs: SharedMsg[] = Array.isArray(share.messages) ? share.messages : [];

  return (
    <main className="min-h-screen bg-[#060a14] text-slate-100 py-10 px-4">
      <div className="max-w-3xl mx-auto space-y-6">
        <header className="rounded-2xl border border-white/10 bg-[#0d1424] p-5 flex items-center justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-wider text-cyan-400 font-semibold">
              AlbaByte • Shared Conversation
            </p>
            <h1 className="text-xl font-bold text-white mt-1">{share.title}</h1>
            <p className="text-xs text-slate-400 mt-1">
              Shared on {new Date(share.created_at).toLocaleDateString()} •{" "}
              {msgs.length} message(s)
            </p>
          </div>
          <a
            href="/dashboard"
            className="px-4 py-2 rounded-xl bg-gradient-to-r from-violet-600 to-cyan-500 text-white text-xs font-semibold shrink-0"
          >
            Open AlbaByte
          </a>
        </header>

        <section className="space-y-4">
          {msgs.map((m, idx) => (
            <div
              key={idx}
              className={`rounded-2xl p-4 border ${
                m.role === "user"
                  ? "bg-indigo-600/20 border-indigo-500/30 ml-8"
                  : "bg-[#0d1424] border-white/10 mr-4"
              }`}
            >
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                {m.role === "user" ? "User" : "AlbaByte"}
              </div>
              <div className="text-sm leading-relaxed text-slate-100 whitespace-pre-wrap">
                {m.text}
              </div>
            </div>
          ))}
        </section>
      </div>
    </main>
  );
}
