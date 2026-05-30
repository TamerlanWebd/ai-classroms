"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireUser, requireTeacher } from "@/lib/session";
import { generateJoinCode, pickCourseColor } from "@/lib/utils";
import { createCourseSchema, joinCodeSchema } from "@/lib/validation";

export async function createCourse(formData: FormData) {
  const user = await requireTeacher();
  const parsed = createCourseSchema.safeParse({
    name: String(formData.get("name") ?? ""),
    section: String(formData.get("section") ?? "") || null,
    subject: String(formData.get("subject") ?? "") || null,
    room: String(formData.get("room") ?? "") || null,
    description: String(formData.get("description") ?? "") || null,
  });
  if (!parsed.success) return;
  const { name } = parsed.data;
  const section = parsed.data.section ?? null;
  const subject = parsed.data.subject ?? null;
  const room = parsed.data.room ?? null;
  const description = parsed.data.description ?? null;

  // Ensure unique join code
  let joinCode = generateJoinCode();
  while (await prisma.course.findUnique({ where: { joinCode } })) {
    joinCode = generateJoinCode();
  }

  const course = await prisma.course.create({
    data: {
      name,
      section,
      subject,
      room,
      description,
      joinCode,
      color: pickCourseColor(name),
      teacherId: user.id,
    },
  });
  revalidatePath("/courses");
  redirect(`/courses/${course.id}`);
}

export async function joinCourse(formData: FormData) {
  const user = await requireUser();
  const codeParsed = joinCodeSchema.safeParse(formData.get("code") ?? "");
  if (!codeParsed.success) return { error: "EMPTY" };
  const code = codeParsed.data;

  const course = await prisma.course.findUnique({ where: { joinCode: code } });
  if (!course) return { error: "NOT_FOUND" };
  if (course.teacherId === user.id) return { error: "OWN_COURSE" };

  await prisma.enrollment.upsert({
    where: { userId_courseId: { userId: user.id, courseId: course.id } },
    update: {},
    create: { userId: user.id, courseId: course.id },
  });
  revalidatePath("/courses");
  redirect(`/courses/${course.id}`);
}

export async function archiveCourse(courseId: string) {
  const user = await requireTeacher();
  const course = await prisma.course.findUnique({ where: { id: courseId } });
  if (!course || course.teacherId !== user.id) return;
  await prisma.course.update({
    where: { id: courseId },
    data: { archived: !course.archived },
  });
  revalidatePath("/courses");
}
