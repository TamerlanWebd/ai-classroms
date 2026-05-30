"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireUser, requireTeacher } from "@/lib/session";
import { resolveProviderForTeacher } from "@/lib/ai/provider";
import { generateQuiz } from "@/lib/ai/features";
import { limits } from "@/lib/rate-limit";
import { quizGenSchema, localeSchema, withTimeout } from "@/lib/validation";

/** AI: generate a quiz from a material and save it. */
export async function generateQuizFromMaterial(
  courseId: string,
  materialId: string,
  count: number,
  locale: string,
): Promise<{ ok: boolean; quizId?: string; error?: string }> {
  const user = await requireTeacher();

  const input = quizGenSchema.safeParse({ materialId, count });
  if (!input.success) return { ok: false, error: "INVALID_INPUT" };
  const loc = localeSchema.parse(locale);

  const rl = limits.ai(user.id);
  if (!rl.ok) return { ok: false, error: "RATE_LIMITED" };

  const course = await prisma.course.findUnique({ where: { id: courseId } });
  if (!course || course.teacherId !== user.id) return { ok: false, error: "FORBIDDEN" };

  const material = await prisma.material.findUnique({ where: { id: materialId } });
  if (!material || material.courseId !== courseId) return { ok: false, error: "NOT_FOUND" };

  const rp = await resolveProviderForTeacher(course.teacherId);
  if (!rp) return { ok: false, error: "NO_API_KEY" };

  try {
    const quiz = await withTimeout(
      generateQuiz(rp, {
        sourceText: `${material.title}\n\n${material.content}`,
        count: input.data.count,
        locale: loc,
      }),
      60_000,
      "ai-quiz",
    );
    const created = await prisma.quiz.create({
      data: {
        courseId,
        title: quiz.title,
        aiGenerated: true,
        questions: {
          create: quiz.questions.map((q, i) => ({
            text: q.text,
            options: JSON.stringify(q.options),
            correctIndex: q.correctIndex,
            explanation: q.explanation,
            order: i,
          })),
        },
      },
    });
    revalidatePath(`/courses/${courseId}`);
    return { ok: true, quizId: created.id };
  } catch (e) {
    console.error("generateQuizFromMaterial", e);
    return { ok: false, error: "AI_ERROR" };
  }
}

/** Student submits quiz answers; auto-graded. */
export async function submitQuizAttempt(
  quizId: string,
  answers: Record<string, number>,
): Promise<{ ok: boolean; score: number; max: number }> {
  const user = await requireUser();
  const quiz = await prisma.quiz.findUnique({
    where: { id: quizId },
    include: { questions: true },
  });
  if (!quiz) throw new Error("NOT_FOUND");

  let score = 0;
  for (const q of quiz.questions) {
    if (answers[q.id] === q.correctIndex) score++;
  }
  const max = quiz.questions.length;

  await prisma.quizAttempt.create({
    data: {
      quizId,
      studentId: user.id,
      answers: JSON.stringify(answers),
      score,
      maxScore: max,
    },
  });
  revalidatePath(`/courses/${quiz.courseId}`);
  return { ok: true, score, max };
}
