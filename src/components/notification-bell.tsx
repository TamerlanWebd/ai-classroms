"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bell } from "lucide-react";
import { markAllNotificationsRead } from "@/lib/actions/notifications";

type Notif = {
  id: string;
  type: string;
  message: string;
  link: string | null;
  read: boolean;
  createdAt: Date | string;
};

export function NotificationBell({
  items,
  unread,
}: {
  items: Notif[];
  unread: number;
}) {
  const [open, setOpen] = useState(false);
  const router = useRouter();

  async function openPanel() {
    setOpen((o) => !o);
    if (!open && unread > 0) {
      await markAllNotificationsRead();
      router.refresh();
    }
  }

  return (
    <div className="relative">
      <button
        onClick={openPanel}
        className="gc-btn-ghost relative"
        title="Уведомления"
        aria-label="Notifications"
      >
        <Bell size={18} />
        {unread > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-semibold text-white">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="absolute right-0 z-50 mt-2 w-80 overflow-hidden rounded-lg border border-gray-200 bg-surface shadow-card-hover">
            <div className="border-b border-gray-100 px-4 py-2 text-sm font-medium text-ink">
              Уведомления
            </div>
            <div className="max-h-96 overflow-y-auto">
              {items.length === 0 ? (
                <p className="px-4 py-6 text-center text-sm text-ink-muted">
                  Нет уведомлений
                </p>
              ) : (
                items.map((n) => {
                  const inner = (
                    <div
                      className={`px-4 py-3 text-sm hover:bg-gray-50 ${
                        n.read ? "text-ink-muted" : "text-ink"
                      }`}
                    >
                      <p>{n.message}</p>
                      <p className="mt-0.5 text-xs text-ink-muted">
                        {new Date(n.createdAt).toLocaleString("ru")}
                      </p>
                    </div>
                  );
                  return n.link ? (
                    <Link
                      key={n.id}
                      href={n.link}
                      onClick={() => setOpen(false)}
                      className="block border-b border-gray-50 last:border-0"
                    >
                      {inner}
                    </Link>
                  ) : (
                    <div key={n.id} className="border-b border-gray-50 last:border-0">
                      {inner}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
