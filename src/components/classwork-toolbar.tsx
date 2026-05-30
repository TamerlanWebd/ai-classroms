"use client";

import { useState, useEffect } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { Plus, Sparkles, FileText, ClipboardList, HelpCircle, Mic, MicOff } from "lucide-react";
import { Modal } from "@/components/modal";
import { Markdown } from "@/components/markdown";
import { createAssignment, createMaterial, generateMaterialDraft, structureTranscriptAction } from "@/lib/actions/content";
import { generateQuizFromMaterial } from "@/lib/actions/quiz";

type Mat = { id: string; title: string };

export function ClassworkToolbar({
  courseId,
  hasKey,
  materials,
}: {
  courseId: string;
  hasKey: boolean;
  materials: Mat[];
}) {
  const t = useTranslations("feed");
  const [modal, setModal] = useState<null | "assignment" | "material" | "quiz">(
    null,
  );

  return (
    <div className="flex flex-wrap gap-2">
      <button onClick={() => setModal("assignment")} className="gc-btn-primary">
        <ClipboardList size={18} /> {t("newAssignment")}
      </button>
      <button onClick={() => setModal("material")} className="gc-btn-outline">
        <FileText size={18} /> {t("newMaterial")}
      </button>
      <button onClick={() => setModal("quiz")} className="gc-btn-outline">
        <HelpCircle size={18} /> {t("newQuiz")}
      </button>

      {modal === "assignment" && (
        <AssignmentModal courseId={courseId} onClose={() => setModal(null)} />
      )}
      {modal === "material" && (
        <MaterialModal
          courseId={courseId}
          hasKey={hasKey}
          onClose={() => setModal(null)}
        />
      )}
      {modal === "quiz" && (
        <QuizModal
          courseId={courseId}
          hasKey={hasKey}
          materials={materials}
          onClose={() => setModal(null)}
        />
      )}
    </div>
  );
}

