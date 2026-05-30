"use client";

import { useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { GraduationCap } from "lucide-react";

export default function LoginPage() {
  const t = useTranslations("auth");
  const tApp = useTranslations("app");
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    const res = await signIn("credentials", {
      email,
      password,
      redirect: false,
    });
    setLoading(false);
    if (res?.error) {
      setError(t("invalidCredentials"));
    } else {
      router.push("/courses");
      router.refresh();
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="w-full max-w-md gc-card p-8">
        <div className="mb-6 flex flex-col items-center text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-primary text-white">
            <GraduationCap size={26} />
          </div>
          <h1 className="text-xl font-semibold text-ink">{t("loginTitle")}</h1>
          <p className="text-sm text-ink-muted">{tApp("tagline")}</p>
        </div>

        <form onSubmit={onSubmit} className="space-y-4">
          <div>
            <label className="gc-label">{t("email")}</label>
            <input
              type="email"
              className="gc-input"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
          <div>
            <label className="gc-label">{t("password")}</label>
            <input
              type="password"
              className="gc-input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>
          {error && <p className="text-sm text-red-600">{error}</p>}
          <button type="submit" className="gc-btn-primary w-full" disabled={loading}>
            {loading ? "…" : t("signIn")}
          </button>
        </form>

        <button
          onClick={() => signIn("google", { callbackUrl: "/courses" })}
          className="gc-btn-outline mt-3 w-full"
        >
          {t("withGoogle")}
        </button>

        <p className="mt-6 text-center text-sm text-ink-muted">
          {t("noAccount")}{" "}
          <Link href="/register" className="text-primary hover:underline">
            {t("signUp")}
          </Link>
        </p>
      </div>
    </div>
  );
}
