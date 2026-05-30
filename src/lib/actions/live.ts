"use server";

import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";

const BASE_POINTS = 500;
const SPEED_BONUS = 500;

function genPin(): string {
  return String(Math.floor(100000 + Math.random() * 900000));
}

/** Verify the user is the course teacher or an enrolled student. */
async function assertCourseAccess(courseId: string, userId: string) {
  const course = await prisma.course.findFirst({
    where: {
      id: courseId,
      OR: [{ teacherId: userId }, { enrollments: { some: { userId } } }],
    },
    select: { id: true, teacherId: true },
  });
  if (!course) throw new Error("FORBIDDEN");
  return course;
}

/** Teacher starts a new live session for a quiz. */
export async function createLiveSession(
  quizId: string,
): Promise<{ ok: boolean; sessionId?: string; error?: string }> {
  const user = await requireUser();
  const quiz = await prisma.quiz.findUnique({
    where: { id: quizId },
    include: { course: { select: { teacherId: true } }, _count: { select: { questions: true } } },
  });
  if (!quiz) return { ok: false, error: "NOT_FOUND" };
  if (quiz.course.teacherId !== user.id) return { ok: false, error: "FORBIDDEN" };
  if (quiz._count.questions === 0) return { ok: false, error: "NO_QUESTIONS" };

  // End any prior active sessions for this quiz.
  await prisma.liveSession.updateMany({
    where: { quizId, status: { not: "ENDED" } },
    data: { status: "ENDED" },
  });

  let pin = genPin();
  while (await prisma.liveSession.findUnique({ where: { pin } })) pin = genPin();

  const session = await prisma.liveSession.create({
    data: {
      quizId,
      courseId: quiz.courseId,
      hostId: user.id,
      pin,
      status: "LOBBY",
    },
  });
  return { ok: true, sessionId: session.id };
}

/** A participant joins a live session (by id). */
export async function joinLiveSession(
  sessionId: string,
): Promise<{ ok: boolean; error?: string }> {
  const user = await requireUser();
  const session = await prisma.liveSession.findUnique({ where: { id: sessionId } });
  if (!session) return { ok: false, error: "NOT_FOUND" };
  if (session.status === "ENDED") return { ok: false, error: "ENDED" };
  await assertCourseAccess(session.courseId, user.id);

  // Host doesn't join as a player.
  if (session.hostId === user.id) return { ok: true };

  await prisma.livePlayer.upsert({
    where: { sessionId_userId: { sessionId, userId: user.id } },
    update: {},
    create: {
      sessionId,
      userId: user.id,
      nickname: user.name ?? "Игрок",
    },
  });
  return { ok: true };
}

/** Find an active session for a quiz (for the "join live" button). */
export async function getActiveSessionForQuiz(quizId: string) {
  const session = await prisma.liveSession.findFirst({
    where: { quizId, status: { not: "ENDED" } },
    orderBy: { createdAt: "desc" },
    select: { id: true, status: true },
  });
  return session;
}

/** Host: start the quiz (LOBBY -> first QUESTION). */
export async function startLiveSession(sessionId: string) {
  const user = await requireUser();
  const session = await prisma.liveSession.findUnique({ where: { id: sessionId } });
  if (!session || session.hostId !== user.id) throw new Error("FORBIDDEN");
  await prisma.liveSession.update({
    where: { id: sessionId },
    data: { status: "QUESTION", currentIndex: 0, questionStartedAt: new Date() },
  });
}

/** Host: advance (QUESTION -> RESULTS, RESULTS -> next QUESTION or ENDED). */
export async function advanceLiveSession(sessionId: string) {
  const user = await requireUser();
  const session = await prisma.liveSession.findUnique({
    where: { id: sessionId },
    include: { quiz: { include: { _count: { select: { questions: true } } } } },
  });
  if (!session || session.hostId !== user.id) throw new Error("FORBIDDEN");

  const total = session.quiz._count.questions;
  if (session.status === "QUESTION") {
    await prisma.liveSession.update({
      where: { id: sessionId },
      data: { status: "RESULTS" },
    });
  } else if (session.status === "RESULTS") {
    const next = session.currentIndex + 1;
    if (next >= total) {
      await prisma.liveSession.update({
        where: { id: sessionId },
        data: { status: "ENDED" },
      });
    } else {
      await prisma.liveSession.update({
        where: { id: sessionId },
        data: { status: "QUESTION", currentIndex: next, questionStartedAt: new Date() },
      });
    }
  }
}

