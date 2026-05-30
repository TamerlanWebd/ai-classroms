"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { resolveProviderForCourse } from "@/lib/ai/provider";
import { tutorReply } from "@/lib/ai/features";
import { limits } from "@/lib/rate-limit";
import { tutorSchema, localeSchema, withTimeout } from "@/lib/validation";
import {
  buildCourseContext,
  withPersonalizedHints,
} from "@/lib/tutor-context";

export async function askTutor(
  courseId: string,
  question: string,
  locale: string,
): Promise<{ ok: boolean; answer?: string; error?: string }> {
  const user = await requireUser();
  const parsed = tutorSchema.safeParse(question);
  if (!parsed.success) return { ok: false, error: "EMPTY" };
  const trimmed = parsed.data;
  const loc = localeSchema.parse(locale);

  const rl = limits.tutor(user.id);
  if (!rl.ok) return { ok: false, error: "RATE_LIMITED" };

  // Access check: user must be the teacher or an enrolled student.
  const course = await prisma.course.findFirst({
    where: {
      id: courseId,
      OR: [{ teacherId: user.id }, { enrollments: { some: { userId: user.id } } }],
    },
    select: { id: true },
  });
  if (!course) return { ok: false, error: "FORBIDDEN" };

  const rp = await resolveProviderForCourse(courseId);
  if (!rp) return { ok: false, error: "NO_API_KEY" };

  // Load recent history (last 10 messages) for context.
  const history = await prisma.tutorMessage.findMany({
    where: { courseId, userId: user.id },
    orderBy: { createdAt: "asc" },
    take: 10,
  });

  const baseContext = await buildCourseContext(courseId);
  const context = await withPersonalizedHints(baseContext, courseId, user.id);

  try {
    const answer = await withTimeout(
      tutorReply(rp, {
        courseContext: context,
        history: history.map((h) => ({
          role: h.role as "user" | "assistant",
          content: h.content,
        })),
        question: trimmed,
        locale: loc,
      }),
      45_000,
      "ai-tutor",
    );

    await prisma.tutorMessage.createMany({
      data: [
        { courseId, userId: user.id, role: "user", content: trimmed },
        { courseId, userId: user.id, role: "assistant", content: answer },
      ],
    });
    revalidatePath(`/courses/${courseId}/tutor`);
    return { ok: true, answer };
  } catch (e) {
    console.error("askTutor", e);
    return { ok: false, error: "AI_ERROR" };
  }
}
