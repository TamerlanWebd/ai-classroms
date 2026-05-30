"use server";

import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { runCode } from "@/lib/piston";
import { limits } from "@/lib/rate-limit";
import { withTimeout } from "@/lib/validation";

export type TestCase = { stdin: string; expectedStdout: string };
export type TestResult = {
  passed: boolean;
  stdin: string;
  expected: string;
  actual: string;
};

function normalize(s: string): string {
  return s.replace(/\r\n/g, "\n").trimEnd();
}

/** Run a piece of code against a set of test cases. */
export async function runTestCasesRaw(
  language: string,
  code: string,
  cases: TestCase[],
): Promise<TestResult[]> {
  const results: TestResult[] = [];
  for (const c of cases) {
    try {
      const r = await withTimeout(
        runCode(language, code, c.stdin),
        20_000,
        "piston-test",
      );
      const actual = normalize(r.stdout);
      results.push({
        passed: actual === normalize(c.expectedStdout),
        stdin: c.stdin,
        expected: c.expectedStdout,
        actual: r.stdout + (r.stderr ? `\n[stderr] ${r.stderr}` : ""),
      });
    } catch {
      results.push({
        passed: false,
        stdin: c.stdin,
        expected: c.expectedStdout,
        actual: "(ошибка выполнения)",
      });
    }
  }
  return results;
}

/** Student/teacher triggers test run for an assignment with a given code. */
export async function runAssignmentTests(
  assignmentId: string,
  code: string,
): Promise<{ ok: boolean; results?: TestResult[]; error?: string }> {
  const user = await requireUser();
  if (!code || code.length > 50_000) return { ok: false, error: "INVALID_INPUT" };

  const rl = limits.code(user.id);
  if (!rl.ok) return { ok: false, error: "RATE_LIMITED" };

  const assignment = await prisma.assignment.findUnique({
    where: { id: assignmentId },
    select: {
      language: true,
      testCases: true,
      courseId: true,
      course: {
        select: {
          teacherId: true,
          enrollments: { select: { userId: true } },
        },
      },
    },
  });
  if (!assignment || !assignment.testCases) {
    return { ok: false, error: "NO_TESTS" };
  }
  const allowed =
    assignment.course.teacherId === user.id ||
    assignment.course.enrollments.some((e) => e.userId === user.id);
  if (!allowed) return { ok: false, error: "FORBIDDEN" };

  const cases = JSON.parse(assignment.testCases) as TestCase[];
  try {
    const results = await runTestCasesRaw(
      assignment.language ?? "python",
      code,
      cases,
    );
    return { ok: true, results };
  } catch {
    return { ok: false, error: "RUN_FAILED" };
  }
}
