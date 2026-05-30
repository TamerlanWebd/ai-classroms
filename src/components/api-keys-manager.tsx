"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { KeyRound, Trash2, CheckCircle2, Info } from "lucide-react";
import { saveApiKey, removeApiKey } from "@/lib/actions/keys";
import type { AiProvider } from "@prisma/client";

export function ApiKeysManager({
  configured,
}: {
  configured: { provider: AiProvider; masked: string }[];
}) {
  const t = useTranslations("settings");
  const ta = useTranslations("ai");

  return (
    <div className="space-y-4">
      <div className="rounded-md border border-blue-100 bg-blue-50 p-3 text-sm text-blue-900">
        <p className="flex items-center gap-2 font-medium">
          <Info size={16} /> {ta("noKeyTitle")}
        </p>
        <p className="mt-1">{ta("noKeyMessage")}</p>
      </div>

      <ProviderCard
        provider="GEMINI"
        title="Google Gemini"
        help={t("geminiHelp")}
        existing={configured.find((c) => c.provider === "GEMINI")?.masked}
      />
      <ProviderCard
        provider="GROQ"
        title="Groq"
        help={t("groqHelp")}
        existing={configured.find((c) => c.provider === "GROQ")?.masked}
      />
    </div>
  );
}

function ProviderCard({
  provider,
  title,
  help,
  existing,
}: {
  provider: AiProvider;
  title: string;
  help: string;
  existing?: string;
}) {
  const t = useTranslations("settings");
  const [key, setKey] = useState("");
  const [status, setStatus] = useState<"idle" | "saving" | "ok" | "invalid">(
    "idle",
  );

  async function save() {
    setStatus("saving");
    const res = await saveApiKey(provider, key);
    if (res.ok) {
      setStatus("ok");
      setKey("");
    } else {
      setStatus("invalid");
    }
  }

  return (
    <div className="gc-card p-4">
      <div className="mb-2 flex items-center justify-between">
        <h3 className="flex items-center gap-2 font-medium text-ink">
          <KeyRound size={18} className="text-primary" /> {title}
        </h3>
        {existing && (
          <span className="flex items-center gap-1 text-xs text-green-700">
            <CheckCircle2 size={14} /> {t("currentKey")}: {existing}
          </span>
        )}
      </div>

      <details className="mb-3 rounded-md bg-gray-50 p-2 text-sm text-ink-muted">
        <summary className="cursor-pointer font-medium">{t("onboarding")}</summary>
        <p className="mt-2">{help}</p>
      </details>

      <div className="flex gap-2">
        <input
          type="password"
          className="gc-input flex-1"
          placeholder={t("apiKey")}
          value={key}
          onChange={(e) => setKey(e.target.value)}
        />
        <button
          onClick={save}
          className="gc-btn-primary"
          disabled={status === "saving" || !key.trim()}
        >
          {status === "saving" ? t("validating") : t("saveKey")}
        </button>
        {existing && (
          <button
            onClick={() => removeApiKey(provider)}
            className="gc-btn-outline"
            title={t("removeKey")}
          >
            <Trash2 size={16} />
          </button>
        )}
      </div>

      {status === "ok" && (
        <p className="mt-2 text-sm text-green-700">{t("keySaved")}</p>
      )}
      {status === "invalid" && (
        <p className="mt-2 text-sm text-red-600">{t("keyInvalid")}</p>
      )}
    </div>
  );
}
