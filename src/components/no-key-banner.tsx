import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { KeyRound } from "lucide-react";

/** Shown where an AI feature would be, when the teacher has no API key. */
export async function NoKeyBanner({ compact }: { compact?: boolean }) {
  const t = await getTranslations("ai");
  return (
    <div
      className={`flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50 ${
        compact ? "p-3" : "p-4"
      }`}
    >
      <KeyRound className="mt-0.5 shrink-0 text-amber-600" size={20} />
      <div className="flex-1">
        <p className="font-medium text-amber-900">{t("noKeyTitle")}</p>
        {!compact && (
          <p className="mt-1 text-sm text-amber-800">{t("noKeyMessage")}</p>
        )}
        <Link
          href="/settings"
          className="mt-2 inline-block text-sm font-medium text-amber-900 underline"
        >
          {t("goToSettings")}
        </Link>
      </div>
    </div>
  );
}
