"use client";

import { useTranslations } from "next-intl";
import { Markdown } from "@/components/markdown";
import { AlertTriangle, CheckCircle2, Info, Lightbulb } from "lucide-react";

type CodeReview = {
  score: number;
  summary: string;
  bigO?: string;
  issues: { severity: "info" | "warning" | "critical"; line?: number; message: string }[];
  strengths: string[];
  suggestions: string[];
};

type TextResult = {
  score: number;
  feedback: string;
  rubricBreakdown?: { criterion: string; score: number; comment: string }[];
};

type Detection = { aiLikelihood: number; reasoning: string } | null;

export function AiAnalysis({ raw }: { raw: string }) {
  const t = useTranslations("ai");
  let data: { type: string; review?: CodeReview; result?: TextResult; detection?: Detection };
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }

  return (
    <div className="space-y-4">
      {data.type === "code" && data.review && (
        <CodeReviewView review={data.review} t={t} />
      )}
      {data.type === "text" && data.result && (
        <TextResultView result={data.result} />
      )}
      {data.detection && <DetectionView detection={data.detection} t={t} />}
    </div>
  );
}

function severityIcon(s: string) {
  if (s === "critical") return <AlertTriangle size={16} className="text-red-600" />;
  if (s === "warning") return <AlertTriangle size={16} className="text-amber-600" />;
  return <Info size={16} className="text-blue-600" />;
}

function CodeReviewView({
  review,
  t,
}: {
  review: CodeReview;
  t: ReturnType<typeof useTranslations>;
}) {
  return (
    <div className="rounded-lg border border-gray-200 p-4">
      <div className="mb-2 flex items-center justify-between">
        <h4 className="font-medium text-ink">{t("codeReview")}</h4>
        <span className="rounded-full bg-primary-light px-3 py-1 text-sm font-semibold text-primary">
          {review.score}/100
        </span>
      </div>
      <p className="mb-3 text-sm text-ink">{review.summary}</p>
      {review.bigO && (
        <p className="mb-3 text-sm text-ink-muted">
          <strong>{t("complexity")}:</strong> {review.bigO}
        </p>
      )}
      {review.issues?.length > 0 && (
        <div className="mb-3">
          <p className="mb-1 text-xs font-medium uppercase text-ink-muted">
            {t("issues")}
          </p>
          <ul className="space-y-1">
            {review.issues.map((iss, i) => (
              <li key={i} className="flex items-start gap-2 text-sm">
                {severityIcon(iss.severity)}
                <span>
                  {iss.line ? `Строка ${iss.line}: ` : ""}
                  {iss.message}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {review.strengths?.length > 0 && (
        <div className="mb-3">
          <p className="mb-1 text-xs font-medium uppercase text-ink-muted">
            {t("strengths")}
          </p>
          <ul className="space-y-1">
            {review.strengths.map((s, i) => (
              <li key={i} className="flex items-start gap-2 text-sm">
                <CheckCircle2 size={16} className="text-green-600" /> {s}
              </li>
            ))}
          </ul>
        </div>
      )}
      {review.suggestions?.length > 0 && (
        <div>
          <p className="mb-1 text-xs font-medium uppercase text-ink-muted">
            {t("suggestions")}
          </p>
          <ul className="space-y-1">
            {review.suggestions.map((s, i) => (
              <li key={i} className="flex items-start gap-2 text-sm">
                <Lightbulb size={16} className="text-amber-500" /> {s}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function TextResultView({ result }: { result: TextResult }) {
  return (
    <div className="rounded-lg border border-gray-200 p-4">
      <div className="prose-gc">
        <Markdown content={result.feedback} />
      </div>
      {result.rubricBreakdown && result.rubricBreakdown.length > 0 && (
        <table className="mt-3 w-full text-sm">
          <tbody>
            {result.rubricBreakdown.map((r, i) => (
              <tr key={i} className="border-t border-gray-100">
                <td className="py-1 pr-2 font-medium">{r.criterion}</td>
                <td className="py-1 pr-2 text-primary">{r.score}/100</td>
                <td className="py-1 text-ink-muted">{r.comment}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

function DetectionView({
  detection,
  t,
}: {
  detection: { aiLikelihood: number; reasoning: string };
  t: ReturnType<typeof useTranslations>;
}) {
  const color =
    detection.aiLikelihood > 70
      ? "text-red-600"
      : detection.aiLikelihood > 40
        ? "text-amber-600"
        : "text-green-600";
  return (
    <div className="rounded-lg border border-gray-200 p-4">
      <div className="flex items-center justify-between">
        <h4 className="font-medium text-ink">{t("aiDetection")}</h4>
        <span className={`text-lg font-semibold ${color}`}>
          {detection.aiLikelihood}%
        </span>
      </div>
      <p className="mt-1 text-sm text-ink-muted">{detection.reasoning}</p>
      <p className="mt-2 text-xs italic text-ink-muted">{t("aiDetectionNote")}</p>
    </div>
  );
}
