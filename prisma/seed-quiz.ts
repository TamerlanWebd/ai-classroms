import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const course = await prisma.course.findUnique({ where: { joinCode: "react7" } });
  if (!course) throw new Error("Demo course not found — run the main seed first.");

  // Avoid duplicates
  const existing = await prisma.quiz.findFirst({
    where: { courseId: course.id, title: "Демо-квиз: React-хуки" },
  });
  if (existing) {
    console.log("Quiz already exists:", existing.id);
    return;
  }

  const quiz = await prisma.quiz.create({
    data: {
      courseId: course.id,
      title: "Демо-квиз: React-хуки",
      aiGenerated: false,
      questions: {
        create: [
          {
            text: "Что возвращает useState?",
            options: JSON.stringify([
              "Значение и функцию-сеттер",
              "Только значение",
              "Промис",
              "Ничего",
            ]),
            correctIndex: 0,
            explanation: "useState возвращает пару [значение, setter].",
            order: 0,
          },
          {
            text: "Когда по умолчанию выполняется useEffect?",
            options: JSON.stringify([
              "До рендера",
              "После каждого рендера",
              "Только один раз всегда",
              "Никогда",
            ]),
            correctIndex: 1,
            explanation: "По умолчанию эффект выполняется после каждого рендера.",
            order: 1,
          },
          {
            text: "Какой хук для мемоизации значения?",
            options: JSON.stringify(["useRef", "useMemo", "useCallback", "useId"]),
            correctIndex: 1,
            explanation: "useMemo мемоизирует вычисленное значение.",
            order: 2,
          },
        ],
      },
    },
  });
  console.log("Created quiz:", quiz.id);
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });
