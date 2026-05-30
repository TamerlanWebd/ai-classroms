"use client";

import { useTranslations } from "next-intl";
import { CheckCircle2, XCircle } from "lucide-react";

export type TestResult = {
  passed: boolean;
  stdin: string;
  expected: string;
  actual: string;
};

export function TestResultsView({ results }: { results: TestResult[] }) {
  const t = useTranslations("assignment");
  const passed = results.filter((r) => r.passed).length;

  return (
    <div className="rounded-lg border border-gray-200 p-3">
      <div className="mb-2 flex items-center justify-between">
        <h4 className="text-sm font-medium text-ink">{t("testResults")}</h4>
        <span
          className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
            passed === results.length
              ? "bg-green-100 text-green-700"
              : passed === 0
                ? "bg-red-100 text-red-700"
                : "bg-amber-100 text-amber-700"
          }`}
        >
          {passed}/{results.length} {t("testsPassed")}
        </span>
      </div>
      <div className="space-y-1">
        {results.map((r, i) => (
          <details key={i} className="rounded border border-gray-100 text-sm">
            <summary className="flex cursor-pointer items-center gap-2 p-2">
              {r.passed ? (
                <CheckCircle2 size={15} className="text-green-600" />
              ) : (
                <XCircle size={15} className="text-red-500" />
              )}
              <span>Тест {i + 1}</span>
            </summary>
            {!r.passed && (
              <div className="space-y-1 border-t border-gray-100 p-2 font-mono text-xs">
                {r.stdin && (
                  <p>
                    <span className="text-ink-muted">stdin:</span> {r.stdin}
                  </p>
                )}
                <p>
                  <span className="text-ink-muted">{t("expected")}:</span>{" "}
                  {r.expected}
                </p>
                <p>
                  <span className="text-ink-muted">{t("actual")}:</span>{" "}
                  {r.actual}
                </p>
              </div>
            )}
          </details>
        ))}
      </div>
    </div>
  );
}
