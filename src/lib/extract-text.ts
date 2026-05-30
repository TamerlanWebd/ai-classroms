/**
 * Server-side text extraction from uploaded documents, so AI can grade them.
 * Supported: txt, md, csv, json (native), docx (mammoth), pdf (pdf-parse).
 */

const MAX_CHARS = 25_000;

export async function extractText(
  fileName: string,
  buffer: Buffer,
): Promise<string> {
  const ext = fileName.split(".").pop()?.toLowerCase() ?? "";

  try {
    if (["txt", "md", "csv", "json", "rtf"].includes(ext)) {
      return buffer.toString("utf8").slice(0, MAX_CHARS);
    }

    if (ext === "docx") {
      const mammoth = await import("mammoth");
      const result = await mammoth.extractRawText({ buffer });
      return result.value.slice(0, MAX_CHARS);
    }

    if (ext === "pdf") {
      const { PDFParse } = await import("pdf-parse");
      const parser = new PDFParse({ data: new Uint8Array(buffer) });
      const result = await parser.getText();
      return (result.text ?? "").slice(0, MAX_CHARS);
    }
  } catch (e) {
    console.error("extractText failed for", fileName, e);
    return "";
  }

  return ""; // unsupported type (e.g. image, zip)
}

export function isExtractable(fileName: string): boolean {
  const ext = fileName.split(".").pop()?.toLowerCase() ?? "";
  return ["txt", "md", "csv", "json", "rtf", "docx", "pdf"].includes(ext);
}
