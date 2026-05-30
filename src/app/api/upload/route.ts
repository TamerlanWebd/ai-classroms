import { NextResponse } from "next/server";
import { writeFile, mkdir } from "fs/promises";
import path from "path";
import { auth } from "@/lib/auth";
import { extractText } from "@/lib/extract-text";

export const runtime = "nodejs";

const MAX_SIZE = 10 * 1024 * 1024; // 10 MB

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  }

  const formData = await req.formData();
  const file = formData.get("file") as File | null;
  if (!file) return NextResponse.json({ error: "NO_FILE" }, { status: 400 });
  if (file.size > MAX_SIZE) {
    return NextResponse.json({ error: "TOO_LARGE" }, { status: 413 });
  }

  const bytes = Buffer.from(await file.arrayBuffer());
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
  const storedName = `${Date.now()}-${safeName}`;

  // Extract text so AI can grade the document (works in-memory, no FS needed).
  const text = await extractText(file.name, bytes);

  let fileUrl: string | null = null;

  // Production (Vercel): use Vercel Blob if a token is configured.
  if (process.env.BLOB_READ_WRITE_TOKEN) {
    try {
      const { put } = await import("@vercel/blob");
      const blob = await put(`uploads/${storedName}`, bytes, {
        access: "public",
        contentType: file.type || undefined,
      });
      fileUrl = blob.url;
    } catch (e) {
      console.error("Vercel Blob upload failed", e);
    }
  } else {
    // Local dev: write to /public/uploads.
    try {
      const uploadDir = path.join(process.cwd(), "public", "uploads");
      await mkdir(uploadDir, { recursive: true });
      await writeFile(path.join(uploadDir, storedName), bytes);
      fileUrl = `/uploads/${storedName}`;
    } catch (e) {
      console.error("Local file write failed", e);
    }
  }

  return NextResponse.json({
    ok: true,
    fileName: file.name,
    fileUrl,
    text,
  });
}
