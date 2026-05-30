import { notFound } from "next/navigation";
import { requireUser, getCourseForUser } from "@/lib/session";
import { CourseTabs } from "@/components/course-tabs";

export default async function CourseLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await requireUser();
  const access = await getCourseForUser(id, user.id);
  if (!access) notFound();
  const { course, isTeacher } = access;

  return (
    <div className="space-y-4">
      <div
        className="relative overflow-hidden rounded-xl p-6"
        style={{ backgroundColor: course.color }}
      >
        <h1 className="text-2xl font-medium text-white">{course.name}</h1>
        {course.section && <p className="text-white/80">{course.section}</p>}
        {course.subject && (
          <p className="text-sm text-white/70">{course.subject}</p>
        )}
      </div>

      <CourseTabs courseId={id} isTeacher={isTeacher} />

      <div>{children}</div>
    </div>
  );
}
