"use client";

import { useState, useRef, useEffect } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Send, Bot, User as UserIcon, Volume2, VolumeX, Mic, MicOff } from "lucide-react";
import { Markdown } from "@/components/markdown";

type Msg = { role: "user" | "assistant"; content: string };

export function TutorChat({
  courseId,
  initialMessages,
  hasKey,
}: {
  courseId: string;
  initialMessages: Msg[];
  hasKey: boolean;
}) {
  const t = useTranslations("tutor");
  const ta = useTranslations("ai");
  const locale = useLocale();
  const [messages, setMessages] = useState<Msg[]>(initialMessages);
  const [input, setInput] = useState("");
  const [pending, setPending] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  // TTS states
  const [playingIndex, setPlayingIndex] = useState<number | null>(null);

  // Speech recognition states
  const [isListening, setIsListening] = useState(false);
  const [recognition, setRecognition] = useState<any>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const SpeechRecognition =
        (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      if (SpeechRecognition) {
        const rec = new SpeechRecognition();
        rec.continuous = false;
        rec.interimResults = false;
        rec.lang = locale === "en" ? "en-US" : locale === "kk" ? "kk-KZ" : "ru-RU";

        rec.onresult = (event: any) => {
          const resultText = event.results[0][0].transcript;
          if (resultText) {
            setInput((prev) => (prev ? prev + " " : "") + resultText.trim());
          }
        };

        rec.onerror = (event: any) => {
          console.error("Tutor chat speech recognition error", event.error);
          setIsListening(false);
        };

        rec.onend = () => {
          setIsListening(false);
        };

        setRecognition(rec);
      }
    }
  }, [locale]);

  useEffect(() => {
    return () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  function toggleListen() {
    if (!recognition) return;
    if (isListening) {
      recognition.stop();
    } else {
      try {
        recognition.start();
        setIsListening(true);
      } catch (e) {
        console.error(e);
      }
    }
  }

  function speak(text: string, index: number) {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    
    if (playingIndex === index) {
      window.speechSynthesis.cancel();
      setPlayingIndex(null);
      return;
    }

    window.speechSynthesis.cancel();

    // Strip markdown formatting for cleaner TTS output
    const cleanText = text
      .replace(/[*#`_\-]/g, "")
      .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1");

    const utterance = new SpeechSynthesisUtterance(cleanText);
    utterance.lang = locale === "en" ? "en-US" : locale === "kk" ? "kk-KZ" : "ru-RU";
    
    utterance.onend = () => {
      setPlayingIndex(null);
    };

    utterance.onerror = () => {
      setPlayingIndex(null);
    };

    setPlayingIndex(index);
    window.speechSynthesis.speak(utterance);
  }

  async function send() {
    const q = input.trim();
    if (!q || pending) return;
    setInput("");
    setMessages((m) => [...m, { role: "user", content: q }]);
    setPending(true);

    try {
      const resp = await fetch("/api/tutor/stream", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ courseId, question: q, locale }),
      });

      if (!resp.ok || !resp.body) {
        const code = resp.status;
        const msg =
          code === 402
            ? ta("noKeyMessage")
            : code === 429
              ? "Слишком много запросов. Подождите немного."
              : "Произошла ошибка.";
        setMessages((m) => [...m, { role: "assistant", content: msg }]);
        setPending(false);
        return;
      }

      // Append an empty assistant message, then stream tokens into it.
      setMessages((m) => [...m, { role: "assistant", content: "" }]);
      const reader = resp.body.getReader();
      const decoder = new TextDecoder();
      let acc = "";
      // eslint-disable-next-line no-constant-condition
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        acc += decoder.decode(value, { stream: true });
        setMessages((m) => {
          const copy = [...m];
          copy[copy.length - 1] = { role: "assistant", content: acc };
          return copy;
        });
      }
    } catch {
      setMessages((m) => [
        ...m,
        { role: "assistant", content: "Произошла ошибка." },
      ]);
    } finally {
      setPending(false);
    }
  }

  if (!hasKey) {
    return (
      <div className="rounded-md border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
        {ta("noKeyMessage")}
      </div>
    );
  }

  return (
    <div className="gc-card flex h-[70vh] flex-col">
      <div className="flex-1 space-y-4 overflow-y-auto p-4">
        <div className="rounded-md bg-primary-light p-3 text-sm text-ink-muted">
          {t("intro")}
        </div>
        {messages.map((m, i) => (
          <div
            key={i}
            className={`flex gap-2 ${m.role === "user" ? "flex-row-reverse" : ""}`}
          >
            <div
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                m.role === "user" ? "bg-primary-dark" : "bg-green-600"
              } text-white`}
            >
              {m.role === "user" ? <UserIcon size={16} /> : <Bot size={16} />}
            </div>
            <div
              className={`max-w-[80%] rounded-lg p-3 text-sm ${
                m.role === "user" ? "bg-primary text-white" : "bg-gray-100 text-ink"
              }`}
            >
              {m.role === "assistant" ? (
                <>
                  <Markdown content={m.content} />
                  <button
                    onClick={() => speak(m.content, i)}
                    className={`mt-2 flex items-center gap-1 rounded-md border px-2 py-1 text-xs font-medium transition-all ${
                      playingIndex === i
                        ? "bg-red-50 text-red-600 border-red-200"
                        : "bg-white text-ink-muted border-gray-200 hover:bg-gray-50"
                    }`}
                  >
                    {playingIndex === i ? (
                      <>
                        <VolumeX size={12} /> {t("stopListen")}
                      </>
                    ) : (
                      <>
                        <Volume2 size={12} /> {t("listen")}
                      </>
                    )}
                  </button>
                </>
              ) : (
                <p className="whitespace-pre-wrap">{m.content}</p>
              )}
            </div>
          </div>
        ))}
        {pending && (
          <div className="flex gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-green-600 text-white">
              <Bot size={16} />
            </div>
            <div className="rounded-lg bg-gray-100 p-3 text-sm text-ink-muted">
              …
            </div>
          </div>
        )}
        <div ref={endRef} />
      </div>
      <div className="flex gap-2 border-t border-gray-200 p-3">
        {recognition && (
          <button
            onClick={toggleListen}
            className={`flex items-center justify-center rounded-lg border px-3 transition-all ${
              isListening
                ? "bg-red-50 border-red-300 text-red-600 animate-pulse"
                : "bg-gray-50 border-gray-200 text-ink-muted hover:bg-gray-100"
            }`}
            title={isListening ? ta("stopSpeaking") : t("speak")}
          >
            {isListening ? <MicOff size={16} /> : <Mic size={16} />}
          </button>
        )}
        <input
          className="gc-input"
          placeholder={isListening ? ta("listening") : t("placeholder")}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && send()}
        />
        <button onClick={send} className="gc-btn-primary" disabled={pending}>
          <Send size={16} />
        </button>
      </div>
    </div>
  );
}
