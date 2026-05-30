import { notFound, redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { prisma } from "@/lib/prisma";
import { requireUser, getCourseForUser } from "@/lib/session";

export default async function GradesPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await requireUser();
  const access = await getCourseForUser(id, user.id);
  if (!access) notFound();
  if (!access.isTeacher) redirect(`/courses/${id}`);
  const t = await getTranslations("feed");

  const assignments = await prisma.assignment.findMany({
    where: { courseId: id },
    orderBy: { createdAt: "asc" },
    select: { id: true, title: true, maxPoints: true },
  });

  const students = access.course.enrollments.map((e) => e.user);

  const submissions = await prisma.submission.findMany({
    where: { assignment: { courseId: id } },
    select: { assignmentId: true, studentId: true, grade: true, status: true },
  });

  const gradeMap = new Map<string, { grade: number | null; status: string }>();
  for (const s of submissions) {
    gradeMap.set(`${s.studentId}:${s.assignmentId}`, {
      grade: s.grade,
      status: s.status,
    });
  }

  return (
    <div className="overflow-x-auto">
      <h1 className="mb-4 text-xl font-medium text-ink">{t("grades")}</h1>
      <table className="w-full border-collapse text-sm">
        <thead>
          <tr>
            <th className="sticky left-0 border-b border-gray-200 bg-surface p-2 text-left">
              Студент
            </th>
            {assignments.map((a) => (
              <th
                key={a.id}
                className="border-b border-gray-200 p-2 text-center font-medium"
              >
                {a.title}
                <div className="text-xs font-normal text-ink-muted">
                  /{a.maxPoints}
                </div>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {students.length === 0 && (
            <tr>
              <td colSpan={assignments.length + 1} className="p-4 text-center text-ink-muted">
                Нет студентов
              </td>
            </tr>
          )}
          {students.map((st) => (
            <tr key={st.id} className="hover:bg-gray-50">
              <td className="sticky left-0 border-b border-gray-100 bg-surface p-2 font-medium">
                {st.name}
              </td>
              {assignments.map((a) => {
                const cell = gradeMap.get(`${st.id}:${a.id}`);
                return (
                  <td key={a.id} className="border-b border-gray-100 p-2 text-center">
                    {cell?.grade != null ? (
                      <span className="font-medium text-primary">
                        {cell.grade}
                      </span>
                    ) : cell?.status === "SUBMITTED" ? (
                      <span className="text-xs text-amber-600">сдано</span>
                    ) : (
                      <span className="text-ink-muted">—</span>
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
