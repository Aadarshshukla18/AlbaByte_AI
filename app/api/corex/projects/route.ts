import fs from "fs/promises";
import path from "path";
import mammoth from "mammoth";
import * as XLSX from "xlsx";
import { GoogleGenAI } from "@google/genai";
import { supabase } from "@/lib/supabase";
import {
  extractBearerToken,
  verifyUserToken,
  getCanonicalUserIds,
} from "@/lib/corex/authServer";
import { MODEL_CANDIDATES } from "@/lib/corex/agent";

const LOCAL_SYNC_DIR = path.join(process.cwd(), ".corex-sync");

export type ProjectFileRecord = {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  textContent: string;
  createdAt: number;
};

export type ProjectRecord = {
  id: string;
  name: string;
  description?: string;
  createdAt: number;
  updatedAt: number;
  files: ProjectFileRecord[];
};

type ProjectStorePayload = {
  projects: ProjectRecord[];
  deleted: Record<string, number>;
};

let _genai: GoogleGenAI | null = null;
function getGenAIClient(): GoogleGenAI {
  if (!_genai) {
    _genai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });
  }
  return _genai;
}

async function readLocalProjectStore(userId: string): Promise<ProjectStorePayload | null> {
  try {
    const raw = await fs.readFile(path.join(LOCAL_SYNC_DIR, `${userId}.projects.json`), "utf8");
    const parsed = JSON.parse(raw);
    if (parsed && Array.isArray(parsed.projects)) {
      return {
        projects: parsed.projects,
        deleted: parsed.deleted && typeof parsed.deleted === "object" ? parsed.deleted : {},
      };
    }
  } catch {}
  return null;
}

async function writeLocalProjectStore(userId: string, payload: ProjectStorePayload): Promise<boolean> {
  try {
    await fs.mkdir(LOCAL_SYNC_DIR, { recursive: true });
    await fs.writeFile(
      path.join(LOCAL_SYNC_DIR, `${userId}.projects.json`),
      JSON.stringify(payload),
      "utf8"
    );
    return true;
  } catch {
    return false;
  }
}

function mergeProjectStores(a: ProjectStorePayload, b: ProjectStorePayload): ProjectStorePayload {
  const now = Date.now();
  const cutoff = now - 30 * 24 * 60 * 60 * 1000;
  const deleted: Record<string, number> = {};
  for (const [id, ts] of Object.entries({ ...a.deleted, ...b.deleted })) {
    if (typeof ts === "number" && ts >= cutoff) {
      deleted[id] = Math.max(deleted[id] || 0, ts);
    }
  }

  const byId = new Map<string, ProjectRecord>();
  for (const p of [...a.projects, ...b.projects]) {
    if (!p?.id) continue;
    const existing = byId.get(p.id);
    if (!existing || (p.updatedAt || 0) > (existing.updatedAt || 0)) {
      byId.set(p.id, {
        ...p,
        files: Array.isArray(p.files) ? p.files : [],
      });
    }
  }

  const projects = Array.from(byId.values())
    .filter((p) => {
      const delTs = deleted[p.id];
      return !delTs || (p.updatedAt || 0) > delTs;
    })
    .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));

  return { projects, deleted };
}

