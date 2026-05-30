import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { requireUser, getCourseForUser } from "@/lib/session";
import { initials } from "@/lib/utils";

export default async function PeoplePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await requireUser();
  const access = await getCourseForUser(id, user.id);
  if (!access) notFound();
  const { course } = access;
  const t = await getTranslations("courses");

  return (
    <div className="space-y-6">
      <section>
        <h2 className="mb-3 border-b border-primary pb-2 text-lg font-medium text-primary">
          {t("teacher")}
        </h2>
        <Person name={course.teacher.name} email={course.teacher.email} />
      </section>

      <section>
        <h2 className="mb-3 border-b border-primary pb-2 text-lg font-medium text-primary">
          {t("students")} ({course.enrollments.length})
        </h2>
        {course.enrollments.length === 0 ? (
          <p className="text-sm text-ink-muted">Пока нет студентов</p>
        ) : (
          <div className="divide-y divide-gray-100">
            {course.enrollments.map((e) => (
              <Person key={e.id} name={e.user.name} email={e.user.email} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function Person({ name, email }: { name?: string | null; email?: string | null }) {
  return (
    <div className="flex items-center gap-3 py-2">
      <div className="flex h-9 w-9 items-center justify-center rounded-full bg-primary text-sm font-medium uppercase text-white">
        {initials(name)}
      </div>
      <div>
        <p className="text-sm font-medium text-ink">{name}</p>
        <p className="text-xs text-ink-muted">{email}</p>
      </div>
    </div>
  );
}
