import { prisma } from "@/lib/prisma";

/** Build the course knowledge context from its materials. */
export async function buildCourseContext(courseId: string): Promise<string> {
  const materials = await prisma.material.findMany({
    where: { courseId },
    select: { title: true, content: true },
  });
  if (materials.length === 0) return "(Материалы курса ещё не добавлены.)";
  return materials.map((m) => `## ${m.title}\n${m.content}`).join("\n\n---\n\n");
}

/** Append the student's own recent graded feedback for personalized hints. */
export async function withPersonalizedHints(
  baseContext: string,
  courseId: string,
  userId: string,
): Promise<string> {
  const recentGraded = await prisma.submission.findMany({
    where: {
      studentId: userId,
      status: "GRADED",
      feedback: { not: null },
      assignment: { courseId },
    },
    orderBy: { gradedAt: "desc" },
    take: 3,
    select: {
      grade: true,
      feedback: true,
      assignment: { select: { title: true, maxPoints: true } },
    },
  });
  if (recentGraded.length === 0) return baseContext;
  const notes = recentGraded
    .map(
      (s) =>
        `- ${s.assignment.title} (${s.grade}/${s.assignment.maxPoints}): ${s.feedback}`,
    )
    .join("\n");
  return `${baseContext}\n\n---\nНЕДАВНИЕ РЕЗУЛЬТАТЫ ЭТОГО СТУДЕНТА (для персональных подсказок — мягко указывай на слабые места, но не раскрывай готовых решений):\n${notes}`;
}
