import {
  chatComplete,
  parseJson,
  type ResolvedProvider,
} from "./provider";

/**
 * High-level AI feature functions. Each takes an already-resolved provider
 * (the caller is responsible for the "no key" check) plus typed inputs.
 */

// ---- 1. Material generation ----
export async function generateMaterial(
  rp: ResolvedProvider,
  topic: string,
  level: "beginner" | "intermediate" | "advanced",
  locale: string,
): Promise<{ title: string; content: string }> {
  const system = `You are an expert teacher and instructional designer. You create clear, well-structured study materials in Markdown. Respond in the language matching this locale code: "${locale}". Difficulty level: ${level}.`;
  const user = `Create a complete study material on the topic: "${topic}".
Include, as Markdown:
1. A short introduction (why this matters).
2. Core concepts explained simply, with subheadings.
3. At least two concrete code or worked examples (use fenced code blocks where relevant).
4. A glossary of key terms.
5. 5 self-check questions at the end.
Return ONLY the Markdown body, starting with an H1 title.`;
  const content = await chatComplete(rp, system, [
    { role: "user", content: user },
  ]);
  const titleMatch = content.match(/^#\s+(.+)$/m);
  const title = titleMatch ? titleMatch[1].trim() : topic;
  return { title, content };
}

// ---- 2. Text grading by rubric ----
export interface TextGradeResult {
  score: number; // 0-100
  feedback: string; // markdown, constructive
  rubricBreakdown?: { criterion: string; score: number; comment: string }[];
}

export async function gradeText(
  rp: ResolvedProvider,
  params: {
    instructions: string;
    rubric?: { criterion: string; weight: number }[] | null;
    studentText: string;
    maxPoints: number;
    locale: string;
  },
): Promise<TextGradeResult> {
  const rubricText = params.rubric?.length
    ? params.rubric
        .map((r) => `- ${r.criterion} (weight ${r.weight})`)
        .join("\n")
    : "No explicit rubric — judge clarity, correctness, completeness, and structure.";

  const system = `You are a fair, constructive grading assistant. Respond in the language matching locale "${params.locale}". Always return valid JSON. Be encouraging but honest; give specific, actionable feedback.`;
  const user = `Assignment instructions:
"""${params.instructions}"""

Rubric:
${rubricText}

Student submission:
"""${params.studentText}"""

Grade the submission on a 0-100 scale (it will be scaled to ${params.maxPoints} points later). Return JSON exactly in this shape:
{
  "score": <number 0-100>,
  "feedback": "<markdown feedback: what was good, what to improve, concrete next steps>",
  "rubricBreakdown": [{ "criterion": "<name>", "score": <0-100>, "comment": "<short>" }]
}`;
  const raw = await chatComplete(rp, system, [{ role: "user", content: user }], {
    json: true,
    temperature: 0.3,
  });
  return parseJson<TextGradeResult>(raw);
}

// ---- 3. Code review ----
export interface CodeReviewResult {
  score: number; // 0-100
  summary: string;
  bigO?: string;
  issues: {
    severity: "info" | "warning" | "critical";
    line?: number;
    message: string;
  }[];
  strengths: string[];
  suggestions: string[];
}

export async function reviewCode(
  rp: ResolvedProvider,
  params: {
    instructions: string;
    language: string;
    code: string;
    runResult?: { stdout: string; stderr: string; code: number } | null;
    locale: string;
  },
): Promise<CodeReviewResult> {
  const system = `You are a senior software engineer doing a code review like on a GitHub PR. Respond in the language matching locale "${params.locale}". Always return valid JSON. Focus on correctness, code cleanliness, complexity (Big O), style, and security vulnerabilities.`;
  const runInfo = params.runResult
    ? `\nExecution result:\n- exit code: ${params.runResult.code}\n- stdout: ${params.runResult.stdout.slice(0, 1000)}\n- stderr: ${params.runResult.stderr.slice(0, 1000)}`
    : "";
  const user = `Task:
"""${params.instructions}"""

Language: ${params.language}

Student code:
\`\`\`${params.language}
${params.code}
\`\`\`${runInfo}

Review the code. Return JSON exactly in this shape:
{
  "score": <number 0-100>,
  "summary": "<one-paragraph overall assessment>",
  "bigO": "<time/space complexity estimate>",
  "issues": [{ "severity": "info|warning|critical", "line": <number or null>, "message": "<text>" }],
  "strengths": ["<text>"],
  "suggestions": ["<text>"]
}`;
  const raw = await chatComplete(rp, system, [{ role: "user", content: user }], {
    json: true,
    temperature: 0.3,
  });
  return parseJson<CodeReviewResult>(raw);
}

// ---- 4. Quiz generation ----
export interface GeneratedQuiz {
  title: string;
  questions: {
    text: string;
    options: string[];
    correctIndex: number;
    explanation: string;
  }[];
}

export async function generateQuiz(
  rp: ResolvedProvider,
  params: { sourceText: string; count: number; locale: string },
): Promise<GeneratedQuiz> {
  const system = `You are a quiz generator. Respond in the language matching locale "${params.locale}". Always return valid JSON. Each question must have exactly 4 options and exactly one correct answer.`;
  const user = `Based on this material, generate a ${params.count}-question multiple-choice quiz:
"""${params.sourceText.slice(0, 8000)}"""

Return JSON exactly in this shape:
{
  "title": "<quiz title>",
  "questions": [
    { "text": "<question>", "options": ["A","B","C","D"], "correctIndex": <0-3>, "explanation": "<why>" }
  ]
}`;
  const raw = await chatComplete(rp, system, [{ role: "user", content: user }], {
    json: true,
    temperature: 0.5,
  });
  return parseJson<GeneratedQuiz>(raw);
}

// ---- Flashcards generation ----
export interface GeneratedFlashcards {
  cards: { question: string; answer: string }[];
}

export async function generateFlashcards(
  rp: ResolvedProvider,
  params: { sourceText: string; count: number; locale: string },
): Promise<GeneratedFlashcards> {
  const system = `You generate concise study flashcards. Respond in the language matching locale "${params.locale}". Always return valid JSON. Each flashcard has a short question (front) and a clear, concise answer (back).`;
  const user = `From this material, create ${params.count} flashcards covering the key facts and concepts:
"""${params.sourceText.slice(0, 8000)}"""

Return JSON exactly in this shape:
{ "cards": [ { "question": "<front>", "answer": "<back>" } ] }`;
  const raw = await chatComplete(rp, system, [{ role: "user", content: user }], {
    json: true,
    temperature: 0.4,
  });
  return parseJson<GeneratedFlashcards>(raw);
}

// ---- 5. Tutor chat (course-context only) ----
/** Shared system prompt for the course tutor (used by both blocking and streaming paths). */
export function buildTutorSystem(courseContext: string, locale: string): string {
  return `You are a Socratic AI tutor inside a specific course. Respond in the language matching locale "${locale}".
RULES:
- Only use the provided course material as your knowledge base. If the answer isn't in the material, say so and guide the student toward the relevant section.
- NEVER give the full direct answer to graded assignments. Instead, give hints, ask guiding questions, and explain concepts so the student learns.
- Be warm and encouraging.

Course material context:
"""${courseContext.slice(0, 12000)}"""`;
}

export async function tutorReply(
  rp: ResolvedProvider,
  params: {
    courseContext: string;
    history: { role: "user" | "assistant"; content: string }[];
    question: string;
    locale: string;
  },
): Promise<string> {
  const system = buildTutorSystem(params.courseContext, params.locale);
  const messages = [
    ...params.history,
    { role: "user" as const, content: params.question },
  ];
  return chatComplete(rp, system, messages, { temperature: 0.6 });
}

// ---- 6. AI-generation / plagiarism likelihood ----
export interface AiDetectionResult {
  aiLikelihood: number; // 0-100
  reasoning: string;
}

export async function detectAi(
  rp: ResolvedProvider,
  params: { text: string; locale: string },
): Promise<AiDetectionResult> {
  const system = `You estimate the likelihood that a text was written by an AI language model rather than a student. Respond in locale "${params.locale}". Always return valid JSON. IMPORTANT: This is a probabilistic estimate and must never be treated as proof. Be conservative.`;
  const user = `Analyze this text for signs of AI generation (uniform tone, generic phrasing, lack of personal voice, suspiciously polished structure):
"""${params.text.slice(0, 8000)}"""

Return JSON: { "aiLikelihood": <0-100>, "reasoning": "<short explanation, hedged>" }`;
  const raw = await chatComplete(rp, system, [{ role: "user", content: user }], {
    json: true,
    temperature: 0.2,
  });
  return parseJson<AiDetectionResult>(raw);
}

// ---- 7. Voice/idea structuring (transcript -> material) ----
export async function structureTranscript(
  rp: ResolvedProvider,
  params: { transcript: string; locale: string },
): Promise<{ title: string; content: string }> {
  const system = `You turn a teacher's spoken/dictated notes into a polished, well-structured lesson material in Markdown. Respond in locale "${params.locale}".`;
  const user = `Here is a raw dictation/transcript of lesson ideas. Structure it into a clean Markdown lesson with an H1 title, sections, and examples:
"""${params.transcript}"""
Return ONLY the Markdown.`;
  const content = await chatComplete(rp, system, [{ role: "user", content: user }]);
  const titleMatch = content.match(/^#\s+(.+)$/m);
  return { title: titleMatch ? titleMatch[1].trim() : "Урок", content };
}
