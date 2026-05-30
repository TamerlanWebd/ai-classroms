"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { Triangle, Diamond, Circle, Square, Trophy, Users, Crown } from "lucide-react";
import {
  getLiveState,
  startLiveSession,
  advanceLiveSession,
  submitLiveAnswer,
  type LiveState,
} from "@/lib/actions/live";

const OPTION_STYLES = [
  { bg: "bg-red-500", hover: "hover:bg-red-600", Icon: Triangle },
  { bg: "bg-blue-500", hover: "hover:bg-blue-600", Icon: Diamond },
  { bg: "bg-amber-500", hover: "hover:bg-amber-600", Icon: Circle },
  { bg: "bg-green-600", hover: "hover:bg-green-700", Icon: Square },
];

export function LiveRoom({
  sessionId,
  courseId,
  initialState,
}: {
  sessionId: string;
  courseId: string;
  initialState: LiveState;
}) {
  const router = useRouter();
  const [state, setState] = useState<LiveState>(initialState);
  const [now, setNow] = useState(Date.now());
  const busy = useRef(false);

  // Poll the session state.
  const poll = useCallback(async () => {
    const res = await getLiveState(sessionId);
    if (res.ok && res.state) setState(res.state);
  }, [sessionId]);

  useEffect(() => {
    const id = setInterval(poll, 1500);
    return () => clearInterval(id);
  }, [poll]);

  // Local clock for the countdown.
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, []);

  const secondsLeft =
    state.status === "QUESTION" && state.questionStartedAt
      ? Math.max(
          0,
          Math.ceil(
            state.timeLimit -
              (now - new Date(state.questionStartedAt).getTime()) / 1000,
          ),
        )
      : 0;

  async function host(action: () => Promise<void>) {
    if (busy.current) return;
    busy.current = true;
    try {
      await action();
      await poll();
    } finally {
      busy.current = false;
    }
  }

  async function answer(i: number) {
    if (state.myAnswered) return;
    // Optimistic lock
    setState((s) => ({ ...s, myAnswered: true, mySelectedIndex: i }));
    await submitLiveAnswer(sessionId, i);
    await poll();
  }

  // ---------- ENDED ----------
  if (state.status === "ENDED") {
    return <Podium state={state} onExit={() => router.push(`/courses/${courseId}/classwork`)} />;
  }

  // ---------- LOBBY ----------
  if (state.status === "LOBBY") {
    return (
      <div className="mx-auto max-w-2xl space-y-6 text-center">
        <h1 className="text-2xl font-medium text-ink">{state.quizTitle}</h1>
        <div className="gc-card p-8">
          <p className="text-sm text-ink-muted">PIN для входа</p>
          <p className="my-2 font-mono text-5xl font-bold tracking-widest text-primary">
            {state.pin}
          </p>
          <div className="mt-4 flex items-center justify-center gap-2 text-ink-muted">
            <Users size={18} /> {state.playerCount} участников
          </div>
        </div>
        <Leaderboard players={state.leaderboard} title="Участники" showScore={false} />
        {state.isHost ? (
          <button
            className="gc-btn-primary w-full py-3 text-lg"
            onClick={() => host(() => startLiveSession(sessionId))}
            disabled={state.playerCount === 0}
          >
            Начать игру
          </button>
        ) : (
          <p className="animate-pulse text-ink-muted">Ждём, пока учитель начнёт…</p>
        )}
      </div>
    );
  }

  const q = state.question;

  // ---------- QUESTION ----------
  if (state.status === "QUESTION" && q) {
    return (
      <div className="mx-auto max-w-3xl space-y-4">
        <div className="flex items-center justify-between">
          <span className="text-sm text-ink-muted">
            Вопрос {state.currentIndex + 1}/{state.total}
          </span>
          <span
            className={`flex h-12 w-12 items-center justify-center rounded-full text-lg font-bold text-white ${
              secondsLeft <= 5 ? "bg-red-500" : "bg-primary"
            }`}
          >
            {secondsLeft}
          </span>
        </div>

        <div className="gc-card p-6 text-center">
          <h2 className="text-xl font-medium text-ink">{q.text}</h2>
        </div>

        {state.isHost ? (
          <>
            <div className="grid grid-cols-2 gap-3">
              {q.options.map((opt, i) => {
                const s = OPTION_STYLES[i];
                return (
                  <div
                    key={i}
                    className={`flex items-center gap-3 rounded-lg p-4 text-white ${s.bg}`}
                  >
                    <s.Icon size={20} fill="white" />
                    <span className="font-medium">{opt}</span>
                  </div>
                );
              })}
            </div>
            <button
              className="gc-btn-primary w-full py-3"
              onClick={() => host(() => advanceLiveSession(sessionId))}
            >
              Показать результаты
            </button>
          </>
        ) : state.myAnswered ? (
          <div className="gc-card p-8 text-center">
            <p className="text-lg font-medium text-ink">Ответ принят!</p>
            <p className="text-ink-muted">Ждём остальных…</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            {q.options.map((opt, i) => {
              const s = OPTION_STYLES[i];
              return (
                <button
                  key={i}
                  onClick={() => answer(i)}
                  className={`flex min-h-[88px] items-center gap-3 rounded-lg p-4 text-left text-white transition-transform active:scale-95 ${s.bg} ${s.hover}`}
                >
                  <s.Icon size={24} fill="white" />
                  <span className="text-lg font-medium">{opt}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  // ---------- RESULTS ----------
  if (state.status === "RESULTS" && q) {
    const totalAnswers = (state.distribution ?? []).reduce((a, b) => a + b, 0) || 1;
    return (
      <div className="mx-auto max-w-3xl space-y-4">
        <span className="text-sm text-ink-muted">
          Вопрос {state.currentIndex + 1}/{state.total}
        </span>
        <div className="gc-card p-6 text-center">
          <h2 className="text-xl font-medium text-ink">{q.text}</h2>
        </div>

        {!state.isHost && state.myCorrect !== null && (
          <div
            className={`gc-card p-6 text-center ${
              state.myCorrect ? "bg-green-50" : "bg-red-50"
            }`}
          >
            <p className="text-2xl font-bold">
              {state.myCorrect ? "✅ Верно!" : "❌ Неверно"}
            </p>
            {state.myCorrect && (
              <p className="text-ink-muted">+{state.myPoints} очков</p>
            )}
          </div>
        )}

        <div className="space-y-2">
          {q.options.map((opt, i) => {
            const count = state.distribution?.[i] ?? 0;
            const pct = Math.round((count / totalAnswers) * 100);
            const isCorrect = i === q.correctIndex;
            const s = OPTION_STYLES[i];
            return (
              <div key={i} className="flex items-center gap-2">
                <div className={`flex h-8 w-8 items-center justify-center rounded text-white ${s.bg}`}>
                  <s.Icon size={16} fill="white" />
                </div>
                <div className="flex-1">
                  <div className="flex justify-between text-sm">
                    <span className={isCorrect ? "font-semibold text-green-700" : "text-ink"}>
                      {opt} {isCorrect && "✓"}
                    </span>
                    <span className="text-ink-muted">{count}</span>
                  </div>
                  <div className="mt-1 h-2 overflow-hidden rounded bg-gray-100">
                    <div
                      className={isCorrect ? "h-full bg-green-600" : "h-full bg-gray-400"}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <Leaderboard players={state.leaderboard} title="Таблица лидеров" />

        {state.isHost && (
          <button
            className="gc-btn-primary w-full py-3"
            onClick={() => host(() => advanceLiveSession(sessionId))}
          >
            {state.currentIndex + 1 >= state.total ? "Завершить игру" : "Следующий вопрос"}
          </button>
        )}
      </div>
    );
  }

  return <p className="text-center text-ink-muted">Загрузка…</p>;
}

function Leaderboard({
  players,
  title,
  showScore = true,
}: {
  players: { nickname: string; score: number; isMe: boolean }[];
  title: string;
  showScore?: boolean;
}) {
  return (
    <div className="gc-card p-4">
      <h3 className="mb-2 text-sm font-medium text-ink-muted">{title}</h3>
      <div className="space-y-1">
        {players.map((p, i) => (
          <div
            key={i}
            className={`flex items-center gap-2 rounded px-2 py-1.5 ${
              p.isMe ? "bg-primary-light" : ""
            }`}
          >
            <span className="w-6 text-center text-sm font-semibold text-ink-muted">
              {i + 1}
            </span>
            <span className="flex-1 text-sm text-ink">
              {p.nickname} {p.isMe && "(вы)"}
            </span>
            {showScore && (
              <span className="text-sm font-semibold text-primary">{p.score}</span>
            )}
          </div>
        ))}
        {players.length === 0 && (
          <p className="py-2 text-center text-sm text-ink-muted">Пока никого</p>
        )}
      </div>
    </div>
  );
}

function Podium({ state, onExit }: { state: LiveState; onExit: () => void }) {
  const top = state.leaderboard.slice(0, 3);
  const heights = ["h-32", "h-40", "h-24"];
  const order = [1, 0, 2]; // visual: 2nd, 1st, 3rd
  return (
    <div className="mx-auto max-w-2xl space-y-6 text-center">
      <div className="flex items-center justify-center gap-2">
        <Trophy className="text-amber-500" size={28} />
        <h1 className="text-2xl font-medium text-ink">Игра окончена!</h1>
      </div>

      <div className="flex items-end justify-center gap-3">
        {order.map((idx) => {
          const p = top[idx];
          if (!p) return <div key={idx} className="w-24" />;
          return (
            <div key={idx} className="flex w-24 flex-col items-center">
              {idx === 0 && <Crown className="mb-1 text-amber-500" size={24} />}
              <div className="mb-1 text-sm font-medium text-ink">{p.nickname}</div>
              <div className="mb-1 text-xs text-primary">{p.score}</div>
              <div
                className={`w-full rounded-t-lg ${heights[idx]} flex items-start justify-center pt-2 text-2xl font-bold text-white ${
                  idx === 0 ? "bg-amber-500" : idx === 1 ? "bg-gray-400" : "bg-amber-700"
                }`}
              >
                {idx + 1}
              </div>
            </div>
          );
        })}
      </div>

      <Leaderboard players={state.leaderboard} title="Финальный рейтинг" />

      <button className="gc-btn-outline" onClick={onExit}>
        Вернуться к заданиям
      </button>
    </div>
  );
}
