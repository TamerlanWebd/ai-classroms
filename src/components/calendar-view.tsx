"use client";

import { useState } from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { ChevronLeft, ChevronRight, Clock } from "lucide-react";

export type CalendarItem = {
  id: string;
  title: string;
  due: string; // ISO
  courseId: string;
  courseName: string;
  color: string;
  status: string | null;
  grade: number | null;
  maxPoints: number;
};

function ymd(d: Date) {
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

export function CalendarView({ items }: { items: CalendarItem[] }) {
  const t = useTranslations("calendar");
  const locale = useLocale();
  const today = new Date();
  const [view, setView] = useState({ y: today.getFullYear(), m: today.getMonth() });
  const [selected, setSelected] = useState<string | null>(ymd(today));

  // Group items by day key.
  const byDay = new Map<string, CalendarItem[]>();
  for (const it of items) {
    const d = new Date(it.due);
    const key = ymd(d);
    const arr = byDay.get(key) ?? [];
    arr.push(it);
    byDay.set(key, arr);
  }

  const monthName = new Intl.DateTimeFormat(locale, {
    month: "long",
    year: "numeric",
  }).format(new Date(view.y, view.m, 1));

  // Build the grid (Monday-first).
  const first = new Date(view.y, view.m, 1);
  const startOffset = (first.getDay() + 6) % 7; // Mon=0
  const daysInMonth = new Date(view.y, view.m + 1, 0).getDate();
  const cells: (Date | null)[] = [];
  for (let i = 0; i < startOffset; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(new Date(view.y, view.m, d));
  while (cells.length % 7 !== 0) cells.push(null);

  function shift(delta: number) {
    setView((v) => {
      const nm = v.m + delta;
      return { y: v.y + Math.floor(nm / 12), m: ((nm % 12) + 12) % 12 };
    });
  }

  const upcoming = items
    .filter((it) => new Date(it.due).getTime() >= today.getTime() - 86400000)
    .slice(0, 8);

  const selectedItems = selected ? byDay.get(selected) ?? [] : [];
  const weekdays = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"];

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
      {/* Calendar grid */}
      <div className="gc-card p-4 lg:col-span-2">
        <div className="mb-3 flex items-center justify-between">
          <button onClick={() => shift(-1)} className="gc-btn-ghost">
            <ChevronLeft size={18} />
          </button>
          <h2 className="font-medium capitalize text-ink">{monthName}</h2>
          <button onClick={() => shift(1)} className="gc-btn-ghost">
            <ChevronRight size={18} />
          </button>
        </div>

        <div className="grid grid-cols-7 gap-1 text-center text-xs text-ink-muted">
          {weekdays.map((w) => (
            <div key={w} className="py-1 font-medium">
              {w}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-1">
          {cells.map((d, i) => {
            if (!d) return <div key={i} />;
            const key = ymd(d);
            const dayItems = byDay.get(key) ?? [];
            const isToday = key === ymd(today);
            const isSelected = key === selected;
            return (
              <button
                key={i}
                onClick={() => setSelected(key)}
                className={`flex min-h-[56px] flex-col items-center rounded-md border p-1 text-sm transition-colors ${
                  isSelected
                    ? "border-primary bg-primary-light"
                    : "border-transparent hover:bg-gray-50"
                }`}
              >
                <span
                  className={`flex h-6 w-6 items-center justify-center rounded-full ${
                    isToday ? "bg-primary text-white" : "text-ink"
                  }`}
                >
                  {d.getDate()}
                </span>
                <div className="mt-1 flex flex-wrap justify-center gap-0.5">
                  {dayItems.slice(0, 3).map((it) => (
                    <span
                      key={it.id}
                      className="h-1.5 w-1.5 rounded-full"
                      style={{ backgroundColor: it.color }}
                    />
                  ))}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Side panel */}
      <div className="space-y-4">
        {selected && (
          <div className="gc-card p-4">
            <h3 className="mb-2 text-sm font-medium text-ink-muted">
              {t("deadlinesOn", {
                date: new Intl.DateTimeFormat(locale, {
                  day: "numeric",
                  month: "long",
                }).format(new Date(selected.split("-").map(Number)[0], selected.split("-").map(Number)[1], selected.split("-").map(Number)[2])),
              })}
            </h3>
            {selectedItems.length === 0 ? (
              <p className="text-sm text-ink-muted">{t("noOnDay")}</p>
            ) : (
              <div className="space-y-2">
                {selectedItems.map((it) => (
                  <DeadlineRow key={it.id} item={it} />
                ))}
              </div>
            )}
          </div>
        )}

        <div className="gc-card p-4">
          <h3 className="mb-2 text-sm font-medium text-ink-muted">
            {t("upcoming")}
          </h3>
          {upcoming.length === 0 ? (
            <p className="text-sm text-ink-muted">{t("noDeadlines")}</p>
          ) : (
            <div className="space-y-2">
              {upcoming.map((it) => (
                <DeadlineRow key={it.id} item={it} showDate />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function DeadlineRow({
  item,
  showDate,
}: {
  item: CalendarItem;
  showDate?: boolean;
}) {
  const locale = useLocale();
  const overdue =
    new Date(item.due).getTime() < Date.now() && item.status !== "GRADED";
  return (
    <Link
      href={`/courses/${item.courseId}/a/${item.id}`}
      className="block rounded-md border border-gray-100 p-2 hover:bg-gray-50"
    >
      <div className="flex items-center gap-2">
        <span
          className="h-2.5 w-2.5 shrink-0 rounded-full"
          style={{ backgroundColor: item.color }}
        />
        <span className="flex-1 text-sm font-medium text-ink">{item.title}</span>
        {item.status === "GRADED" ? (
          <span className="text-xs text-green-700">
            {item.grade}/{item.maxPoints}
          </span>
        ) : item.status === "SUBMITTED" ? (
          <span className="text-xs text-blue-700">сдано</span>
        ) : overdue ? (
          <span className="text-xs text-red-600">просрочено</span>
        ) : null}
      </div>
      <div className="ml-4 flex items-center gap-1 text-xs text-ink-muted">
        <span>{item.courseName}</span>
        {showDate && (
          <>
            <span>·</span>
            <Clock size={11} />
            {new Intl.DateTimeFormat(locale, {
              day: "numeric",
              month: "short",
              hour: "2-digit",
              minute: "2-digit",
            }).format(new Date(item.due))}
          </>
        )}
      </div>
    </Link>
  );
}
