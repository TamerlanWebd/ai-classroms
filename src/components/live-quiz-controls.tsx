"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Radio, Play } from "lucide-react";
import { createLiveSession } from "@/lib/actions/live";
import { useToast } from "@/components/toast";

export function LiveQuizControls({
  courseId,
  quizId,
  isTeacher,
  activeSessionId,
}: {
  courseId: string;
  quizId: string;
  isTeacher: boolean;
  activeSessionId: string | null;
}) {
  const router = useRouter();
  const toast = useToast();
  const [loading, setLoading] = useState(false);

  async function startLive() {
    setLoading(true);
    const res = await createLiveSession(quizId);
    setLoading(false);
    if (res.ok && res.sessionId) {
      router.push(`/courses/${courseId}/live/${res.sessionId}`);
    } else {
      toast.show(
        res.error === "NO_QUESTIONS" ? "В тесте нет вопросов" : "Не удалось запустить",
        "error",
      );
    }
  }

  return (
    <div className="gc-card flex items-center justify-between gap-3 border-l-4 border-l-purple-500 p-4">
      <div className="flex items-center gap-2">
        <Radio className="text-purple-600" size={20} />
        <div>
          <p className="font-medium text-ink">Live-квиз</p>
          <p className="text-xs text-ink-muted">
            Играйте классом в реальном времени с очками за скорость
          </p>
        </div>
      </div>

      {isTeacher ? (
        <button onClick={startLive} disabled={loading} className="gc-btn-primary">
          <Play size={16} /> {loading ? "…" : "Запустить Live"}
        </button>
      ) : activeSessionId ? (
        <button
          onClick={() => router.push(`/courses/${courseId}/live/${activeSessionId}`)}
          className="gc-btn-primary"
        >
          <Radio size={16} /> Войти в Live
        </button>
      ) : (
        <span className="text-sm text-ink-muted">Сессия не запущена</span>
      )}
    </div>
  );
}
