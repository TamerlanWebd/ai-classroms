"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Sparkles, ChevronDown, ChevronUp } from "lucide-react";
import { initials } from "@/lib/utils";
import { AiAnalysis } from "@/components/ai-analysis";
import { Markdown } from "@/components/markdown";
import { CodeEditor } from "@/components/code-editor";
import { useToast } from "@/components/toast";
import { TestResultsView, type TestResult } from "@/components/test-results";
import {
  gradeSubmissionManual,
  aiGradeSubmission,
} from "@/lib/actions/submissions";

type Sub = {
  id: string;
  content: string | null;
  fileName: string | null;
  fileUrl: string | null;
  language: string | null;
  grade: number | null;
  feedback: string | null;
  gradedBy: string | null;
  status: string;
  aiAnalysis: string | null;
  testResults: string | null;
  student: { name: string | null; email: string | null };
};

export function TeacherSubmissions({
  submissions,
  maxPoints,
  assignmentType,
  hasKey,
  aiGrading,
}: {
  submissions: Sub[];
  maxPoints: number;
  assignmentType: "TEXT" | "FILE" | "CODE";
  hasKey: boolean;
  aiGrading: boolean;
}) {
  const t = useTranslations("assignment");

  return (
    <div className="space-y-3">
      <h3 className="font-medium text-ink">
        {t("submissions")} ({submissions.length})
      </h3>
      {submissions.length === 0 && (
        <p className="text-sm text-ink-muted">{t("notSubmitted")}</p>
      )}
      {submissions.map((s) => (
        <SubmissionRow
          key={s.id}
          sub={s}
          maxPoints={maxPoints}
          assignmentType={assignmentType}
          hasKey={hasKey}
          aiGrading={aiGrading}
        />
      ))}
    </div>
  );
}

function SubmissionRow({
  sub,
  maxPoints,
  assignmentType,
  hasKey,
  aiGrading,
}: {
  sub: Sub;
  maxPoints: number;
  assignmentType: "TEXT" | "FILE" | "CODE";
  hasKey: boolean;
  aiGrading: boolean;
}) {
  const t = useTranslations("assignment");
  const ta = useTranslations("ai");
  const tc = useTranslations("common");
  const locale = useLocale();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [grade, setGrade] = useState(sub.grade?.toString() ?? "");
  const [feedback, setFeedback] = useState(sub.feedback ?? "");
  const [saving, setSaving] = useState(false);
  const [aiRunning, setAiRunning] = useState(false);
  const [error, setError] = useState("");

  async function saveManual() {
    setSaving(true);
    try {
      await gradeSubmissionManual(sub.id, Number(grade), feedback);
      toast.show(tc("gradedOk"), "success");
    } catch {
      toast.show(tc("errorGeneric"), "error");
    } finally {
      setSaving(false);
    }
  }

  async function runAi() {
    setAiRunning(true);
    setError("");
    const res = await aiGradeSubmission(sub.id, locale);
    setAiRunning(false);
    if (res.ok) {
      toast.show(tc("gradedOk"), "success");
    } else {
      const msg =
        res.error === "NO_API_KEY"
          ? ta("noKeyTitle")
          : res.error === "RATE_LIMITED"
            ? tc("rateLimited")
            : res.error === "NO_CONTENT"
              ? "В работе нет текста для проверки (документ не распознан)"
              : "Ошибка ИИ";
      setError(msg);
      toast.show(msg, "error");
    }
  }

  return (
    <div className="gc-card overflow-hidden">
      <button
        onClick={() => setOpen(!open)}
        className="flex w-full items-center gap-3 p-3 text-left"
      >
        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-primary text-sm font-medium uppercase text-white">
          {initials(sub.student.name)}
        </div>
        <div className="flex-1">
          <p className="text-sm font-medium text-ink">{sub.student.name}</p>
          <p className="text-xs text-ink-muted">
            {sub.status === "GRADED"
              ? `${t("graded")}: ${sub.grade}/${maxPoints} (${sub.gradedBy === "AI" ? "ИИ" : "учитель"})`
              : t("submitted")}
          </p>
        </div>
        {open ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
      </button>

      {open && (
        <div className="space-y-3 border-t border-gray-100 p-4">
          {/* Submission content */}
          {assignmentType === "CODE" && sub.content ? (
            <CodeEditor
              value={sub.content}
              language={sub.language ?? "python"}
              readOnly
              height={220}
            />
          ) : assignmentType === "FILE" ? (
            sub.fileUrl ? (
              <a href={sub.fileUrl} className="text-primary underline" target="_blank">
                📎 {sub.fileName}
              </a>
            ) : (
              <p className="text-sm text-ink-muted">{t("notSubmitted")}</p>
            )
          ) : (
            <div className="rounded-md bg-gray-50 p-3 text-sm">
              <p className="whitespace-pre-wrap">{sub.content}</p>
            </div>
          )}

          {/* Attached document (for non-FILE types that also have an attachment) */}
          {assignmentType !== "FILE" && sub.fileName && (
            <a
              href={sub.fileUrl ?? "#"}
              target="_blank"
              className="inline-flex items-center gap-1 text-sm text-primary underline"
            >
              📎 {sub.fileName}
            </a>
          )}

          {/* Test results if present */}
          {sub.testResults && (
            <TestResultsView
              results={JSON.parse(sub.testResults) as TestResult[]}
            />
          )}

          {/* AI analysis if present */}
          {sub.aiAnalysis && <AiAnalysis raw={sub.aiAnalysis} />}

          {/* AI grade button */}
          {aiGrading && (
            <div>
              {!hasKey ? (
                <p className="rounded-md border border-amber-200 bg-amber-50 p-2 text-xs text-amber-800">
                  {ta("noKeyTitle")} — {ta("goToSettings")}
                </p>
              ) : (
                <button
                  onClick={runAi}
                  className="gc-btn-outline"
                  disabled={aiRunning}
                >
                  <Sparkles size={16} />
                  {aiRunning
                    ? ta("generating")
                    : assignmentType === "CODE"
                      ? t("reviewWithAi")
                      : t("gradeWithAi")}
                </button>
              )}
              {error && <p className="mt-1 text-sm text-red-600">{error}</p>}
            </div>
          )}

          {/* Manual grading */}
          <div className="flex items-end gap-2 border-t border-gray-100 pt-3">
            <div className="w-28">
              <label className="gc-label">{t("grade")}</label>
              <input
                type="number"
                className="gc-input"
                max={maxPoints}
                value={grade}
                onChange={(e) => setGrade(e.target.value)}
              />
            </div>
            <div className="flex-1">
              <label className="gc-label">{t("feedback")}</label>
              <input
                className="gc-input"
                value={feedback}
                onChange={(e) => setFeedback(e.target.value)}
              />
            </div>
            <button
              onClick={saveManual}
              className="gc-btn-primary"
              disabled={saving || grade === ""}
            >
              {t("saveGrade")}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
