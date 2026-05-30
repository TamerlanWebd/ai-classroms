"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Plus, LogIn } from "lucide-react";
import { Modal } from "@/components/modal";
import { createCourse, joinCourse } from "@/lib/actions/courses";

export function CourseActions({ isTeacher }: { isTeacher: boolean }) {
  const t = useTranslations("courses");
  const [createOpen, setCreateOpen] = useState(false);
  const [joinOpen, setJoinOpen] = useState(false);
  const [joinError, setJoinError] = useState("");

  async function handleJoin(formData: FormData) {
    const res = await joinCourse(formData);
    if (res?.error) {
      setJoinError(
        res.error === "NOT_FOUND"
          ? "Курс с таким кодом не найден"
          : res.error === "OWN_COURSE"
            ? "Это ваш собственный курс"
            : "Введите код",
      );
    }
  }

  return (
    <div className="flex gap-2">
      <button onClick={() => setJoinOpen(true)} className="gc-btn-outline">
        <LogIn size={18} /> {t("join")}
      </button>
      {isTeacher && (
        <button onClick={() => setCreateOpen(true)} className="gc-btn-primary">
          <Plus size={18} /> {t("create")}
        </button>
      )}

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title={t("create")}>
        <form action={createCourse} className="space-y-4">
          <div>
            <label className="gc-label">{t("courseName")} *</label>
            <input name="name" className="gc-input" required />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="gc-label">{t("section")}</label>
              <input name="section" className="gc-input" />
            </div>
            <div>
              <label className="gc-label">{t("subject")}</label>
              <input name="subject" className="gc-input" />
            </div>
          </div>
          <div>
            <label className="gc-label">{t("room")}</label>
            <input name="room" className="gc-input" />
          </div>
          <div>
            <label className="gc-label">{t("description")}</label>
            <textarea name="description" className="gc-input" rows={3} />
          </div>
          <button type="submit" className="gc-btn-primary w-full">
            {t("create")}
          </button>
        </form>
      </Modal>

      <Modal open={joinOpen} onClose={() => setJoinOpen(false)} title={t("joinByCode")}>
        <form action={handleJoin} className="space-y-4">
          <div>
            <label className="gc-label">{t("code")}</label>
            <input
              name="code"
              className="gc-input"
              placeholder="напр. react7"
              required
            />
          </div>
          {joinError && <p className="text-sm text-red-600">{joinError}</p>}
          <button type="submit" className="gc-btn-primary w-full">
            {t("join")}
          </button>
        </form>
      </Modal>
    </div>
  );
}
