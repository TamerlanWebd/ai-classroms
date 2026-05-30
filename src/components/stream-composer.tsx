"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { postAnnouncement } from "@/lib/actions/content";

export function StreamComposer({
  courseId,
  placeholder,
}: {
  courseId: string;
  placeholder: string;
}) {
  const t = useTranslations("feed");
  const tc = useTranslations("common");
  const [content, setContent] = useState("");
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);

  async function submit() {
    if (!content.trim()) return;
    setPending(true);
    await postAnnouncement(courseId, content);
    setContent("");
    setOpen(false);
    setPending(false);
  }

  return (
    <div className="gc-card p-4">
      {open ? (
        <div className="space-y-3">
          <textarea
            autoFocus
            className="gc-input"
            rows={3}
            placeholder={placeholder}
            value={content}
            onChange={(e) => setContent(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <button
              className="gc-btn-outline"
              onClick={() => {
                setOpen(false);
                setContent("");
              }}
            >
              {tc("cancel")}
            </button>
            <button
              className="gc-btn-primary"
              onClick={submit}
              disabled={pending || !content.trim()}
            >
              {t("post")}
            </button>
          </div>
        </div>
      ) : (
        <button
          onClick={() => setOpen(true)}
          className="w-full text-left text-sm text-ink-muted"
        >
          {placeholder}
        </button>
      )}
    </div>
  );
}
