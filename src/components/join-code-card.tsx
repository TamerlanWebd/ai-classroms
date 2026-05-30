"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Copy, Check } from "lucide-react";

export function JoinCodeCard({ code }: { code: string }) {
  const t = useTranslations("courses");
  const [copied, setCopied] = useState(false);

  function copy() {
    navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <div className="gc-card p-4">
      <h3 className="mb-1 text-sm font-medium text-ink-muted">
        {t("joinCode")}
      </h3>
      <div className="flex items-center justify-between">
        <span className="font-mono text-2xl font-semibold tracking-wider text-primary">
          {code}
        </span>
        <button
          onClick={copy}
          className="text-ink-muted hover:text-primary"
          title="Copy"
        >
          {copied ? <Check size={20} /> : <Copy size={20} />}
        </button>
      </div>
    </div>
  );
}
