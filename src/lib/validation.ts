import { z } from "zod";

/** Wrap a promise with a timeout so a hung provider/Piston call fails cleanly. */
export function withTimeout<T>(
  promise: Promise<T>,
  ms: number,
  label = "operation",
): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) =>
      setTimeout(() => reject(new Error(`TIMEOUT: ${label}`)), ms),
    ),
  ]);
}

// ---- Shared field schemas ----
export const idSchema = z.string().min(1).max(40);
export const localeSchema = z.enum(["ru", "kk", "en"]).catch("ru");

// ---- Courses ----
export const createCourseSchema = z.object({
  name: z.string().trim().min(1, "Название обязательно").max(120),
  section: z.string().trim().max(120).optional().nullable(),
  subject: z.string().trim().max(120).optional().nullable(),
  room: z.string().trim().max(120).optional().nullable(),
  description: z.string().trim().max(2000).optional().nullable(),
});

export const joinCodeSchema = z.string().trim().min(4).max(12).toLowerCase();

// ---- Content ----
export const announcementSchema = z.string().trim().min(1).max(5000);
export const commentSchema = z.string().trim().min(1).max(2000);

export const materialSchema = z.object({
  title: z.string().trim().min(1).max(200),
  content: z.string().trim().min(1).max(50_000),
  topic: z.string().trim().max(200).optional().nullable(),
});

export const testCaseSchema = z.object({
  stdin: z.string().max(5000),
  expectedStdout: z.string().max(5000),
});

export const assignmentSchema = z.object({
  title: z.string().trim().min(1).max(200),
  instructions: z.string().trim().min(1).max(10_000),
  type: z.enum(["TEXT", "FILE", "CODE"]),
  maxPoints: z.coerce.number().int().min(1).max(1000),
  language: z.string().max(30).optional().nullable(),
  starterCode: z.string().max(20_000).optional().nullable(),
  rubric: z.string().max(5000).optional().nullable(),
  testCases: z.array(testCaseSchema).max(20).optional(),
  aiGrading: z.boolean().optional(),
  dueDate: z.string().optional().nullable(),
});

export const materialGenSchema = z.object({
  topic: z.string().trim().min(2).max(300),
  level: z.enum(["beginner", "intermediate", "advanced"]),
});

// ---- Submissions ----
export const submitWorkSchema = z.object({
  content: z.string().max(50_000).optional(),
  language: z.string().max(30).optional(),
  fileName: z.string().max(300).optional(),
  fileUrl: z.string().max(500).optional(),
  attachmentText: z.string().max(30_000).optional(),
});

export const runCodeSchema = z.object({
  language: z.string().min(1).max(30),
  code: z.string().min(1).max(50_000),
  stdin: z.string().max(10_000).optional(),
});

export const manualGradeSchema = z.object({
  grade: z.coerce.number().int().min(0).max(1000),
  feedback: z.string().max(10_000),
});

// ---- Quiz ----
export const quizGenSchema = z.object({
  materialId: idSchema,
  count: z.coerce.number().int().min(3).max(15),
});

// ---- Flashcards ----
export const flashcardGenSchema = z.object({
  materialId: idSchema,
  count: z.coerce.number().int().min(3).max(20),
});
export const flashcardReviewSchema = z.object({
  flashcardId: idSchema,
  result: z.enum(["again", "good"]),
});

// ---- Tutor ----
export const tutorSchema = z.string().trim().min(1).max(2000);

// ---- Keys ----
export const apiKeySchema = z.object({
  provider: z.enum(["GEMINI", "GROQ"]),
  key: z.string().trim().min(10).max(300),
});
