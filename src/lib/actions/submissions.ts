"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { runCode } from "@/lib/piston";
import { resolveProviderForCourse } from "@/lib/ai/provider";
import { gradeText, reviewCode, detectAi } from "@/lib/ai/features";
import { limits } from "@/lib/rate-limit";
import { notifyUsers } from "@/lib/actions/notifications";
import { runTestCasesRaw, type TestResult } from "@/lib/actions/tests";
import {
  submitWorkSchema,
  runCodeSchema,
  manualGradeSchema,
  localeSchema,
  withTimeout,
} from "@/lib/validation";

function gradeLink(courseId: string, assignmentId: string) {
  return `/courses/${courseId}/a/${assignmentId}`;
}

const AI_TIMEOUT_MS = 45_000;

/** Student submits text or code. */
export async function submitWork(
  assignmentId: string,
  data: {
    content?: string;
    language?: string;
    fileName?: string;
    fileUrl?: string;
    attachmentText?: string;
  },
) {
  const user = await requireUser();
  const parsed = submitWorkSchema.safeParse(data);
  if (!parsed.success) throw new Error("INVALID_INPUT");
  data = parsed.data;
  const assignment = await prisma.assignment.findUnique({
    where: { id: assignmentId },
    select: { courseId: true },
  });
  if (!assignment) throw new Error("NOT_FOUND");

  await prisma.submission.upsert({
    where: { assignmentId_studentId: { assignmentId, studentId: user.id } },
    update: {
      content: data.content,
      language: data.language,
      fileName: data.fileName,
      fileUrl: data.fileUrl,
      attachmentText: data.attachmentText,
      status: "SUBMITTED",
      submittedAt: new Date(),
    },
    create: {
      assignmentId,
      studentId: user.id,
      content: data.content,
      language: data.language,
      fileName: data.fileName,
      fileUrl: data.fileUrl,
      attachmentText: data.attachmentText,
      status: "SUBMITTED",
    },
  });
  revalidatePath(`/courses/${assignment.courseId}/a/${assignmentId}`);
}

/** Run code via Piston (no submission needed — used in the editor). */
export async function runCodeAction(
  language: string,
  code: string,
  stdin = "",
): Promise<{ ok: boolean; stdout?: string; stderr?: string; code?: number; error?: string }> {
  const user = await requireUser();

  const parsed = runCodeSchema.safeParse({ language, code, stdin });
  if (!parsed.success) return { ok: false, error: "INVALID_INPUT" };

  const rl = limits.code(user.id);
  if (!rl.ok) return { ok: false, error: "RATE_LIMITED" };

  try {
    const result = await withTimeout(
      runCode(parsed.data.language, parsed.data.code, parsed.data.stdin ?? ""),
      20_000,
      "piston",
    );
    return { ok: true, stdout: result.stdout, stderr: result.stderr, code: result.code };
  } catch (e) {
    console.error("runCodeAction", e);
    return { ok: false, error: "RUN_FAILED" };
  }
}

/** Teacher saves a manual grade + feedback. */
export async function gradeSubmissionManual(
  submissionId: string,
  grade: number,
  feedback: string,
) {
  const user = await requireUser();
  const parsed = manualGradeSchema.safeParse({ grade, feedback });
  if (!parsed.success) throw new Error("INVALID_INPUT");
  grade = parsed.data.grade;
  feedback = parsed.data.feedback;

  const submission = await prisma.submission.findUnique({
    where: { id: submissionId },
    include: { assignment: { include: { course: true } } },
  });
  if (!submission || submission.assignment.course.teacherId !== user.id) {
    throw new Error("FORBIDDEN");
  }
  await prisma.submission.update({
    where: { id: submissionId },
    data: {
      grade,
      feedback,
      gradedBy: "TEACHER",
      status: "GRADED",
      gradedAt: new Date(),
    },
  });
  await notifyUsers(
    [submission.studentId],
    "GRADE",
    `Работа оценена: ${submission.assignment.title} — ${grade}/${submission.assignment.maxPoints}`,
    gradeLink(submission.assignment.courseId, submission.assignmentId),
  );
  revalidatePath(
    `/courses/${submission.assignment.courseId}/a/${submission.assignmentId}`,
  );
}

