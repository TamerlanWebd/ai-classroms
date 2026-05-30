"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireUser, requireTeacher } from "@/lib/session";
import { resolveProviderForTeacher } from "@/lib/ai/provider";
import { generateMaterial, structureTranscript } from "@/lib/ai/features";
import { limits } from "@/lib/rate-limit";
import { notifyUsers } from "@/lib/actions/notifications";
import {
  announcementSchema,
  commentSchema,
  materialSchema,
  assignmentSchema,
  materialGenSchema,
  localeSchema,
  withTimeout,
} from "@/lib/validation";

const AI_TIMEOUT_MS = 60_000;

async function assertCourseTeacher(courseId: string, userId: string) {
  const course = await prisma.course.findUnique({ where: { id: courseId } });
  if (!course || course.teacherId !== userId) throw new Error("FORBIDDEN");
  return course;
}

export async function postAnnouncement(courseId: string, content: string) {
  const user = await requireUser();
  // Both teacher and enrolled students may post (Classroom allows comments;
  // here we keep announcements teacher+student to the stream).
  const course = await prisma.course.findUnique({ where: { id: courseId } });
  if (!course) throw new Error("NOT_FOUND");
  const parsed = announcementSchema.safeParse(content);
  if (!parsed.success) return;
  await prisma.announcement.create({
    data: { courseId, authorId: user.id, content: parsed.data },
  });
  revalidatePath(`/courses/${courseId}`);
}

/** Add a comment to an announcement (teacher or enrolled student). */
export async function postComment(announcementId: string, content: string) {
  const user = await requireUser();
  const parsed = commentSchema.safeParse(content);
  if (!parsed.success) return;

  const announcement = await prisma.announcement.findUnique({
    where: { id: announcementId },
    select: {
      courseId: true,
      course: {
        select: {
          teacherId: true,
          enrollments: { select: { userId: true } },
        },
      },
    },
  });
  if (!announcement) throw new Error("NOT_FOUND");

  const allowed =
    announcement.course.teacherId === user.id ||
    announcement.course.enrollments.some((e) => e.userId === user.id);
  if (!allowed) throw new Error("FORBIDDEN");

  await prisma.comment.create({
    data: { announcementId, authorId: user.id, content: parsed.data },
  });
  revalidatePath(`/courses/${announcement.courseId}`);
}

export async function deleteComment(commentId: string) {
  const user = await requireUser();
  const comment = await prisma.comment.findUnique({
    where: { id: commentId },
    include: { announcement: { include: { course: true } } },
  });
  if (!comment) return;
  // Author or course teacher may delete.
  if (
    comment.authorId !== user.id &&
    comment.announcement.course.teacherId !== user.id
  ) {
    throw new Error("FORBIDDEN");
  }
  await prisma.comment.delete({ where: { id: commentId } });
  revalidatePath(`/courses/${comment.announcement.courseId}`);
}

export async function createMaterial(formData: FormData) {
  const user = await requireTeacher();
  const courseId = String(formData.get("courseId"));
  await assertCourseTeacher(courseId, user.id);
  const parsed = materialSchema.safeParse({
    title: String(formData.get("title") ?? ""),
    content: String(formData.get("content") ?? ""),
    topic: String(formData.get("topic") ?? "") || null,
  });
  if (!parsed.success) return;
  await prisma.material.create({
    data: {
      courseId,
      title: parsed.data.title,
      content: parsed.data.content,
      topic: parsed.data.topic ?? null,
      aiGenerated: formData.get("aiGenerated") === "true",
    },
  });
  revalidatePath(`/courses/${courseId}`);
}

