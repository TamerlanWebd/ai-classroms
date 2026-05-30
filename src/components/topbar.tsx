"use client";

import Link from "next/link";
import { signOut } from "next-auth/react";
import { useTranslations } from "next-intl";
import { GraduationCap, Settings, LogOut, BookOpen, Calendar } from "lucide-react";
import { initials } from "@/lib/utils";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { ThemeToggle } from "@/components/theme-toggle";
import { NotificationBell } from "@/components/notification-bell";

type Notif = {
  id: string;
  type: string;
  message: string;
  link: string | null;
  read: boolean;
  createdAt: Date | string;
};

export function Topbar({
  name,
  role,
  notifications,
  unread,
}: {
  name?: string | null;
  role: string;
  notifications: Notif[];
  unread: number;
}) {
  const t = useTranslations("nav");

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-gray-200 bg-surface px-4 md:px-6">
      <Link href="/courses" className="flex items-center gap-2">
        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-primary text-white">
          <GraduationCap size={20} />
        </div>
        <span className="text-lg font-medium text-ink">AI-Classroom</span>
      </Link>

      <nav className="flex items-center gap-1 md:gap-2">
        <Link href="/courses" className="gc-btn-ghost hidden md:inline-flex">
          <BookOpen size={18} /> {t("courses")}
        </Link>
        <Link href="/calendar" className="gc-btn-ghost" title="Calendar">
          <Calendar size={18} />
        </Link>
        <NotificationBell items={notifications} unread={unread} />
        <LocaleSwitcher />
        <ThemeToggle />
        <Link href="/settings" className="gc-btn-ghost" title={t("settings")}>
          <Settings size={18} />
        </Link>
        <button
          onClick={() => signOut({ callbackUrl: "/login" })}
          className="gc-btn-ghost"
          title={t("logout")}
        >
          <LogOut size={18} />
        </button>
        <div
          className="ml-1 flex h-9 w-9 items-center justify-center rounded-full bg-primary-dark text-sm font-medium uppercase text-white"
          title={`${name} (${role})`}
        >
          {initials(name)}
        </div>
      </nav>
    </header>
  );
}
