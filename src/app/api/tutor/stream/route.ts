import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  resolveProviderForCourse,
  chatCompleteStream,
  type ChatMessage,
} from "@/lib/ai/provider";
import { buildTutorSystem } from "@/lib/ai/features";
import {
  buildCourseContext,
  withPersonalizedHints,
} from "@/lib/tutor-context";
import { limits } from "@/lib/rate-limit";
import { tutorSchema, localeSchema } from "@/lib/validation";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return new Response("UNAUTHORIZED", { status: 401 });
  }
  const userId = session.user.id;

  const body = await req.json().catch(() => null);
  const courseId = String(body?.courseId ?? "");
  const q = tutorSchema.safeParse(body?.question);
  const loc = localeSchema.parse(body?.locale);
  if (!courseId || !q.success) {
    return new Response("INVALID_INPUT", { status: 400 });
  }
  const question = q.data;

  const rl = limits.tutor(userId);
  if (!rl.ok) return new Response("RATE_LIMITED", { status: 429 });

  // Access check.
  const course = await prisma.course.findFirst({
    where: {
      id: courseId,
      OR: [{ teacherId: userId }, { enrollments: { some: { userId } } }],
    },
    select: { id: true },
  });
  if (!course) return new Response("FORBIDDEN", { status: 403 });

  const rp = await resolveProviderForCourse(courseId);
  if (!rp) return new Response("NO_API_KEY", { status: 402 });

  const base = await buildCourseContext(courseId);
  const context = await withPersonalizedHints(base, courseId, userId);
  const system = buildTutorSystem(context, loc);

  const history = await prisma.tutorMessage.findMany({
    where: { courseId, userId },
    orderBy: { createdAt: "asc" },
    take: 10,
  });
  const messages: ChatMessage[] = [
    ...history.map((h) => ({
      role: h.role as "user" | "assistant",
      content: h.content,
    })),
    { role: "user", content: question },
  ];

  const encoder = new TextEncoder();
  let full = "";

  const stream = new ReadableStream({
    async start(controller) {
      try {
        for await (const chunk of chatCompleteStream(rp, system, messages, {
          temperature: 0.6,
        })) {
          full += chunk;
          controller.enqueue(encoder.encode(chunk));
        }
      } catch (e) {
        console.error("tutor stream", e);
        controller.enqueue(encoder.encode("\n[Ошибка ИИ]"));
      } finally {
        // Persist the exchange after streaming completes.
        try {
          await prisma.tutorMessage.createMany({
            data: [
              { courseId, userId, role: "user", content: question },
              { courseId, userId, role: "assistant", content: full },
            ],
          });
        } catch {
          /* ignore persistence errors */
        }
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-cache",
      "X-Accel-Buffering": "no",
    },
  });
}