export async function createAssignment(formData: FormData) {
  const user = await requireTeacher();
  const courseId = String(formData.get("courseId"));
  await assertCourseTeacher(courseId, user.id);

  let testCasesParsed: unknown = undefined;
  const testCasesRaw = String(formData.get("testCases") ?? "");
  if (testCasesRaw) {
    try {
      testCasesParsed = JSON.parse(testCasesRaw);
    } catch {
      /* ignore malformed */
    }
  }

  const parsed = assignmentSchema.safeParse({
    title: String(formData.get("title") ?? ""),
    instructions: String(formData.get("instructions") ?? ""),
    type: String(formData.get("type") ?? "TEXT"),
    maxPoints: formData.get("maxPoints") ?? 100,
    language: String(formData.get("language") ?? "") || null,
    starterCode: String(formData.get("starterCode") ?? "") || null,
    rubric: String(formData.get("rubric") ?? "") || null,
    testCases: testCasesParsed,
    aiGrading: formData.get("aiGrading") !== "false",
    dueDate: formData.get("dueDate") ? String(formData.get("dueDate")) : null,
  });
  if (!parsed.success) throw new Error("INVALID_INPUT");
  const d = parsed.data;

  const assignment = await prisma.assignment.create({
    data: {
      courseId,
      title: d.title,
      instructions: d.instructions,
      type: d.type,
      maxPoints: d.maxPoints,
      language: d.type === "CODE" ? d.language ?? "python" : null,
      starterCode: d.type === "CODE" ? d.starterCode ?? "" : null,
      rubric: d.rubric || null,
      testCases:
        d.type === "CODE" && d.testCases?.length
          ? JSON.stringify(d.testCases)
          : null,
      aiGrading: d.aiGrading ?? true,
      dueDate: d.dueDate ? new Date(d.dueDate) : null,
    },
  });

  // Notify enrolled students of the new assignment.
  const enrollments = await prisma.enrollment.findMany({
    where: { courseId },
    select: { userId: true },
  });
  await notifyUsers(
    enrollments.map((e) => e.userId),
    "ASSIGNMENT",
    `Новое задание: ${d.title}`,
    `/courses/${courseId}/a/${assignment.id}`,
  );

  revalidatePath(`/courses/${courseId}`);
}

/** AI: generate a material draft. Returns the draft (does NOT save). */
export async function generateMaterialDraft(
  courseId: string,
  topic: string,
  level: "beginner" | "intermediate" | "advanced",
  locale: string,
): Promise<{ ok: true; title: string; content: string } | { ok: false; error: string }> {
  const user = await requireTeacher();
  const course = await assertCourseTeacher(courseId, user.id);

  const input = materialGenSchema.safeParse({ topic, level });
  if (!input.success) return { ok: false, error: "INVALID_INPUT" };
  const loc = localeSchema.parse(locale);

  const rl = limits.ai(user.id);
  if (!rl.ok) return { ok: false, error: "RATE_LIMITED" };

  const rp = await resolveProviderForTeacher(course.teacherId);
  if (!rp) return { ok: false, error: "NO_API_KEY" };
  try {
    const { title, content } = await withTimeout(
      generateMaterial(rp, input.data.topic, input.data.level, loc),
      AI_TIMEOUT_MS,
      "ai-material",
    );
    return { ok: true, title, content };
  } catch (e) {
    console.error("generateMaterialDraft", e);
    return { ok: false, error: "AI_ERROR" };
  }
}

/** AI: structure a dictated voice transcript or ideas into formatted Markdown. */
export async function structureTranscriptAction(
  courseId: string,
  transcript: string,
  locale: string,
): Promise<{ ok: true; title: string; content: string } | { ok: false; error: string }> {
  const user = await requireTeacher();
  const course = await assertCourseTeacher(courseId, user.id);
  const loc = localeSchema.parse(locale);
  const trimmed = transcript.trim();
  if (!trimmed || trimmed.length > 20_000) return { ok: false, error: "EMPTY" };

  const rl = limits.ai(user.id);
  if (!rl.ok) return { ok: false, error: "RATE_LIMITED" };

  const rp = await resolveProviderForTeacher(course.teacherId);
  if (!rp) return { ok: false, error: "NO_API_KEY" };
  try {
    const { title, content } = await withTimeout(
      structureTranscript(rp, { transcript: trimmed, locale: loc }),
      AI_TIMEOUT_MS,
      "ai-transcript",
    );
    return { ok: true, title, content };
  } catch (e) {
    console.error("structureTranscriptAction", e);
    return { ok: false, error: "AI_ERROR" };
  }
}

export async function deleteContent(
  courseId: string,
  kind: "material" | "assignment" | "announcement" | "quiz",
  id: string,
) {
  const user = await requireTeacher();
  await assertCourseTeacher(courseId, user.id);
  if (kind === "material") await prisma.material.delete({ where: { id } });
  if (kind === "assignment") await prisma.assignment.delete({ where: { id } });
  if (kind === "announcement")
    await prisma.announcement.delete({ where: { id } });
  if (kind === "quiz") await prisma.quiz.delete({ where: { id } });
  revalidatePath(`/courses/${courseId}`);
}
