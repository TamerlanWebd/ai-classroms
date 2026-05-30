import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireUser, getCourseForUser } from "@/lib/session";
import { QuizRunner } from "@/components/quiz-runner";
import { getActiveSessionForQuiz } from "@/lib/actions/live";
import { LiveQuizControls } from "@/components/live-quiz-controls";

export default async function QuizPage({
  params,
}: {
  params: Promise<{ id: string; qid: string }>;
}) {
  const { id, qid } = await params;
  const user = await requireUser();
  const access = await getCourseForUser(id, user.id);
  if (!access) notFound();

  const quiz = await prisma.quiz.findUnique({
    where: { id: qid },
    include: { questions: { orderBy: { order: "asc" } } },
  });
  if (!quiz || quiz.courseId !== id) notFound();

  const questions = quiz.questions.map((q) => ({
    id: q.id,
    text: q.text,
    options: JSON.parse(q.options) as string[],
    correctIndex: q.correctIndex,
    explanation: q.explanation,
  }));

  const activeSession = await getActiveSessionForQuiz(qid);

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <h1 className="text-xl font-medium text-ink">{quiz.title}</h1>
      <LiveQuizControls
        courseId={id}
        quizId={qid}
        isTeacher={access.isTeacher}
        activeSessionId={activeSession?.id ?? null}
      />
      <QuizRunner quizId={qid} questions={questions} />
    </div>
  );
}
