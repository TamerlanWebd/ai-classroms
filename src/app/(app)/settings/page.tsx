import { getTranslations } from "next-intl/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { decrypt, maskKey } from "@/lib/crypto";
import { ApiKeysManager } from "@/components/api-keys-manager";

export default async function SettingsPage() {
  const user = await requireUser();
  const t = await getTranslations("settings");

  const isTeacher = user.role === "TEACHER" || user.role === "ADMIN";

  const keys = isTeacher
    ? await prisma.apiKey.findMany({ where: { userId: user.id } })
    : [];

  const configured = keys.map((k) => {
    let masked = "••••";
    try {
      masked = maskKey(decrypt(k.encryptedKey));
    } catch {
      /* ignore */
    }
    return { provider: k.provider, masked };
  });

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <h1 className="text-2xl font-medium text-ink">{t("title")}</h1>

      <section className="gc-card p-4">
        <h2 className="mb-2 font-medium text-ink">{t("profile")}</h2>
        <p className="text-sm text-ink">{user.name}</p>
        <p className="text-sm text-ink-muted">{user.email}</p>
        <p className="mt-1 text-xs text-ink-muted">{user.role}</p>
      </section>

      {isTeacher ? (
        <section>
          <h2 className="mb-3 text-lg font-medium text-ink">{t("aiKeys")}</h2>
          <ApiKeysManager configured={configured} />
        </section>
      ) : (
        <section className="gc-card p-4 text-sm text-ink-muted">
          Управление AI-ключами доступно преподавателям. AI-функции в курсе
          работают на ключе преподавателя.
        </section>
      )}
    </div>
  );
}