async function loadFromDedicatedTables(idsToCheck: string[]): Promise<ProjectStorePayload | null> {
  try {
    const { data: projRows, error: projErr } = await supabase
      .from("corex_projects")
      .select("id, user_id, name, description, created_at, updated_at")
      .in("user_id", idsToCheck)
      .order("updated_at", { ascending: false });
    if (projErr) return null;

    const { data: fileRows, error: fileErr } = await supabase
      .from("corex_project_files")
      .select("id, project_id, name, mime_type, size_bytes, text_content, created_at")
      .in("user_id", idsToCheck)
      .order("created_at", { ascending: false });

    const filesByProject = new Map<string, ProjectFileRecord[]>();
    if (!fileErr && Array.isArray(fileRows)) {
      for (const f of fileRows) {
        const list = filesByProject.get(f.project_id) || [];
        list.push({
          id: f.id,
          name: f.name,
          mimeType: f.mime_type || "application/octet-stream",
          sizeBytes: Number(f.size_bytes || 0),
          textContent: f.text_content || "",
          createdAt: f.created_at ? new Date(f.created_at).getTime() : Date.now(),
        });
        filesByProject.set(f.project_id, list);
      }
    }

    return {
      projects: (projRows || []).map((p: any) => ({
        id: p.id,
        name: p.name,
        description: p.description || "",
        createdAt: p.created_at ? new Date(p.created_at).getTime() : Date.now(),
        updatedAt: p.updated_at ? new Date(p.updated_at).getTime() : Date.now(),
        files: filesByProject.get(p.id) || [],
      })),
      deleted: {},
    };
  } catch {
    return null;
  }
}

async function loadProjectStore(primaryId: string, legacyId: string | null): Promise<ProjectStorePayload> {
  const idsToCheck = legacyId ? [primaryId, legacyId] : [primaryId];
  let merged: ProjectStorePayload = { projects: [], deleted: {} };

  const tableStore = await loadFromDedicatedTables(idsToCheck);
  if (tableStore) {
    merged = mergeProjectStores(merged, tableStore);
  }

  try {
    const { data, error } = await supabase
      .from("chat_messages")
      .select("id, user_id, message, created_at")
      .in("user_id", idsToCheck)
      .eq("role", "project_store")
      .order("created_at", { ascending: false });
    if (!error && Array.isArray(data)) {
      for (const row of data) {
        try {
          const parsed = JSON.parse(row.message || "{}");
          if (parsed && Array.isArray(parsed.projects)) {
            merged = mergeProjectStores(merged, {
              projects: parsed.projects,
              deleted: parsed.deleted || {},
            });
          }
        } catch {}
      }
    }
  } catch {}

  const localPrimary = await readLocalProjectStore(primaryId);
  if (localPrimary) merged = mergeProjectStores(merged, localPrimary);
  if (legacyId) {
    const localLegacy = await readLocalProjectStore(legacyId);
    if (localLegacy) merged = mergeProjectStores(merged, localLegacy);
  }

  return merged;
}

async function saveProjectStore(
  primaryId: string,
  legacyId: string | null,
  payload: ProjectStorePayload
): Promise<boolean> {
  const idsToCheck = legacyId ? [primaryId, legacyId] : [primaryId];
  let supabaseOk = false;

  // Dual-persist to chat_messages (role = 'project_store') so it always works cleanly
  try {
    await supabase
      .from("chat_messages")
      .delete()
      .in("user_id", idsToCheck)
      .eq("role", "project_store");

    const { error } = await supabase.from("chat_messages").insert([
      {
        user_id: primaryId,
        role: "project_store",
        message: JSON.stringify(payload),
      },
    ]);
    supabaseOk = !error;
  } catch {}

  // Also sync to dedicated tables if they exist
  try {
    const { error: checkErr } = await supabase.from("corex_projects").select("id").limit(1);
    if (!checkErr) {
      await supabase.from("corex_projects").delete().in("user_id", idsToCheck);
      if (payload.projects.length > 0) {
        await supabase.from("corex_projects").insert(
          payload.projects.map((p) => ({
            id: p.id,
            user_id: primaryId,
            name: p.name,
            description: p.description || "",
            created_at: new Date(p.createdAt || Date.now()).toISOString(),
            updated_at: new Date(p.updatedAt || Date.now()).toISOString(),
          }))
        );
        const allFiles = payload.projects.flatMap((p) =>
          (p.files || []).map((f) => ({
            id: f.id,
            project_id: p.id,
            user_id: primaryId,
            name: f.name,
            mime_type: f.mimeType || "application/octet-stream",
            size_bytes: f.sizeBytes || 0,
            text_content: f.textContent || "",
            created_at: new Date(f.createdAt || Date.now()).toISOString(),
          }))
        );
        if (allFiles.length > 0) {
          await supabase.from("corex_project_files").insert(allFiles);
        }
      }
      supabaseOk = true;
    }
  } catch {}

  const localOk = await writeLocalProjectStore(primaryId, payload);
  return supabaseOk || localOk;
}