// ---- Assignment modal with rubric builder ----
function AssignmentModal({
  courseId,
  onClose,
}: {
  courseId: string;
  onClose: () => void;
}) {
  const t = useTranslations("assignment");
  const tc = useTranslations("common");
  const [type, setType] = useState<"TEXT" | "FILE" | "CODE">("TEXT");
  const [rubric, setRubric] = useState<{ criterion: string; weight: number }[]>(
    [],
  );
  const [tests, setTests] = useState<{ stdin: string; expectedStdout: string }[]>(
    [],
  );

  async function action(formData: FormData) {
    formData.set("courseId", courseId);
    formData.set("type", type);
    if (rubric.length) formData.set("rubric", JSON.stringify(rubric));
    if (type === "CODE" && tests.length)
      formData.set("testCases", JSON.stringify(tests));
    await createAssignment(formData);
    onClose();
  }

  return (
    <Modal open onClose={onClose} title={t("submissions")} wide>
      <form action={action} className="space-y-4">
        <div>
          <label className="gc-label">{t("title")} *</label>
          <input name="title" className="gc-input" required />
        </div>
        <div>
          <label className="gc-label">{t("instructions")} *</label>
          <textarea name="instructions" className="gc-input" rows={3} required />
        </div>
        <div className="grid grid-cols-3 gap-3">
          <div>
            <label className="gc-label">{t("type")}</label>
            <select
              className="gc-input"
              value={type}
              onChange={(e) => setType(e.target.value as typeof type)}
            >
              <option value="TEXT">{t("text")}</option>
              <option value="FILE">{t("file")}</option>
              <option value="CODE">{t("code")}</option>
            </select>
          </div>
          <div>
            <label className="gc-label">{t("maxPoints")}</label>
            <input
              name="maxPoints"
              type="number"
              defaultValue={100}
              className="gc-input"
            />
          </div>
          <div>
            <label className="gc-label">{t("dueDate")}</label>
            <input name="dueDate" type="datetime-local" className="gc-input" />
          </div>
        </div>

        {type === "CODE" && (
          <div className="grid grid-cols-1 gap-3">
            <div>
              <label className="gc-label">{t("language")}</label>
              <select name="language" className="gc-input" defaultValue="python">
                {["python", "javascript", "typescript", "java", "cpp", "c", "go"].map(
                  (l) => (
                    <option key={l} value={l}>
                      {l}
                    </option>
                  ),
                )}
              </select>
            </div>
            <div>
              <label className="gc-label">{t("starterCode")}</label>
              <textarea
                name="starterCode"
                className="gc-input font-mono text-xs"
                rows={4}
              />
            </div>
            {/* Unit test cases */}
            <div>
              <label className="gc-label">{t("testCases")}</label>
              <p className="mb-2 text-xs text-ink-muted">{t("testCasesHint")}</p>
              <div className="space-y-2">
                {tests.map((tcase, i) => (
                  <div key={i} className="flex gap-2">
                    <textarea
                      className="gc-input font-mono text-xs"
                      rows={2}
                      placeholder={t("stdin")}
                      value={tcase.stdin}
                      onChange={(e) => {
                        const next = [...tests];
                        next[i].stdin = e.target.value;
                        setTests(next);
                      }}
                    />
                    <textarea
                      className="gc-input font-mono text-xs"
                      rows={2}
                      placeholder={t("expectedStdout")}
                      value={tcase.expectedStdout}
                      onChange={(e) => {
                        const next = [...tests];
                        next[i].expectedStdout = e.target.value;
                        setTests(next);
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => setTests(tests.filter((_, j) => j !== i))}
                      className="text-ink-muted hover:text-red-600"
                    >
                      ✕
                    </button>
                  </div>
                ))}
                <button
                  type="button"
                  className="gc-btn-ghost text-sm"
                  onClick={() =>
                    setTests([...tests, { stdin: "", expectedStdout: "" }])
                  }
                >
                  + {t("addTestCase")}
                </button>
              </div>
            </div>
          </div>
        )}

        {type === "TEXT" && (
          <div>
            <label className="gc-label">{t("rubric")}</label>
            <div className="space-y-2">
              {rubric.map((r, i) => (
                <div key={i} className="flex gap-2">
                  <input
                    className="gc-input flex-1"
                    placeholder={t("criterion")}
                    value={r.criterion}
                    onChange={(e) => {
                      const next = [...rubric];
                      next[i].criterion = e.target.value;
                      setRubric(next);
                    }}
                  />
                  <input
                    className="gc-input w-24"
                    type="number"
                    step="0.1"
                    placeholder={t("weight")}
                    value={r.weight}
                    onChange={(e) => {
                      const next = [...rubric];
                      next[i].weight = Number(e.target.value);
                      setRubric(next);
                    }}
                  />
                </div>
              ))}
              <button
                type="button"
                className="gc-btn-ghost text-sm"
                onClick={() =>
                  setRubric([...rubric, { criterion: "", weight: 0.3 }])
                }
              >
                + {t("addRubricRow")}
              </button>
            </div>
          </div>
        )}

        <label className="flex items-center gap-2 text-sm text-ink">
          <input type="checkbox" name="aiGrading" value="true" defaultChecked />
          {t("aiGrading")}
        </label>

        <button type="submit" className="gc-btn-primary w-full">
          {tc("create")}
        </button>
      </form>
    </Modal>
  );
}

// ---- Material modal (manual + AI generation) ----
// ---- Material modal (manual + AI generation + voice structuring) ----
function MaterialModal({
  courseId,
  hasKey,
  onClose,
}: {
  courseId: string;
  hasKey: boolean;
  onClose: () => void;
}) {
  const t = useTranslations("feed");
  const ta = useTranslations("ai");
  const tc = useTranslations("common");
  const locale = useLocale();

  const [tab, setTab] = useState<"manual" | "ai" | "voice">(hasKey ? "ai" : "manual");
  const [topic, setTopic] = useState("");
  const [level, setLevel] = useState<"beginner" | "intermediate" | "advanced">(
    "beginner",
  );
  const [generating, setGenerating] = useState(false);
  const [draft, setDraft] = useState<{ title: string; content: string } | null>(
    null,
  );
  const [error, setError] = useState("");

  // Voice recognition states
  const [isListening, setIsListening] = useState(false);
  const [transcriptText, setTranscriptText] = useState("");
  const [recognition, setRecognition] = useState<any>(null);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const SpeechRecognition =
        (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      if (SpeechRecognition) {
        const rec = new SpeechRecognition();
        rec.continuous = true;
        rec.interimResults = true;
        rec.lang = locale === "en" ? "en-US" : locale === "kk" ? "kk-KZ" : "ru-RU";

        rec.onresult = (event: any) => {
          let current = "";
          for (let i = event.resultIndex; i < event.results.length; ++i) {
            if (event.results[i].isFinal) {
              current += event.results[i][0].transcript;
            }
          }
          if (current) {
            setTranscriptText((prev) => (prev ? prev + " " : "") + current.trim());
          }
        };

        rec.onerror = (event: any) => {
          console.error("Speech recognition error", event.error);
          setIsListening(false);
        };

        rec.onend = () => {
          setIsListening(false);
        };

        setRecognition(rec);
      }
    }
  }, [locale]);

  function toggleListen() {
    if (!recognition) return;
    if (isListening) {
      recognition.stop();
      setIsListening(false);
    } else {
      try {
        recognition.start();
        setIsListening(true);
      } catch (e) {
        console.error(e);
      }
    }
  }

  async function generate() {
    setGenerating(true);
    setError("");
    const res = await generateMaterialDraft(courseId, topic, level, locale);
    setGenerating(false);
    if (res.ok) setDraft({ title: res.title, content: res.content });
    else
      setError(
        res.error === "NO_API_KEY"
          ? ta("noKeyTitle")
          : res.error === "RATE_LIMITED"
            ? tc("rateLimited")
            : "Ошибка ИИ",
      );
  }

  async function structureVoice() {
    setGenerating(true);
    setError("");
    const res = await structureTranscriptAction(courseId, transcriptText, locale);
    setGenerating(false);
    if (res.ok) {
      setDraft({ title: res.title, content: res.content });
    } else {
      setError(res.error === "NO_API_KEY" ? ta("noKeyTitle") : "Ошибка ИИ");
    }
  }

  async function save(formData: FormData) {
    formData.set("courseId", courseId);
    await createMaterial(formData);
    onClose();
  }

  return (
    <Modal open onClose={onClose} title={t("newMaterial")} wide>
      <div className="mb-4 flex gap-2 border-b border-gray-200">
        <button
          onClick={() => setTab("manual")}
          className={`border-b-2 px-3 py-2 text-sm ${tab === "manual" ? "border-primary text-primary" : "border-transparent text-ink-muted"}`}
        >
          Вручную
        </button>
        <button
          onClick={() => setTab("ai")}
          className={`flex items-center gap-1 border-b-2 px-3 py-2 text-sm ${tab === "ai" ? "border-primary text-primary" : "border-transparent text-ink-muted"}`}
        >
          <Sparkles size={14} /> {t("generateAi")}
        </button>
        <button
          onClick={() => setTab("voice")}
          className={`flex items-center gap-1 border-b-2 px-3 py-2 text-sm ${tab === "voice" ? "border-primary text-primary" : "border-transparent text-ink-muted"}`}
        >
          <Mic size={14} /> {t("voiceTab")}
        </button>
      </div>

      {tab === "ai" && !hasKey && (
        <div className="rounded-md border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
          {ta("noKeyMessage")}
        </div>
      )}

      {tab === "ai" && hasKey && !draft && (
        <div className="space-y-3">
          <div>
            <label className="gc-label">{ta("topic")}</label>
            <input
              className="gc-input"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="напр. Основы React: хуки"
            />
          </div>
          <div>
            <label className="gc-label">{ta("level")}</label>
            <select
              className="gc-input"
              value={level}
              onChange={(e) => setLevel(e.target.value as typeof level)}
            >
              <option value="beginner">{ta("beginner")}</option>
              <option value="intermediate">{ta("intermediate")}</option>
              <option value="advanced">{ta("advanced")}</option>
            </select>
          </div>
          {error && <p className="text-sm text-red-600">{error}</p>}
          <button
            className="gc-btn-primary w-full"
            onClick={generate}
            disabled={generating || !topic.trim()}
          >
            <Sparkles size={16} />
            {generating ? ta("generating") : ta("generate")}
          </button>
        </div>
      )}

      {tab === "voice" && !hasKey && (
        <div className="rounded-md border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
          {ta("noKeyMessage")}
        </div>
      )}

      {tab === "voice" && hasKey && !draft && (
        <div className="space-y-4">
          <p className="text-sm text-ink-muted">{ta("voiceHelp")}</p>
          
          <div className="flex flex-col items-center justify-center gap-3 rounded-lg border-2 border-dashed border-gray-200 p-6 bg-gray-50/50">
            {recognition ? (
              <button
                type="button"
                onClick={toggleListen}
                className={`flex h-16 w-16 items-center justify-center rounded-full transition-all duration-300 shadow-md ${
                  isListening
                    ? "bg-red-500 hover:bg-red-600 text-white animate-pulse"
                    : "bg-primary hover:bg-primary-dark text-white hover:scale-105"
                }`}
                title={isListening ? ta("stopSpeaking") : ta("speakHelp")}
              >
                {isListening ? <MicOff size={28} /> : <Mic size={28} />}
              </button>
            ) : (
              <div className="rounded-md bg-amber-50 p-3 text-xs text-amber-800 border border-amber-200">
                {ta("voiceNotSupported")}
              </div>
            )}
            
            <p className="text-xs font-medium text-ink-muted">
              {isListening ? ta("listening") : ta("speakHelp")}
            </p>
          </div>

          <div className="space-y-1">
            <label className="gc-label">Надиктованный текст / черновик</label>
            <textarea
              className="gc-input font-sans text-sm"
              rows={6}
              value={transcriptText}
              onChange={(e) => setTranscriptText(e.target.value)}
              placeholder="Здесь появится надиктованный текст..."
            />
          </div>

          {error && <p className="text-sm text-red-600">{error}</p>}

          <button
            type="button"
            className="gc-btn-primary w-full"
            onClick={structureVoice}
            disabled={generating || !transcriptText.trim()}
          >
            <Sparkles size={16} />
            {generating ? ta("generating") : ta("structureWithAi")}
          </button>
        </div>
      )}

      {(tab === "manual" || draft) && (
        <form action={save} className="space-y-3">
          <input type="hidden" name="aiGenerated" value={draft ? "true" : "false"} />
          <input type="hidden" name="topic" value={topic} />
          <div>
            <label className="gc-label">{t("newMaterial")} — заголовок</label>
            <input
              name="title"
              className="gc-input"
              defaultValue={draft?.title ?? ""}
              required
            />
          </div>
          <div>
            <label className="gc-label">Содержание (Markdown)</label>
            <textarea
              name="content"
              className="gc-input font-mono text-xs"
              rows={10}
              defaultValue={draft?.content ?? ""}
              required
            />
          </div>
          {draft && (
            <details className="rounded-md border border-gray-200 p-3">
              <summary className="cursor-pointer text-sm text-ink-muted">
                Предпросмотр
              </summary>
              <div className="mt-2 max-h-64 overflow-y-auto">
                <Markdown content={draft.content} />
              </div>
            </details>
          )}
          <button type="submit" className="gc-btn-primary w-full">
            {tc("save")}
          </button>
        </form>
      )}
    </Modal>
  );
}