/** AI: grade a text submission against the assignment rubric. */
export async function aiGradeSubmission(
  submissionId: string,
  locale: string,
): Promise<{ ok: boolean; error?: string }> {
  const user = await requireUser();
  const loc = localeSchema.parse(locale);

  const rl = limits.ai(user.id);
  if (!rl.ok) return { ok: false, error: "RATE_LIMITED" };

  const submission = await prisma.submission.findUnique({
    where: { id: submissionId },
    include: { assignment: { include: { course: true } } },
  });
  if (!submission || submission.assignment.course.teacherId !== user.id) {
    return { ok: false, error: "FORBIDDEN" };
  }
  const rp = await resolveProviderForCourse(submission.assignment.courseId);
  if (!rp) return { ok: false, error: "NO_API_KEY" };

  const a = submission.assignment;
  const rubric = a.rubric
    ? (JSON.parse(a.rubric) as { criterion: string; weight: number }[])
    : null;

  try {
    if (a.type === "CODE") {
      let runResult = null;
      if (submission.content && a.language) {
        try {
          const r = await withTimeout(
            runCode(a.language, submission.content),
            20_000,
            "piston",
          );
          runResult = { stdout: r.stdout, stderr: r.stderr, code: r.code };
        } catch {
          /* ignore run errors for review */
        }
      }
      // Run unit test cases if the teacher defined any.
      let testResults: TestResult[] | null = null;
      let passRatio: number | null = null;
      if (a.testCases && submission.content && a.language) {
        try {
          const cases = JSON.parse(a.testCases) as {
            stdin: string;
            expectedStdout: string;
          }[];
          testResults = await runTestCasesRaw(a.language, submission.content, cases);
          const passed = testResults.filter((r) => r.passed).length;
          passRatio = testResults.length ? passed / testResults.length : null;
        } catch {
          /* ignore */
        }
      }

      const review = await withTimeout(
        reviewCode(rp, {
          instructions: a.instructions,
          language: a.language ?? "python",
          code: submission.content ?? "",
          runResult,
          locale: loc,
        }),
        AI_TIMEOUT_MS,
        "ai-review",
      );
      // Blend AI score with test pass ratio (70% tests / 30% AI) when tests exist.
      const aiScaled = (review.score / 100) * a.maxPoints;
      const scaled =
        passRatio !== null
          ? Math.round(passRatio * a.maxPoints * 0.7 + aiScaled * 0.3)
          : Math.round(aiScaled);
      await prisma.submission.update({
        where: { id: submissionId },
        data: {
          grade: scaled,
          feedback: review.summary,
          gradedBy: "AI",
          status: "GRADED",
          gradedAt: new Date(),
          runResult: runResult ? JSON.stringify(runResult) : null,
          testResults: testResults ? JSON.stringify(testResults) : null,
          aiAnalysis: JSON.stringify({ type: "code", review, passRatio }),
        },
      });
    } else {
      // Combine typed text and any attached document text.
      const parts = [submission.content, submission.attachmentText]
        .filter((s): s is string => !!s && s.trim().length > 0)
        .map((s) => s.trim());
      const studentText = parts.join("\n\n");

      if (!studentText) {
        return { ok: false, error: "NO_CONTENT" };
      }

      const result = await withTimeout(
        gradeText(rp, {
          instructions: a.instructions,
          rubric,
          studentText,
          maxPoints: a.maxPoints,
          locale: loc,
        }),
        AI_TIMEOUT_MS,
        "ai-grade",
      );
      // Also run a lightweight AI-generation check.
      let detection = null;
      try {
        detection = await withTimeout(
          detectAi(rp, { text: studentText, locale: loc }),
          AI_TIMEOUT_MS,
          "ai-detect",
        );
      } catch {
        /* optional */
      }
      const scaled = Math.round((result.score / 100) * a.maxPoints);
      await prisma.submission.update({
        where: { id: submissionId },
        data: {
          grade: scaled,
          feedback: result.feedback,
          gradedBy: "AI",
          status: "GRADED",
          gradedAt: new Date(),
          aiAnalysis: JSON.stringify({ type: "text", result, detection }),
        },
      });
    }
    await notifyUsers(
      [submission.studentId],
      "GRADE",
      `Работа оценена ИИ: ${a.title}`,
      gradeLink(a.courseId, a.id),
    );
    revalidatePath(`/courses/${a.courseId}/a/${a.id}`);
    return { ok: true };
  } catch (e) {
    console.error("aiGradeSubmission", e);
    return { ok: false, error: "AI_ERROR" };
  }
}