async function extractProjectFileText(file: {
  name: string;
  mimeType: string;
  data?: string;
  textContent?: string;
}): Promise<string> {
  if (file.textContent && file.textContent.trim()) {
    return file.textContent.trim().slice(0, 28000);
  }
  if (!file.data) return "";
  const fname = file.name || "file";
  const mime = file.mimeType || "application/octet-stream";

  if (/\.xlsx?$/i.test(fname) || mime.includes("spreadsheet") || mime.includes("ms-excel")) {
    try {
      const buf = Buffer.from(file.data, "base64");
      const wb = XLSX.read(buf, { type: "buffer" });
      return wb.SheetNames.map((sheetName) => {
        const csv = XLSX.utils.sheet_to_csv(wb.Sheets[sheetName], { blankrows: false }).trim();
        return `### Sheet: ${sheetName}\n${csv || "(empty)"}`;
      })
        .join("\n\n")
        .slice(0, 28000);
    } catch {
      return "";
    }
  }

  if (/\.docx$/i.test(fname) || mime.includes("wordprocessingml")) {
    try {
      const buf = Buffer.from(file.data, "base64");
      const parsed = await mammoth.extractRawText({ buffer: buf });
      return (parsed?.value || "").trim().slice(0, 28000);
    } catch {
      return "";
    }
  }

  if (mime.startsWith("image/") || mime === "application/pdf" || /\.pdf$/i.test(fname)) {
    for (const modelName of MODEL_CANDIDATES) {
      try {
        const res = await getGenAIClient().models.generateContent({
          model: modelName,
          contents: [
            {
              role: "user",
              parts: [
                { inlineData: { mimeType: mime, data: file.data } },
                {
                  text: "Extract all key text, headings, requirements, entities, numbers, and summary from this project file concisely and accurately.",
                },
              ],
            },
          ],
        });
        const text = String(res?.text || "").trim();
        if (text) return text.slice(0, 28000);
      } catch {}
    }
  }

  return "";
}

export async function GET(req: Request) {
  try {
    const token = extractBearerToken(req);
    const verified = await verifyUserToken(token);
    if (!verified || !verified.id) {
      return Response.json({ projects: [], synced: false }, { status: token ? 401 : 200 });
    }
    const { primaryId, legacyId } = getCanonicalUserIds(verified);
    const store = await loadProjectStore(primaryId, legacyId);
    return Response.json({
      projects: store.projects,
      deleted: store.deleted,
      synced: true,
    });
  } catch {
    return Response.json({ projects: [], synced: false });
  }
}

