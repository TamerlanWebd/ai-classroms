"use client";

import { useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { GraduationCap } from "lucide-react";

export default function RegisterPage() {
  const t = useTranslations("auth");
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<"STUDENT" | "TEACHER">("STUDENT");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    const res = await fetch("/api/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, email, password, role }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(data.error === "EMAIL_TAKEN" ? t("emailTaken") : "Ошибка");
      setLoading(false);
      return;
    }
    // Auto sign-in after registration
    await signIn("credentials", { email, password, redirect: false });
    router.push("/courses");
    router.refresh();
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="w-full max-w-md gc-card p-8">
        <div className="mb-6 flex flex-col items-center text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-primary text-white">
            <GraduationCap size={26} />
          </div>
          <h1 className="text-xl font-semibold text-ink">{t("registerTitle")}</h1>
        </div>

        <form onSubmit={onSubmit} className="space-y-4">
          <div>
            <label className="gc-label">{t("name")}</label>
            <input
              className="gc-input"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>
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
              minLength={6}
              required
            />
          </div>
          <div>
            <label className="gc-label">{t("role")}</label>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setRole("STUDENT")}
                className={`flex-1 rounded-md border px-3 py-2 text-sm ${
                  role === "STUDENT"
                    ? "border-primary bg-primary-light text-primary"
                    : "border-gray-300"
                }`}
              >
                {t("student")}
              </button>
              <button
                type="button"
                onClick={() => setRole("TEACHER")}
                className={`flex-1 rounded-md border px-3 py-2 text-sm ${
                  role === "TEACHER"
                    ? "border-primary bg-primary-light text-primary"
                    : "border-gray-300"
                }`}
              >
                {t("teacher")}
              </button>
            </div>
          </div>
          {error && <p className="text-sm text-red-600">{error}</p>}
          <button type="submit" className="gc-btn-primary w-full" disabled={loading}>
            {loading ? "…" : t("signUp")}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-ink-muted">
          {t("haveAccount")}{" "}
          <Link href="/login" className="text-primary hover:underline">
            {t("signIn")}
          </Link>
        </p>
      </div>
    </div>
  );
}
