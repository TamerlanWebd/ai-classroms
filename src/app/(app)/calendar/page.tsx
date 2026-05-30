import { getTranslations } from "next-intl/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { CalendarView, type CalendarItem } from "@/components/calendar-view";

export default async function CalendarPage() {
  const user = await requireUser();
  const t = await getTranslations("calendar");

  // Courses the user teaches or is enrolled in.
  const courses = await prisma.course.findMany({
    where: {
      OR: [
        { teacherId: user.id },
        { enrollments: { some: { userId: user.id } } },
      ],
    },
    select: { id: true, name: true, color: true },
  });
  const courseIds = courses.map((c) => c.id);
  const courseMap = new Map(courses.map((c) => [c.id, c]));

  const assignments = await prisma.assignment.findMany({
    where: { courseId: { in: courseIds }, dueDate: { not: null } },
    orderBy: { dueDate: "asc" },
    select: {
      id: true,
      title: true,
      dueDate: true,
      courseId: true,
      maxPoints: true,
    },
  });

  // Student's own submission statuses.
  const subs = await prisma.submission.findMany({
    where: { studentId: user.id, assignmentId: { in: assignments.map((a) => a.id) } },
    select: { assignmentId: true, status: true, grade: true },
  });
  const subMap = new Map(subs.map((s) => [s.assignmentId, s]));

  const items: CalendarItem[] = assignments.map((a) => {
    const sub = subMap.get(a.id);
    return {
      id: a.id,
      title: a.title,
      due: a.dueDate!.toISOString(),
      courseId: a.courseId,
      courseName: courseMap.get(a.courseId)?.name ?? "",
      color: courseMap.get(a.courseId)?.color ?? "#1a73e8",
      status: sub?.status ?? null,
      grade: sub?.grade ?? null,
      maxPoints: a.maxPoints,
    };
  });

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-medium text-ink">{t("title")}</h1>
      <CalendarView items={items} />
    </div>
  );
}