/** Player submits an answer for the current question. */
export async function submitLiveAnswer(
  sessionId: string,
  selectedIndex: number,
): Promise<{ ok: boolean; error?: string }> {
  const user = await requireUser();
  const session = await prisma.liveSession.findUnique({
    where: { id: sessionId },
    include: { quiz: { include: { questions: { orderBy: { order: "asc" } } } } },
  });
  if (!session) return { ok: false, error: "NOT_FOUND" };
  if (session.status !== "QUESTION") return { ok: false, error: "NOT_ACCEPTING" };

  const player = await prisma.livePlayer.findUnique({
    where: { sessionId_userId: { sessionId, userId: user.id } },
  });
  if (!player) return { ok: false, error: "NOT_PLAYER" };

  // Already answered this question?
  const existing = await prisma.liveAnswer.findUnique({
    where: {
      sessionId_playerId_questionIndex: {
        sessionId,
        playerId: player.id,
        questionIndex: session.currentIndex,
      },
    },
  });
  if (existing) return { ok: true };

  const question = session.quiz.questions[session.currentIndex];
  if (!question) return { ok: false, error: "NO_QUESTION" };

  const correct = selectedIndex === question.correctIndex;
  const elapsed = session.questionStartedAt
    ? (Date.now() - new Date(session.questionStartedAt).getTime()) / 1000
    : session.timeLimit;
  const ratio = Math.max(0, 1 - elapsed / session.timeLimit);
  const points = correct ? Math.round(BASE_POINTS + SPEED_BONUS * ratio) : 0;

  await prisma.liveAnswer.create({
    data: {
      sessionId,
      playerId: player.id,
      questionIndex: session.currentIndex,
      selectedIndex,
      correct,
      points,
    },
  });
  if (points > 0) {
    await prisma.livePlayer.update({
      where: { id: player.id },
      data: { score: { increment: points } },
    });
  }
  return { ok: true };
}

export interface LiveState {
  status: string;
  currentIndex: number;
  total: number;
  timeLimit: number;
  questionStartedAt: string | null;
  pin: string;
  isHost: boolean;
  playerCount: number;
  question: { text: string; options: string[]; correctIndex: number | null } | null;
  leaderboard: { nickname: string; score: number; isMe: boolean }[];
  myAnswered: boolean;
  mySelectedIndex: number | null;
  myCorrect: boolean | null;
  myPoints: number | null;
  distribution: number[] | null;
  quizTitle: string;
}

/** Polled by both host and players to render the current state. */
export async function getLiveState(
  sessionId: string,
): Promise<{ ok: boolean; state?: LiveState; error?: string }> {
  const user = await requireUser();
  const session = await prisma.liveSession.findUnique({
    where: { id: sessionId },
    include: {
      quiz: { include: { questions: { orderBy: { order: "asc" } } } },
      players: { orderBy: { score: "desc" } },
      answers: true,
    },
  });
  if (!session) return { ok: false, error: "NOT_FOUND" };

  const isHost = session.hostId === user.id;
  const total = session.quiz.questions.length;
  const q = session.quiz.questions[session.currentIndex];

  const showQuestion = session.status === "QUESTION" || session.status === "RESULTS";
  const showAnswer = session.status === "RESULTS" || session.status === "ENDED";

  const me = session.players.find((p) => p.userId === user.id);
  const myAnswer = me
    ? session.answers.find(
        (a) => a.playerId === me.id && a.questionIndex === session.currentIndex,
      )
    : undefined;

  // Distribution for current question (RESULTS).
  let distribution: number[] | null = null;
  if (session.status === "RESULTS" && q) {
    const opts = JSON.parse(q.options) as string[];
    distribution = opts.map(
      (_, i) =>
        session.answers.filter(
          (a) => a.questionIndex === session.currentIndex && a.selectedIndex === i,
        ).length,
    );
  }

  return {
    ok: true,
    state: {
      status: session.status,
      currentIndex: session.currentIndex,
      total,
      timeLimit: session.timeLimit,
      questionStartedAt: session.questionStartedAt?.toISOString() ?? null,
      pin: session.pin,
      isHost,
      playerCount: session.players.length,
      quizTitle: session.quiz.title,
      question:
        showQuestion && q
          ? {
              text: q.text,
              options: JSON.parse(q.options) as string[],
              correctIndex: showAnswer ? q.correctIndex : null,
            }
          : null,
      leaderboard: session.players.slice(0, 20).map((p) => ({
        nickname: p.nickname,
        score: p.score,
        isMe: p.userId === user.id,
      })),
      myAnswered: !!myAnswer,
      mySelectedIndex: myAnswer?.selectedIndex ?? null,
      myCorrect: myAnswer?.correct ?? null,
      myPoints: myAnswer?.points ?? null,
      distribution,
    },
  };
}
