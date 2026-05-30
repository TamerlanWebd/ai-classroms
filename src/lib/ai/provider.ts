import { GoogleGenerativeAI } from "@google/generative-ai";
import Groq from "groq-sdk";
import { prisma } from "@/lib/prisma";
import { decrypt } from "@/lib/crypto";
import type { AiProvider } from "@prisma/client";

/** Thrown when a teacher has not configured an AI provider key. */
export class NoApiKeyError extends Error {
  constructor() {
    super("NO_API_KEY");
    this.name = "NoApiKeyError";
  }
}

export type ChatMessage = { role: "system" | "user" | "assistant"; content: string };

export interface ResolvedProvider {
  provider: AiProvider;
  apiKey: string;
}

/**
 * Resolve the AI key to use for a given course's teacher.
 * Returns null if the teacher has not configured any provider.
 */
export async function resolveProviderForTeacher(
  teacherId: string,
): Promise<ResolvedProvider | null> {
  const keys = await prisma.apiKey.findMany({ where: { userId: teacherId } });
  if (keys.length === 0) return null;
  // Prefer Gemini if present, else first available.
  const chosen = keys.find((k) => k.provider === "GEMINI") ?? keys[0];
  return {
    provider: chosen.provider,
    apiKey: decrypt(chosen.encryptedKey),
  };
}

/** Resolve provider given a courseId by looking up its teacher. */
export async function resolveProviderForCourse(
  courseId: string,
): Promise<ResolvedProvider | null> {
  const course = await prisma.course.findUnique({
    where: { id: courseId },
    select: { teacherId: true },
  });
  if (!course) return null;
  return resolveProviderForTeacher(course.teacherId);
}

/**
 * Run a chat completion against the resolved provider.
 * `system` is the system prompt; `messages` are the conversation turns.
 */
export async function chatComplete(
  rp: ResolvedProvider,
  system: string,
  messages: ChatMessage[],
  opts: { json?: boolean; temperature?: number } = {},
): Promise<string> {
  if (rp.provider === "GEMINI") {
    return geminiComplete(rp.apiKey, system, messages, opts);
  }
  return groqComplete(rp.apiKey, system, messages, opts);
}

async function geminiComplete(
  apiKey: string,
  system: string,
  messages: ChatMessage[],
  opts: { json?: boolean; temperature?: number },
): Promise<string> {
  const genAI = new GoogleGenerativeAI(apiKey);
  const model = genAI.getGenerativeModel({
    model: "gemini-1.5-flash",
    systemInstruction: system,
    generationConfig: {
      temperature: opts.temperature ?? 0.7,
      responseMimeType: opts.json ? "application/json" : "text/plain",
    },
  });

  // Map our messages to Gemini's history/contents shape.
  const history = messages.slice(0, -1).map((m) => ({
    role: m.role === "assistant" ? ("model" as const) : ("user" as const),
    parts: [{ text: m.content }],
  }));
  const last = messages[messages.length - 1];

  const chat = model.startChat({ history });
  const result = await chat.sendMessage(last.content);
  return result.response.text();
}

async function groqComplete(
  apiKey: string,
  system: string,
  messages: ChatMessage[],
  opts: { json?: boolean; temperature?: number },
): Promise<string> {
  const groq = new Groq({ apiKey });
  const completion = await groq.chat.completions.create({
    model: "llama-3.3-70b-versatile",
    temperature: opts.temperature ?? 0.7,
    response_format: opts.json ? { type: "json_object" } : undefined,
    messages: [
      { role: "system", content: system },
      ...messages.map((m) => ({ role: m.role, content: m.content })),
    ],
  });
  return completion.choices[0]?.message?.content ?? "";
}

/**
 * Streaming chat completion. Yields text chunks as they arrive.
 */
export async function* chatCompleteStream(
  rp: ResolvedProvider,
  system: string,
  messages: ChatMessage[],
  opts: { temperature?: number } = {},
): AsyncGenerator<string> {
  if (rp.provider === "GEMINI") {
    const genAI = new GoogleGenerativeAI(rp.apiKey);
    const model = genAI.getGenerativeModel({
      model: "gemini-1.5-flash",
      systemInstruction: system,
      generationConfig: { temperature: opts.temperature ?? 0.7 },
    });
    const history = messages.slice(0, -1).map((m) => ({
      role: m.role === "assistant" ? ("model" as const) : ("user" as const),
      parts: [{ text: m.content }],
    }));
    const last = messages[messages.length - 1];
    const chat = model.startChat({ history });
    const result = await chat.sendMessageStream(last.content);
    for await (const chunk of result.stream) {
      const text = chunk.text();
      if (text) yield text;
    }
  } else {
    const groq = new Groq({ apiKey: rp.apiKey });
    const stream = await groq.chat.completions.create({
      model: "llama-3.3-70b-versatile",
      temperature: opts.temperature ?? 0.7,
      stream: true,
      messages: [
        { role: "system", content: system },
        ...messages.map((m) => ({ role: m.role, content: m.content })),
      ],
    });
    for await (const chunk of stream) {
      const text = chunk.choices[0]?.delta?.content ?? "";
      if (text) yield text;
    }
  }
}

/** Lightweight key validation by making a tiny request. Returns true if the key works. */
export async function validateKey(
  provider: AiProvider,
  apiKey: string,
): Promise<boolean> {
  try {
    await chatComplete(
      { provider, apiKey },
      "You are a connectivity test.",
      [{ role: "user", content: "Reply with the single word: OK" }],
      { temperature: 0 },
    );
    return true;
  } catch {
    return false;
  }
}

/** Best-effort JSON parse that tolerates markdown code fences. */
export function parseJson<T>(raw: string): T {
  let text = raw.trim();
  if (text.startsWith("```")) {
    text = text.replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/i, "");
  }
  // Find the outermost JSON object/array if there's surrounding prose.
  const firstBrace = text.search(/[[{]/);
  const lastBrace = Math.max(text.lastIndexOf("}"), text.lastIndexOf("]"));
  if (firstBrace >= 0 && lastBrace > firstBrace) {
    text = text.slice(firstBrace, lastBrace + 1);
  }
  return JSON.parse(text) as T;
}
