"use client";

import { useState, useEffect, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Sun, Moon } from "lucide-react";

export function ThemeToggle() {
  const router = useRouter();
  const [, startTransition] = useTransition();
  const [dark, setDark] = useState(false);

  useEffect(() => {
    setDark(document.documentElement.classList.contains("dark"));
  }, []);

  function toggle() {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle("dark", next);
    document.cookie = `theme=${next ? "dark" : "light"}; path=/; max-age=31536000`;
    startTransition(() => router.refresh());
  }

  return (
    <button
      onClick={toggle}
      className="gc-btn-ghost"
      title={dark ? "Светлая тема" : "Тёмная тема"}
      aria-label="Toggle theme"
    >
      {dark ? <Sun size={18} /> : <Moon size={18} />}
    </button>
  );
}
