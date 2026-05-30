import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { prisma } from "@/lib/prisma";
import { requireUser, getCourseForUser, teacherHasAiKey } from "@/lib/session";
import { TutorChat } from "@/components/tutor-chat";

export default async function TutorPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await requireUser();
  const access = await getCourseForUser(id, user.id);
  if (!access) notFound();
  const { course } = access;
  const t = await getTranslations("tutor");
  const hasKey = await teacherHasAiKey(course.teacherId);

  const history = await prisma.tutorMessage.findMany({
    where: { courseId: id, userId: user.id },
    orderBy: { createdAt: "asc" },
    take: 30,
  });

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-medium text-ink">{t("title")}</h1>
      <TutorChat
        courseId={id}
        hasKey={hasKey}
        initialMessages={history.map((h) => ({
          role: h.role as "user" | "assistant",
          content: h.content,
        }))}
      />
    </div>
  );
}
