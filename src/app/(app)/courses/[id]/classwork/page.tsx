import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { prisma } from "@/lib/prisma";
import { requireUser, getCourseForUser, teacherHasAiKey } from "@/lib/session";
import { ClassworkToolbar } from "@/components/classwork-toolbar";
import { DeleteContentButton } from "@/components/delete-button";
import { formatDate } from "@/lib/utils";
import { FileText, ClipboardList, HelpCircle, Clock } from "lucide-react";

export default async function ClassworkPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await requireUser();
  const access = await getCourseForUser(id, user.id);
  if (!access) notFound();
  const { course, isTeacher } = access;
  const t = await getTranslations("feed");
  const hasKey = await teacherHasAiKey(course.teacherId);

  const [materials, assignments, quizzes] = await Promise.all([
    prisma.material.findMany({
      where: { courseId: id },
      orderBy: { createdAt: "desc" },
    }),
    prisma.assignment.findMany({
      where: { courseId: id },
      orderBy: { createdAt: "desc" },
      include: { _count: { select: { submissions: true } } },
    }),
    prisma.quiz.findMany({
      where: { courseId: id },
      orderBy: { createdAt: "desc" },
      include: { _count: { select: { questions: true } } },
    }),
  ]);

  // For students, map their submission status per assignment.
  const mySubs = isTeacher
    ? []
    : await prisma.submission.findMany({
        where: { studentId: user.id, assignment: { courseId: id } },
        select: { assignmentId: true, status: true, grade: true },
      });
  const subByAssignment = new Map(mySubs.map((s) => [s.assignmentId, s]));
  const now = new Date();

  return (
    <div className="space-y-6">
      {isTeacher && (
        <ClassworkToolbar
          courseId={id}
          hasKey={hasKey}
          materials={materials.map((m) => ({ id: m.id, title: m.title }))}
        />
      )}

      {/* Assignments */}
      <section>
        <h2 className="mb-2 text-sm font-medium uppercase text-ink-muted">
          {t("newAssignment")}
        </h2>
        <div className="space-y-2">
          {assignments.length === 0 && (
            <p className="text-sm text-ink-muted">Нет заданий</p>
          )}
          {assignments.map((a) => {
            const sub = subByAssignment.get(a.id);
            const overdue =
              a.dueDate && new Date(a.dueDate) < now && (!sub || sub.status === "ASSIGNED");
            return (
              <Link
                key={a.id}
                href={`/courses/${id}/a/${a.id}`}
                className="gc-card flex items-center gap-3 p-4 hover:shadow-card-hover"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary-light text-primary">
                  <ClipboardList size={20} />
                </div>
                <div className="flex-1">
                  <p className="font-medium text-ink">{a.title}</p>
                  <p className="text-xs text-ink-muted">
                    {a.type} · {a.maxPoints} баллов
                    {isTeacher && ` · ${a._count.submissions} сдач`}
                    {a.dueDate && (
                      <span className="ml-1 inline-flex items-center gap-1">
                        <Clock size={11} /> до {formatDate(a.dueDate)}
                      </span>
                    )}
                  </p>
                </div>
                {/* Student status badge */}
                {!isTeacher && (
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs ${
                      sub?.status === "GRADED"
                        ? "bg-green-100 text-green-700"
                        : sub?.status === "SUBMITTED"
                          ? "bg-blue-100 text-blue-700"
                          : overdue
                            ? "bg-red-100 text-red-700"
                            : "bg-gray-100 text-ink-muted"
                    }`}
                  >
                    {sub?.status === "GRADED"
                      ? `${sub.grade}/${a.maxPoints}`
                      : sub?.status === "SUBMITTED"
                        ? "Сдано"
                        : overdue
                          ? "Просрочено"
                          : "Не сдано"}
                  </span>
                )}
                {isTeacher && (
                  <DeleteContentButton courseId={id} kind="assignment" id={a.id} />
                )}
              </Link>
            );
          })}
        </div>
      </section>

      {/* Materials */}
      <section>
        <h2 className="mb-2 text-sm font-medium uppercase text-ink-muted">
          {t("newMaterial")}
        </h2>
        <div className="space-y-2">
          {materials.length === 0 && (
            <p className="text-sm text-ink-muted">Нет материалов</p>
          )}
          {materials.map((m) => (
            <Link
              key={m.id}
              href={`/courses/${id}/m/${m.id}`}
              className="gc-card flex items-center gap-3 p-4 hover:shadow-card-hover"
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-green-100 text-green-700">
                <FileText size={20} />
              </div>
              <div className="flex-1">
                <p className="font-medium text-ink">{m.title}</p>
                {m.aiGenerated && (
                  <span className="text-xs text-primary">✨ AI</span>
                )}
              </div>
              {isTeacher && (
                <DeleteContentButton courseId={id} kind="material" id={m.id} />
              )}
            </Link>
          ))}
        </div>
      </section>

      {/* Quizzes */}
      <section>
        <h2 className="mb-2 text-sm font-medium uppercase text-ink-muted">
          {t("newQuiz")}
        </h2>
        <div className="space-y-2">
          {quizzes.length === 0 && (
            <p className="text-sm text-ink-muted">Нет тестов</p>
          )}
          {quizzes.map((q) => (
            <Link
              key={q.id}
              href={`/courses/${id}/quiz/${q.id}`}
              className="gc-card flex items-center gap-3 p-4 hover:shadow-card-hover"
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-purple-100 text-purple-700">
                <HelpCircle size={20} />
              </div>
              <div className="flex-1">
                <p className="font-medium text-ink">{q.title}</p>
                <p className="text-xs text-ink-muted">
                  {q._count.questions} вопросов
                  {q.aiGenerated && " · ✨ AI"}
                </p>
              </div>
              {isTeacher && (
                <DeleteContentButton courseId={id} kind="quiz" id={q.id} />
              )}
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