export async function POST(req: Request) {
  try {
    const token = extractBearerToken(req);
    const verified = await verifyUserToken(token);
    if (!verified || !verified.id) {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }
    const { primaryId, legacyId } = getCanonicalUserIds(verified);
    const body = await req.json();
    const action = String(body?.action || "sync");
    const store = await loadProjectStore(primaryId, legacyId);
    const now = Date.now();

    if (action === "create") {
      const name = String(body?.name || "").trim().slice(0, 80);
      if (!name) {
        return Response.json({ error: "Project name is required" }, { status: 400 });
      }
      const id =
        String(body?.id || "").trim() ||
        `proj-${now}-${Math.random().toString(36).slice(2, 7)}`;
      const project: ProjectRecord = {
        id,
        name,
        description: String(body?.description || "").trim().slice(0, 300),
        createdAt: now,
        updatedAt: now,
        files: [],
      };
      const next: ProjectStorePayload = {
        projects: [project, ...store.projects.filter((p) => p.id !== id)],
        deleted: store.deleted,
      };
      await saveProjectStore(primaryId, legacyId, next);
      return Response.json({ project, projects: next.projects, synced: true });
    }

    if (action === "rename") {
      const projectId = String(body?.projectId || "").trim();
      const name = String(body?.name || "").trim().slice(0, 80);
      if (!projectId || !name) {
        return Response.json({ error: "projectId and name are required" }, { status: 400 });
      }
      const next: ProjectStorePayload = {
        projects: store.projects.map((p) =>
          p.id === projectId ? { ...p, name, updatedAt: now } : p
        ),
        deleted: store.deleted,
      };
      await saveProjectStore(primaryId, legacyId, next);
      return Response.json({ projects: next.projects, synced: true });
    }

    if (action === "delete") {
      const projectId = String(body?.projectId || "").trim();
      if (!projectId) {
        return Response.json({ error: "projectId is required" }, { status: 400 });
      }
      const next: ProjectStorePayload = {
        projects: store.projects.filter((p) => p.id !== projectId),
        deleted: { ...store.deleted, [projectId]: now },
      };
      await saveProjectStore(primaryId, legacyId, next);
      return Response.json({ projects: next.projects, deleted: next.deleted, synced: true });
    }

    if (action === "add_file") {
      const projectId = String(body?.projectId || "").trim();
      const file = body?.file;
      if (!projectId || !file?.name) {
        return Response.json({ error: "projectId and file are required" }, { status: 400 });
      }
      const extractedText = await extractProjectFileText(file);
      const fileRecord: ProjectFileRecord = {
        id: String(file.id || `pfile-${now}-${Math.random().toString(36).slice(2, 7)}`),
        name: String(file.name).slice(0, 160),
        mimeType: String(file.mimeType || "application/octet-stream"),
        sizeBytes: Number(file.sizeBytes || 0),
        textContent: extractedText || `[Uploaded file: ${file.name}]`,
        createdAt: now,
      };
      const next: ProjectStorePayload = {
        projects: store.projects.map((p) =>
          p.id === projectId
            ? {
                ...p,
                updatedAt: now,
                files: [fileRecord, ...(p.files || []).filter((f) => f.id !== fileRecord.id)].slice(0, 25),
              }
            : p
        ),
        deleted: store.deleted,
      };
      await saveProjectStore(primaryId, legacyId, next);
      return Response.json({ file: fileRecord, projects: next.projects, synced: true });
    }

    if (action === "remove_file") {
      const projectId = String(body?.projectId || "").trim();
      const fileId = String(body?.fileId || "").trim();
      if (!projectId || !fileId) {
        return Response.json({ error: "projectId and fileId are required" }, { status: 400 });
      }
      const next: ProjectStorePayload = {
        projects: store.projects.map((p) =>
          p.id === projectId
            ? {
                ...p,
                updatedAt: now,
                files: (p.files || []).filter((f) => f.id !== fileId),
              }
            : p
        ),
        deleted: store.deleted,
      };
      await saveProjectStore(primaryId, legacyId, next);
      return Response.json({ projects: next.projects, synced: true });
    }

    // Default: full merge sync
    const incomingProjects: ProjectRecord[] = Array.isArray(body?.projects) ? body.projects : [];
    const incomingDeleted =
      body?.deleted && typeof body.deleted === "object" ? body.deleted : {};
    const merged = mergeProjectStores(store, {
      projects: incomingProjects,
      deleted: incomingDeleted,
    });
    await saveProjectStore(primaryId, legacyId, merged);
    return Response.json({ projects: merged.projects, deleted: merged.deleted, synced: true });
  } catch (err: any) {
    return Response.json({ error: err?.message || "Project operation failed" }, { status: 500 });
  }
}
