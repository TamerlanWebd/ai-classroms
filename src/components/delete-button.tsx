"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { Trash2 } from "lucide-react";
import { deleteContent } from "@/lib/actions/content";
import { useToast } from "@/components/toast";

export function DeleteContentButton({
  courseId,
  kind,
  id,
  size = 16,
}: {
  courseId: string;
  kind: "material" | "assignment" | "announcement" | "quiz";
  id: string;
  size?: number;
}) {
  const tc = useTranslations("common");
  const toast = useToast();
  const [pending, startTransition] = useTransition();
  const [confirming, setConfirming] = useState(false);

  function onClick(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (!confirming) {
      setConfirming(true);
      setTimeout(() => setConfirming(false), 3000);
      return;
    }
    startTransition(async () => {
      try {
        await deleteContent(courseId, kind, id);
        toast.show(tc("deleted"), "success");
      } catch {
        toast.show(tc("errorGeneric"), "error");
      }
    });
  }

  return (
    <button
      onClick={onClick}
      disabled={pending}
      title={confirming ? tc("confirmDelete") : tc("delete")}
      className={`rounded p-1.5 transition-colors ${
        confirming
          ? "bg-red-50 text-red-600"
          : "text-ink-muted hover:bg-gray-100 hover:text-red-600"
      }`}
    >
      <Trash2 size={size} />
    </button>
  );
}
