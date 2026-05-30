import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireUser, getCourseForUser, teacherHasAiKey } from "@/lib/session";
import { Markdown } from "@/components/markdown";
import { FlashcardsPanel } from "@/components/flashcards-panel";
import { Sparkles } from "lucide-react";

export default async function MaterialPage({
  params,
}: {
  params: Promise<{ id: string; mid: string }>;
}) {
  const { id, mid } = await params;
  const user = await requireUser();
  const access = await getCourseForUser(id, user.id);
  if (!access) notFound();

  const material = await prisma.material.findUnique({ where: { id: mid } });
  if (!material || material.courseId !== id) notFound();

  const [cardCount, hasKey] = await Promise.all([
    prisma.flashcard.count({ where: { materialId: mid } }),
    teacherHasAiKey(access.course.teacherId),
  ]);

  return (
    <div className="mx-auto max-w-3xl">
      <article className="gc-card p-8">
        {material.aiGenerated && (
          <span className="mb-2 inline-flex items-center gap-1 rounded-full bg-primary-light px-2 py-1 text-xs text-primary">
            <Sparkles size={12} /> Сгенерировано ИИ
          </span>
        )}
        <Markdown content={material.content} />
      </article>

      <FlashcardsPanel
        materialId={mid}
        isTeacher={access.isTeacher}
        hasKey={hasKey}
        initialCount={cardCount}
      />
    </div>
  );
}
