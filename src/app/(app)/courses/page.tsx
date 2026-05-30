import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { initials } from "@/lib/utils";
import { CourseActions } from "@/components/course-actions";
import { Users } from "lucide-react";

export default async function CoursesPage() {
  const user = await requireUser();
  const t = await getTranslations("courses");

  const taught =
    user.role === "TEACHER" || user.role === "ADMIN"
      ? await prisma.course.findMany({
          where: { teacherId: user.id },
          orderBy: { createdAt: "desc" },
          include: { _count: { select: { enrollments: true } } },
        })
      : [];

  const enrolled = await prisma.course.findMany({
    where: { enrollments: { some: { userId: user.id } } },
    orderBy: { createdAt: "desc" },
    include: {
      teacher: { select: { name: true } },
      _count: { select: { enrollments: true } },
    },
  });

  const allCourses = [
    ...taught.map((c) => ({ ...c, asTeacher: true, teacher: null })),
    ...enrolled.map((c) => ({ ...c, asTeacher: false })),
  ];

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-medium text-ink">{t("myCourses")}</h1>
        <CourseActions isTeacher={user.role === "TEACHER" || user.role === "ADMIN"} />
      </div>

      {allCourses.length === 0 ? (
        <div className="gc-card flex flex-col items-center justify-center p-12 text-center">
          <p className="text-ink-muted">
            {user.role === "TEACHER" ? t("noCoursesTeacher") : t("noCoursesStudent")}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {allCourses.map((c) => (
            <Link
              key={c.id}
              href={`/courses/${c.id}`}
              className="gc-card overflow-hidden transition-shadow hover:shadow-card-hover"
            >
              <div
                className="relative h-24 p-4"
                style={{ backgroundColor: c.color }}
              >
                <h2 className="text-lg font-medium text-white line-clamp-2">
                  {c.name}
                </h2>
                {c.section && (
                  <p className="text-sm text-white/80">{c.section}</p>
                )}
                <div className="absolute -bottom-6 right-4 flex h-12 w-12 items-center justify-center rounded-full border-2 border-white bg-primary-dark text-sm font-medium uppercase text-white">
                  {c.asTeacher ? initials(user.name) : initials(c.teacher?.name)}
                </div>
              </div>
              <div className="px-4 pb-4 pt-8">
                <p className="text-sm text-ink-muted">
                  {c.asTeacher
                    ? t("teacher") + ": " + (user.name ?? "")
                    : t("teacher") + ": " + (c.teacher?.name ?? "")}
                </p>
                {c.subject && (
                  <p className="text-xs text-ink-muted">{c.subject}</p>
                )}
                <div className="mt-3 flex items-center gap-1 text-xs text-ink-muted">
                  <Users size={14} /> {c._count.enrollments} {t("students")}
                  {c.archived && (
                    <span className="ml-auto rounded bg-gray-100 px-2 py-0.5">
                      {t("archived")}
                    </span>
                  )}
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
