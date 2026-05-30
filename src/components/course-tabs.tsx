"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";

export function CourseTabs({
  courseId,
  isTeacher,
}: {
  courseId: string;
  isTeacher: boolean;
}) {
  const t = useTranslations("feed");
  const pathname = usePathname();
  const base = `/courses/${courseId}`;

  const tabs = [
    { href: base, label: t("stream") },
    { href: `${base}/classwork`, label: t("classwork") },
    { href: `${base}/people`, label: t("people") },
    { href: `${base}/tutor`, label: t("tutor") },
    ...(isTeacher
      ? [
          { href: `${base}/grades`, label: t("grades") },
          { href: `${base}/dashboard`, label: t("analytics") },
        ]
      : []),
  ];

  return (
    <nav className="flex gap-1 overflow-x-auto border-b border-gray-200">
      {tabs.map((tab) => {
        const active =
          tab.href === base ? pathname === base : pathname.startsWith(tab.href);
        return (
          <Link
            key={tab.href}
            href={tab.href}
            className={`whitespace-nowrap border-b-2 px-4 py-3 text-sm font-medium transition-colors ${
              active
                ? "border-primary text-primary"
                : "border-transparent text-ink-muted hover:text-ink"
            }`}
          >
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
