"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireUser, requireTeacher, getCourseForUser } from "@/lib/session";
import { resolveProviderForTeacher } from "@/lib/ai/provider";
import { generateFlashcards } from "@/lib/ai/features";
import { limits } from "@/lib/rate-limit";
import {
  flashcardGenSchema,
  flashcardReviewSchema,
  localeSchema,
  withTimeout,
} from "@/lib/validation";

/** Teacher: generate flashcards from a material via AI and save them. */
export async function generateFlashcardsForMaterial(
  materialId: string,
  count: number,
  locale: string,
): Promise<{ ok: boolean; error?: string }> {
  const user = await requireTeacher();
  const input = flashcardGenSchema.safeParse({ materialId, count });
  if (!input.success) return { ok: false, error: "INVALID_INPUT" };
  const loc = localeSchema.parse(locale);

  const rl = limits.ai(user.id);
  if (!rl.ok) return { ok: false, error: "RATE_LIMITED" };

  const material = await prisma.material.findUnique({
    where: { id: materialId },
    include: { course: { select: { teacherId: true } } },
  });
  if (!material) return { ok: false, error: "NOT_FOUND" };
  if (material.course.teacherId !== user.id) return { ok: false, error: "FORBIDDEN" };

  const rp = await resolveProviderForTeacher(user.id);
  if (!rp) return { ok: false, error: "NO_API_KEY" };

  try {
    const { cards } = await withTimeout(
      generateFlashcards(rp, {
        sourceText: `${material.title}\n\n${material.content}`,
        count: input.data.count,
        locale: loc,
      }),
      60_000,
      "ai-flashcards",
    );
    // Replace existing deck for this material.
    await prisma.flashcard.deleteMany({ where: { materialId } });
    await prisma.flashcard.createMany({
      data: cards.slice(0, input.data.count).map((c, i) => ({
        materialId,
        courseId: material.courseId,
        question: c.question,
        answer: c.answer,
        order: i,
      })),
    });
    revalidatePath(`/courses/${material.courseId}/m/${materialId}`);
    return { ok: true };
  } catch (e) {
    console.error("generateFlashcardsForMaterial", e);
    return { ok: false, error: "AI_ERROR" };
  }
}

export interface DeckCard {
  id: string;
  question: string;
  answer: string;
  due: boolean; // due for review now
}

/** Load a material's deck with the current user's review state (due cards first). */
export async function getDeck(
  materialId: string,
): Promise<{ ok: boolean; cards?: DeckCard[]; error?: string }> {
  const user = await requireUser();
  const material = await prisma.material.findUnique({
    where: { id: materialId },
    select: { courseId: true },
  });
  if (!material) return { ok: false, error: "NOT_FOUND" };
  const access = await getCourseForUser(material.courseId, user.id);
  if (!access) return { ok: false, error: "FORBIDDEN" };

  const cards = await prisma.flashcard.findMany({
    where: { materialId },
    orderBy: { order: "asc" },
    include: {
      reviews: { where: { userId: user.id } },
    },
  });

  const now = Date.now();
  const mapped: DeckCard[] = cards.map((c) => {
    const r = c.reviews[0];
    const due = !r || new Date(r.due).getTime() <= now;
    return { id: c.id, question: c.question, answer: c.answer, due };
  });
  // Due cards first, preserving order within groups.
  mapped.sort((a, b) => (a.due === b.due ? 0 : a.due ? -1 : 1));
  return { ok: true, cards: mapped };
}

/** Record a review result and schedule the next due date (SM-2 lite). */
export async function reviewFlashcard(
  flashcardId: string,
  result: "again" | "good",
): Promise<{ ok: boolean; error?: string }> {
  const user = await requireUser();
  const parsed = flashcardReviewSchema.safeParse({ flashcardId, result });
  if (!parsed.success) return { ok: false, error: "INVALID_INPUT" };

  const card = await prisma.flashcard.findUnique({
    where: { id: flashcardId },
    select: { courseId: true },
  });
  if (!card) return { ok: false, error: "NOT_FOUND" };
  const access = await getCourseForUser(card.courseId, user.id);
  if (!access) return { ok: false, error: "FORBIDDEN" };

  const existing = await prisma.flashcardReview.findUnique({
    where: { flashcardId_userId: { flashcardId, userId: user.id } },
  });

  let reps = existing?.reps ?? 0;
  let intervalDays = existing?.intervalDays ?? 0;

  if (result === "again") {
    reps = 0;
    intervalDays = 0;
  } else {
    reps += 1;
    intervalDays =
      reps === 1 ? 1 : reps === 2 ? 3 : Math.round((intervalDays || 3) * 2.2);
  }
  const due = new Date(Date.now() + intervalDays * 24 * 60 * 60 * 1000);

  await prisma.flashcardReview.upsert({
    where: { flashcardId_userId: { flashcardId, userId: user.id } },
    update: { reps, intervalDays, due, lastResult: result, lastReviewedAt: new Date() },
    create: {
      flashcardId,
      userId: user.id,
      reps,
      intervalDays,
      due,
      lastResult: result,
    },
  });
  return { ok: true };
}