// ---- Quiz generation modal ----
function QuizModal({
  courseId,
  hasKey,
  materials,
  onClose,
}: {
  courseId: string;
  hasKey: boolean;
  materials: Mat[];
  onClose: () => void;
}) {
  const t = useTranslations("quiz");
  const ta = useTranslations("ai");
  const tc = useTranslations("common");
  const locale = useLocale();
  const router = useRouter();
  const [materialId, setMaterialId] = useState(materials[0]?.id ?? "");
  const [count, setCount] = useState(5);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState("");

  async function generate() {
    setGenerating(true);
    setError("");
    const res = await generateQuizFromMaterial(courseId, materialId, count, locale);
    setGenerating(false);
    if (res.ok && res.quizId) {
      onClose();
      router.push(`/courses/${courseId}/quiz/${res.quizId}`);
    } else {
      setError(
        res.error === "NO_API_KEY"
          ? ta("noKeyTitle")
          : res.error === "RATE_LIMITED"
            ? tc("rateLimited")
            : "Ошибка",
      );
    }
  }

  return (
    <Modal open onClose={onClose} title={t("title")}>
      {!hasKey ? (
        <div className="rounded-md border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
          {ta("noKeyMessage")}
        </div>
      ) : materials.length === 0 ? (
        <p className="text-sm text-ink-muted">
          Сначала создайте материал — тест генерируется на его основе.
        </p>
      ) : (
        <div className="space-y-3">
          <div>
            <label className="gc-label">{t("fromMaterial")}</label>
            <select
              className="gc-input"
              value={materialId}
              onChange={(e) => setMaterialId(e.target.value)}
            >
              {materials.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.title}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="gc-label">{t("count")}</label>
            <input
              type="number"
              min={3}
              max={15}
              className="gc-input"
              value={count}
              onChange={(e) => setCount(Number(e.target.value))}
            />
          </div>
          {error && <p className="text-sm text-red-600">{error}</p>}
          <button
            className="gc-btn-primary w-full"
            onClick={generate}
            disabled={generating}
          >
            <Sparkles size={16} />
            {generating ? ta("generating") : ta("generate")}
          </button>
        </div>
      )}
    </Modal>
  );
}
