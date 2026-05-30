"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Play, Upload, Send, FlaskConical } from "lucide-react";
import { CodeEditor } from "@/components/code-editor";
import { AiAnalysis } from "@/components/ai-analysis";
import { Markdown } from "@/components/markdown";
import { useToast } from "@/components/toast";
import { TestResultsView, type TestResult } from "@/components/test-results";
import { submitWork, runCodeAction } from "@/lib/actions/submissions";
import { runAssignmentTests } from "@/lib/actions/tests";

type Submission = {
  id: string;
  content: string | null;
  fileName: string | null;
  fileUrl: string | null;
  grade: number | null;
  feedback: string | null;
  gradedBy: string | null;
  status: string;
  aiAnalysis: string | null;
  testResults: string | null;
};

export function StudentSubmission({
  assignment,
  submission,
}: {
  assignment: {
    id: string;
    type: "TEXT" | "FILE" | "CODE";
    language: string | null;
    starterCode: string | null;
    maxPoints: number;
    hasTests: boolean;
  };
  submission: Submission | null;
}) {
  const t = useTranslations("assignment");
  const tc = useTranslations("common");
  const toast = useToast();
  const [content, setContent] = useState(
    submission?.content ?? assignment.starterCode ?? "",
  );
  const [fileName, setFileName] = useState(submission?.fileName ?? "");
  const [fileUrl, setFileUrl] = useState(submission?.fileUrl ?? "");
  const [attachmentText, setAttachmentText] = useState("");
  const [uploading, setUploading] = useState(false);
  const [output, setOutput] = useState<string | null>(null);
  const [running, setRunning] = useState(false);
  const [testRunning, setTestRunning] = useState(false);
  const [tests, setTests] = useState<TestResult[] | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(submission?.status === "SUBMITTED" || submission?.status === "GRADED");

  const graded = submission?.status === "GRADED" && submission.grade !== null;

  async function run() {
    setRunning(true);
    setOutput(null);
    const res = await runCodeAction(assignment.language ?? "python", content);
    setRunning(false);
    if (res.ok) {
      setOutput(
        (res.stdout || "") + (res.stderr ? `\n[stderr]\n${res.stderr}` : "") +
          `\n[exit code: ${res.code}]`,
      );
    } else {
      const msg =
        res.error === "RATE_LIMITED" ? tc("rateLimited") : tc("errorGeneric");
      setOutput(msg);
      toast.show(msg, "error");
    }
  }

  async function runTests() {
    setTestRunning(true);
    setTests(null);
    const res = await runAssignmentTests(assignment.id, content);
    setTestRunning(false);
    if (res.ok && res.results) {
      setTests(res.results);
    } else {
      const msg =
        res.error === "RATE_LIMITED" ? tc("rateLimited") : tc("errorGeneric");
      toast.show(msg, "error");
    }
  }

  async function upload(file: File) {
    setUploading(true);
    const fd = new FormData();
    fd.append("file", file);
    const res = await fetch("/api/upload", { method: "POST", body: fd });
    setUploading(false);
    if (res.ok) {
      const data = await res.json();
      setFileName(data.fileName);
      setFileUrl(data.fileUrl);
      setAttachmentText(data.text ?? "");
    } else {
      toast.show(tc("errorGeneric"), "error");
    }
  }

  async function submit() {
    setSubmitting(true);
    await submitWork(assignment.id, {
      content: assignment.type === "FILE" ? undefined : content,
      language: assignment.type === "CODE" ? assignment.language ?? undefined : undefined,
      fileName: fileName || undefined,
      fileUrl: fileUrl || undefined,
      attachmentText: attachmentText || undefined,
    });
    setSubmitting(false);
    setDone(true);
    toast.show(tc("submittedOk"), "success");
  }

  return (
    <div className="gc-card p-4">
      <h3 className="mb-3 font-medium text-ink">{t("yourWork")}</h3>

      {graded && (
        <div className="mb-4 space-y-3">
          <div className="flex items-center gap-2 rounded-md bg-green-50 p-3">
            <span className="text-2xl font-semibold text-green-700">
              {submission.grade}/{assignment.maxPoints}
            </span>
            <span className="text-sm text-ink-muted">
              {t("graded")} ({submission.gradedBy === "AI" ? "ИИ" : "учитель"})
            </span>
          </div>
          {submission.feedback && (
            <div className="rounded-md border border-gray-200 p-3">
              <p className="mb-1 text-xs font-medium uppercase text-ink-muted">
                {t("feedback")}
              </p>
              <Markdown content={submission.feedback} />
            </div>
          )}
          {submission.testResults && (
            <TestResultsView
              results={JSON.parse(submission.testResults) as TestResult[]}
            />
          )}
          {submission.aiAnalysis && <AiAnalysis raw={submission.aiAnalysis} />}
        </div>
      )}

      {/* Input */}
      {assignment.type === "TEXT" && (
        <div className="space-y-3">
          <textarea
            className="gc-input"
            rows={8}
            placeholder={t("yourAnswer")}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            disabled={graded}
          />
          {!graded && (
            <AttachmentField
              t={t}
              fileName={fileName}
              fileUrl={fileUrl}
              uploading={uploading}
              hasText={!!attachmentText}
              onUpload={upload}
            />
          )}
        </div>
      )}

      {assignment.type === "CODE" && (
        <div className="space-y-3">
          <CodeEditor
            value={content}
            onChange={setContent}
            language={assignment.language ?? "python"}
            readOnly={graded}
          />
          <div className="flex flex-wrap gap-2">
            <button onClick={run} className="gc-btn-outline" disabled={running}>
              <Play size={16} /> {running ? t("running") : t("runCode")}
            </button>
            {assignment.hasTests && (
              <button
                onClick={runTests}
                className="gc-btn-outline"
                disabled={testRunning}
              >
                <FlaskConical size={16} />{" "}
                {testRunning ? t("running") : t("runTests")}
              </button>
            )}
          </div>
          {tests && <TestResultsView results={tests} />}
          {output !== null && (
            <div>
              <p className="mb-1 text-xs font-medium uppercase text-ink-muted">
                {t("output")}
              </p>
              <pre className="max-h-48 overflow-auto rounded-lg bg-gray-900 p-3 text-xs text-gray-100">
                {output}
              </pre>
            </div>
          )}
        </div>
      )}

      {assignment.type === "FILE" && !graded && (
        <AttachmentField
          t={t}
          fileName={fileName}
          fileUrl={fileUrl}
          uploading={uploading}
          hasText={!!attachmentText}
          onUpload={upload}
        />
      )}

      {/* For graded FILE submissions, show the attached file link. */}
      {graded && submission?.fileName && (
        <p className="mt-2 text-sm text-ink">
          📎{" "}
          {submission.fileUrl ? (
            <a href={submission.fileUrl} className="text-primary underline" target="_blank">
              {submission.fileName}
            </a>
          ) : (
            submission.fileName
          )}
        </p>
      )}

      {!graded && (
        <button
          onClick={submit}
          className="gc-btn-primary mt-4"
          disabled={submitting || uploading}
        >
          <Send size={16} />
          {done ? t("submitted") + " ✓ — " + t("submit") : t("submit")}
        </button>
      )}
    </div>
  );
}

function AttachmentField({
  t,
  fileName,
  fileUrl,
  uploading,
  hasText,
  onUpload,
}: {
  t: (key: string) => string;
  fileName: string;
  fileUrl: string;
  uploading: boolean;
  hasText: boolean;
  onUpload: (file: File) => void;
}) {
  return (
    <div>
      <label className="gc-btn-outline cursor-pointer">
        <Upload size={16} /> {uploading ? t("uploading") : t("attachDoc")}
        <input
          type="file"
          className="hidden"
          accept=".pdf,.docx,.txt,.md,.csv,.json,.rtf,.png,.jpg,.jpeg,.zip"
          onChange={(e) => e.target.files?.[0] && onUpload(e.target.files[0])}
          disabled={uploading}
        />
      </label>
      {fileName && (
        <div className="mt-2 text-sm">
          <p className="text-ink">
            📎{" "}
            {fileUrl ? (
              <a href={fileUrl} className="text-primary underline" target="_blank">
                {fileName}
              </a>
            ) : (
              fileName
            )}
          </p>
          {hasText && (
            <p className="mt-0.5 text-xs text-green-700">✓ {t("textExtracted")}</p>
          )}
        </div>
      )}
    </div>
  );
}
