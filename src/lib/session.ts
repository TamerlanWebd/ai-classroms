import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

/** Returns the current session user or redirects to /login. */
export async function requireUser() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  return session.user;
}

export async function requireTeacher() {
  const user = await requireUser();
  if (user.role !== "TEACHER" && user.role !== "ADMIN") {
    redirect("/courses");
  }
  return user;
}

/** Whether the teacher who owns a course has any AI key configured. */
export async function teacherHasAiKey(teacherId: string): Promise<boolean> {
  const count = await prisma.apiKey.count({ where: { userId: teacherId } });
  return count > 0;
}

/** Verify the user can access a course (teacher owner or enrolled student). */
export async function getCourseForUser(courseId: string, userId: string) {
  const course = await prisma.course.findUnique({
    where: { id: courseId },
    include: {
      teacher: { select: { id: true, name: true, email: true, image: true } },
      enrollments: {
        include: {
          user: { select: { id: true, name: true, email: true, image: true } },
        },
      },
    },
  });
  if (!course) return null;
  const isTeacher = course.teacherId === userId;
  const isStudent = course.enrollments.some((e) => e.userId === userId);
  if (!isTeacher && !isStudent) return null;
  return { course, isTeacher, isStudent };
}
