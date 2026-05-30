"use client";

import { useTransition } from "react";
import { useLocale } from "next-intl";
import { useRouter } from "next/navigation";
import { Globe } from "lucide-react";

const LABELS: Record<string, string> = { ru: "RU", kk: "KK", en: "EN" };

export function LocaleSwitcher() {
  const locale = useLocale();
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function change(next: string) {
    document.cookie = `locale=${next}; path=/; max-age=31536000`;
    startTransition(() => router.refresh());
  }

  return (
    <div className="relative flex items-center gap-1 rounded-md border border-gray-200 px-1">
      <Globe size={16} className="text-ink-muted" />
      {(["ru", "kk", "en"] as const).map((l) => (
        <button
          key={l}
          onClick={() => change(l)}
          disabled={pending}
          className={`rounded px-1.5 py-1 text-xs font-medium ${
            locale === l ? "bg-primary-light text-primary" : "text-ink-muted"
          }`}
        >
          {LABELS[l]}
        </button>
      ))}
    </div>
  );
}
