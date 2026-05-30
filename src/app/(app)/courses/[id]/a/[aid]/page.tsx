import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { prisma } from "@/lib/prisma";
import { requireUser, getCourseForUser, teacherHasAiKey } from "@/lib/session";
import { formatDate } from "@/lib/utils";
import { StudentSubmission } from "@/components/student-submission";
import { TeacherSubmissions } from "@/components/teacher-submissions";
import { ClipboardList } from "lucide-react";

export default async function AssignmentPage({
  params,
}: {
  params: Promise<{ id: string; aid: string }>;
}) {
  const { id, aid } = await params;
  const user = await requireUser();
  const access = await getCourseForUser(id, user.id);
  if (!access) notFound();
  const { course, isTeacher } = access;
  const t = await getTranslations("assignment");

  const assignment = await prisma.assignment.findUnique({
    where: { id: aid },
  });
  if (!assignment || assignment.courseId !== id) notFound();

  const hasKey = await teacherHasAiKey(course.teacherId);

  return (
    <div className="space-y-4">
      <div className="gc-card p-6">
        <div className="mb-3 flex items-start gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary-light text-primary">
            <ClipboardList size={20} />
          </div>
          <div className="flex-1">
            <h1 className="text-xl font-medium text-ink">{assignment.title}</h1>
            <p className="text-sm text-ink-muted">
              {assignment.maxPoints} {t("grade").toLowerCase()}
              {assignment.dueDate &&
                ` · ${t("dueDate")}: ${formatDate(assignment.dueDate)}`}
              {assignment.type === "CODE" && ` · ${assignment.language}`}
            </p>
          </div>
        </div>
        <p className="whitespace-pre-wrap text-sm text-ink">
          {assignment.instructions}
        </p>
      </div>

      {isTeacher ? (
        <TeacherView assignmentId={aid} maxPoints={assignment.maxPoints}
          assignmentType={assignment.type} hasKey={hasKey} aiGrading={assignment.aiGrading} />
      ) : (
        <StudentView assignment={assignment} studentId={user.id} />
      )}
    </div>
  );
}

async function StudentView({
  assignment,
  studentId,
}: {
  assignment: {
    id: string;
    type: "TEXT" | "FILE" | "CODE";
    language: string | null;
    starterCode: string | null;
    maxPoints: number;
    testCases: string | null;
  };
  studentId: string;
}) {
  const submission = await prisma.submission.findUnique({
    where: {
      assignmentId_studentId: { assignmentId: assignment.id, studentId },
    },
  });
  return (
    <StudentSubmission
      assignment={{
        id: assignment.id,
        type: assignment.type,
        language: assignment.language,
        starterCode: assignment.starterCode,
        maxPoints: assignment.maxPoints,
        hasTests: !!assignment.testCases,
      }}
      submission={submission}
    />
  );
}

async function TeacherView({
  assignmentId,
  maxPoints,
  assignmentType,
  hasKey,
  aiGrading,
}: {
  assignmentId: string;
  maxPoints: number;
  assignmentType: "TEXT" | "FILE" | "CODE";
  hasKey: boolean;
  aiGrading: boolean;
}) {
  const submissions = await prisma.submission.findMany({
    where: { assignmentId },
    orderBy: { submittedAt: "desc" },
    include: { student: { select: { name: true, email: true } } },
  });
  return (
    <TeacherSubmissions
      submissions={submissions}
      maxPoints={maxPoints}
      assignmentType={assignmentType}
      hasKey={hasKey}
      aiGrading={aiGrading}
    />
  );
}
