"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { CheckCircle2, XCircle } from "lucide-react";
import { submitQuizAttempt } from "@/lib/actions/quiz";

type Question = {
  id: string;
  text: string;
  options: string[];
  correctIndex: number;
  explanation: string | null;
};

export function QuizRunner({
  quizId,
  questions,
}: {
  quizId: string;
  questions: Question[];
}) {
  const t = useTranslations("quiz");
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [submitted, setSubmitted] = useState(false);
  const [result, setResult] = useState<{ score: number; max: number } | null>(
    null,
  );

  async function submit() {
    const res = await submitQuizAttempt(quizId, answers);
    setResult({ score: res.score, max: res.max });
    setSubmitted(true);
  }

  return (
    <div className="space-y-4">
      {result && (
        <div className="gc-card bg-primary-light p-4 text-center">
          <p className="text-sm text-ink-muted">{t("yourScore")}</p>
          <p className="text-3xl font-semibold text-primary">
            {result.score} / {result.max}
          </p>
        </div>
      )}

      {questions.map((q, qi) => (
        <div key={q.id} className="gc-card p-4">
          <p className="mb-3 font-medium text-ink">
            {qi + 1}. {q.text}
          </p>
          <div className="space-y-2">
            {q.options.map((opt, oi) => {
              const selected = answers[q.id] === oi;
              const isCorrect = oi === q.correctIndex;
              let cls = "border-gray-300";
              if (submitted) {
                if (isCorrect) cls = "border-green-500 bg-green-50";
                else if (selected) cls = "border-red-400 bg-red-50";
              } else if (selected) {
                cls = "border-primary bg-primary-light";
              }
              return (
                <button
                  key={oi}
                  disabled={submitted}
                  onClick={() => setAnswers({ ...answers, [q.id]: oi })}
                  className={`flex w-full items-center gap-2 rounded-md border px-3 py-2 text-left text-sm ${cls}`}
                >
                  {submitted && isCorrect && (
                    <CheckCircle2 size={16} className="text-green-600" />
                  )}
                  {submitted && selected && !isCorrect && (
                    <XCircle size={16} className="text-red-500" />
                  )}
                  <span>{opt}</span>
                </button>
              );
            })}
          </div>
          {submitted && q.explanation && (
            <p className="mt-2 rounded-md bg-gray-50 p-2 text-xs text-ink-muted">
              <strong>{t("explanation")}:</strong> {q.explanation}
            </p>
          )}
        </div>
      ))}

      {!submitted && (
        <button
          onClick={submit}
          className="gc-btn-primary w-full"
          disabled={Object.keys(answers).length < questions.length}
        >
          {t("submit")}
        </button>
      )}
    </div>
  );
}
