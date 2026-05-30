"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Layers, Sparkles, RotateCcw, X } from "lucide-react";
import {
  generateFlashcardsForMaterial,
  getDeck,
  reviewFlashcard,
  type DeckCard,
} from "@/lib/actions/flashcards";
import { useToast } from "@/components/toast";

export function FlashcardsPanel({
  materialId,
  isTeacher,
  hasKey,
  initialCount,
}: {
  materialId: string;
  isTeacher: boolean;
  hasKey: boolean;
  initialCount: number;
}) {
  const t = useTranslations("flashcards");
  const ta = useTranslations("ai");
  const tc = useTranslations("common");
  const locale = useLocale();
  const toast = useToast();

  const [count, setCount] = useState(initialCount);
  const [genCount, setGenCount] = useState(8);
  const [generating, setGenerating] = useState(false);
  const [studying, setStudying] = useState(false);
  const [deck, setDeck] = useState<DeckCard[]>([]);

  async function generate() {
    setGenerating(true);
    const res = await generateFlashcardsForMaterial(materialId, genCount, locale);
    setGenerating(false);
    if (res.ok) {
      setCount(genCount);
      toast.show(tc("saved"), "success");
    } else {
      toast.show(
        res.error === "NO_API_KEY"
          ? ta("noKeyTitle")
          : res.error === "RATE_LIMITED"
            ? tc("rateLimited")
            : tc("errorGeneric"),
        "error",
      );
    }
  }

  async function startStudy() {
    const res = await getDeck(materialId);
    if (res.ok && res.cards && res.cards.length > 0) {
      setDeck(res.cards);
      setStudying(true);
    } else {
      toast.show(t("empty"), "info");
    }
  }

  if (studying) {
    return <StudySession deck={deck} onExit={() => setStudying(false)} />;
  }

  return (
    <div className="gc-card mt-4 border-l-4 border-l-indigo-500 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Layers className="text-indigo-600" size={20} />
          <div>
            <p className="font-medium text-ink">{t("title")}</p>
            <p className="text-xs text-ink-muted">
              {count > 0 ? `${count}` : "0"} карточек
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {count > 0 && (
            <button onClick={startStudy} className="gc-btn-primary">
              <Layers size={16} /> {t("study")}
            </button>
          )}
          {isTeacher && (
            <>
              {hasKey ? (
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={3}
                    max={20}
                    value={genCount}
                    onChange={(e) => setGenCount(Number(e.target.value))}
                    className="gc-input w-16"
                    title={t("count")}
                  />
                  <button
                    onClick={generate}
                    disabled={generating}
                    className="gc-btn-outline"
                  >
                    <Sparkles size={16} />
                    {generating
                      ? ta("generating")
                      : count > 0
                        ? t("regenerate")
                        : t("generate")}
                  </button>
                </div>
              ) : (
                <span className="text-xs text-amber-700">{ta("noKeyTitle")}</span>
              )}
            </>
          )}
          {count === 0 && !isTeacher && (
            <span className="text-sm text-ink-muted">{t("empty")}</span>
          )}
        </div>
      </div>
    </div>
  );
}

function StudySession({
  deck,
  onExit,
}: {
  deck: DeckCard[];
  onExit: () => void;
}) {
  const t = useTranslations("flashcards");
  const [queue, setQueue] = useState<DeckCard[]>(deck);
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [reviewed, setReviewed] = useState(0);

  const card = queue[index];
  const finished = index >= queue.length;

  async function grade(result: "again" | "good") {
    if (!card) return;
    void reviewFlashcard(card.id, result);
    setReviewed((r) => r + 1);
    if (result === "again") {
      // Requeue the card at the end of this session.
      setQueue((q) => [...q, { ...card }]);
    }
    setFlipped(false);
    setIndex((i) => i + 1);
  }

  function restart() {
    setQueue(deck);
    setIndex(0);
    setFlipped(false);
    setReviewed(0);
  }

  if (finished) {
    return (
      <div className="gc-card mt-4 p-8 text-center">
        <p className="text-2xl font-medium text-ink">{t("done")}</p>
        <p className="mt-1 text-sm text-ink-muted">{reviewed} повторений</p>
        <div className="mt-4 flex justify-center gap-2">
          <button onClick={restart} className="gc-btn-outline">
            <RotateCcw size={16} /> {t("restart")}
          </button>
          <button onClick={onExit} className="gc-btn-primary">
            {t("exit")}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mt-4 space-y-3">
      <div className="flex items-center justify-between text-sm text-ink-muted">
        <span>
          {t("cardOf", { n: Math.min(index + 1, queue.length), total: queue.length })}
        </span>
        <button onClick={onExit} className="flex items-center gap-1 hover:text-ink">
          <X size={16} /> {t("exit")}
        </button>
      </div>

      <div
        className="flip-card h-64 cursor-pointer"
        onClick={() => setFlipped((f) => !f)}
      >
        <div className={`flip-inner ${flipped ? "flipped" : ""}`}>
          <div className="flip-face gc-card p-6 text-center">
            <div>
              <p className="text-lg font-medium text-ink">{card.question}</p>
              <p className="mt-3 text-xs text-ink-muted">{t("flipHint")}</p>
            </div>
          </div>
          <div className="flip-face flip-back gc-card bg-primary-light p-6 text-center">
            <p className="text-lg text-ink">{card.answer}</p>
          </div>
        </div>
      </div>

      {flipped ? (
        <div className="grid grid-cols-2 gap-3">
          <button
            onClick={() => grade("again")}
            className="gc-btn rounded-md bg-red-500 py-3 text-white hover:bg-red-600"
          >
            {t("again")}
          </button>
          <button
            onClick={() => grade("good")}
            className="gc-btn rounded-md bg-green-600 py-3 text-white hover:bg-green-700"
          >
            {t("good")}
          </button>
        </div>
      ) : (
        <button
          onClick={() => setFlipped(true)}
          className="gc-btn-outline w-full py-3"
        >
          {t("flipHint")}
        </button>
      )}
    </div>
  );
}
