"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { MessageSquare, Send, X } from "lucide-react";
import { initials, formatDate } from "@/lib/utils";
import { postComment, deleteComment } from "@/lib/actions/content";
import { useToast } from "@/components/toast";

type Comment = {
  id: string;
  content: string;
  createdAt: Date | string;
  authorId: string;
  author: { name: string | null };
};

export function AnnouncementComments({
  announcementId,
  comments,
  currentUserId,
  canModerate,
}: {
  announcementId: string;
  comments: Comment[];
  currentUserId: string;
  canModerate: boolean;
}) {
  const tc = useTranslations("common");
  const toast = useToast();
  const [text, setText] = useState("");
  const [pending, setPending] = useState(false);

  async function submit() {
    const v = text.trim();
    if (!v) return;
    setPending(true);
    try {
      await postComment(announcementId, v);
      setText("");
    } catch {
      toast.show(tc("errorGeneric"), "error");
    } finally {
      setPending(false);
    }
  }

  async function remove(id: string) {
    try {
      await deleteComment(id);
    } catch {
      toast.show(tc("errorGeneric"), "error");
    }
  }

  return (
    <div className="mt-3 border-t border-gray-100 pt-3">
      {comments.length > 0 && (
        <div className="mb-2 space-y-2">
          {comments.map((c) => (
            <div key={c.id} className="flex items-start gap-2">
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary-dark text-xs font-medium uppercase text-white">
                {initials(c.author.name)}
              </div>
              <div className="flex-1">
                <p className="text-sm">
                  <span className="font-medium text-ink">{c.author.name}</span>{" "}
                  <span className="text-xs text-ink-muted">
                    {formatDate(c.createdAt)}
                  </span>
                </p>
                <p className="text-sm text-ink">{c.content}</p>
              </div>
              {(canModerate || c.authorId === currentUserId) && (
                <button
                  onClick={() => remove(c.id)}
                  className="text-ink-muted hover:text-red-600"
                  title={tc("delete")}
                >
                  <X size={14} />
                </button>
              )}
            </div>
          ))}
        </div>
      )}
      <div className="flex items-center gap-2">
        <MessageSquare size={16} className="text-ink-muted" />
        <input
          className="gc-input flex-1 py-1.5 text-sm"
          placeholder="Комментарий…"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && submit()}
        />
        <button
          onClick={submit}
          disabled={pending || !text.trim()}
          className="text-primary disabled:opacity-40"
        >
          <Send size={16} />
        </button>
      </div>
    </div>
  );
}
