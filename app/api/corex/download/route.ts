import { NextResponse } from "next/server";

export async function POST(req: Request) {
  try {
    const contentType = req.headers.get("content-type") || "";
    let filename = "corex-file";
    let mimeType = "application/octet-stream";
    let base64 = "";

    if (contentType.includes("application/json")) {
      const body = await req.json();
      filename = String(body?.filename || "corex-file");
      mimeType = String(body?.mimeType || "application/octet-stream");
      base64 = String(body?.base64 || "");
    } else {
      const form = await req.formData();
      filename = String(form.get("filename") || "corex-file");
      mimeType = String(form.get("mimeType") || "application/octet-stream");
      base64 = String(form.get("base64") || "");
    }

    const safeName = filename.replace(/[\\/:*?"<>|\r\n]+/g, "-").trim() || "corex-file";
    if (!base64) {
      return NextResponse.json({ error: "Missing file payload." }, { status: 400 });
    }

    const buffer = Buffer.from(base64, "base64");
    return new NextResponse(buffer, {
      status: 200,
      headers: {
        "Content-Type": mimeType,
        "Content-Disposition": `attachment; filename="${safeName}"; filename*=UTF-8''${encodeURIComponent(safeName)}`,
        "Content-Length": String(buffer.length),
        "Cache-Control": "no-store",
      },
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Download failed." },
      { status: 500 }
    );
  }
}
