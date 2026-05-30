"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireTeacher, requireUser } from "@/lib/session";
import { encrypt } from "@/lib/crypto";
import { validateKey } from "@/lib/ai/provider";
import { apiKeySchema } from "@/lib/validation";
import type { AiProvider } from "@prisma/client";

export async function saveApiKey(
  provider: AiProvider,
  key: string,
): Promise<{ ok: boolean; error?: string }> {
  const user = await requireTeacher();
  const parsed = apiKeySchema.safeParse({ provider, key });
  if (!parsed.success) return { ok: false, error: "INVALID" };
  const trimmed = parsed.data.key;

  // Validate the key by making a tiny request before storing.
  const valid = await validateKey(provider, trimmed);
  if (!valid) return { ok: false, error: "INVALID" };

  await prisma.apiKey.upsert({
    where: { userId_provider: { userId: user.id, provider } },
    update: { encryptedKey: encrypt(trimmed) },
    create: { userId: user.id, provider, encryptedKey: encrypt(trimmed) },
  });
  revalidatePath("/settings");
  return { ok: true };
}

export async function removeApiKey(provider: AiProvider) {
  const user = await requireTeacher();
  await prisma.apiKey
    .delete({ where: { userId_provider: { userId: user.id, provider } } })
    .catch(() => {});
  revalidatePath("/settings");
}

export async function setLocale(locale: string) {
  const user = await requireUser();
  await prisma.user.update({ where: { id: user.id }, data: { locale } });
}
