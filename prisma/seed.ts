import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  console.log("🌱 Seeding database…");

  const password = await bcrypt.hash("password123", 10);

  const teacher = await prisma.user.upsert({
    where: { email: "teacher@demo.com" },
    update: {},
    create: {
      email: "teacher@demo.com",
      name: "Айгүл Преподаватель",
      passwordHash: password,
      role: "TEACHER",
      locale: "ru",
    },
  });

  const student1 = await prisma.user.upsert({
    where: { email: "student@demo.com" },
    update: {},
    create: {
      email: "student@demo.com",
      name: "Тамерлан Студент",
      passwordHash: password,
      role: "STUDENT",
      locale: "ru",
    },
  });

  const student2 = await prisma.user.upsert({
    where: { email: "student2@demo.com" },
    update: {},
    create: {
      email: "student2@demo.com",
      name: "Дана Студентка",
      passwordHash: password,
      role: "STUDENT",
      locale: "ru",
    },
  });

  // Course
  const course = await prisma.course.upsert({
    where: { joinCode: "react7" },
    update: {},
    create: {
      name: "Основы React",
      section: "Группа A-21",
      subject: "Веб-разработка",
      room: "Онлайн",
      description: "Изучаем компоненты, хуки и управление состоянием в React.",
      joinCode: "react7",
      color: "#1a73e8",
      teacherId: teacher.id,
    },
  });

  await prisma.enrollment.upsert({
    where: { userId_courseId: { userId: student1.id, courseId: course.id } },
    update: {},
    create: { userId: student1.id, courseId: course.id },
  });
  await prisma.enrollment.upsert({
    where: { userId_courseId: { userId: student2.id, courseId: course.id } },
    update: {},
    create: { userId: student2.id, courseId: course.id },
  });

  // Announcement
  const announcementExists = await prisma.announcement.findFirst({
    where: { courseId: course.id },
  });
  if (!announcementExists) {
    await prisma.announcement.create({
      data: {
        courseId: course.id,
        authorId: teacher.id,
        content:
          "Добро пожаловать на курс! На этой неделе разбираем хуки useState и useEffect. Материал и задание уже опубликованы.",
      },
    });
  }

  // Material
  const materialExists = await prisma.material.findFirst({
    where: { courseId: course.id },
  });
  if (!materialExists) {
    await prisma.material.create({
      data: {
        courseId: course.id,
        title: "Введение в React-хуки",
        topic: "React Hooks",
        content: `# Введение в React-хуки

## Зачем нужны хуки
Хуки позволяют использовать состояние и другие возможности React без написания классов.

## useState
\`\`\`jsx
const [count, setCount] = useState(0);
\`\`\`
Возвращает текущее значение и функцию для его обновления.

## useEffect
\`\`\`jsx
useEffect(() => {
  document.title = \`Кликов: \${count}\`;
}, [count]);
\`\`\`
Выполняет побочные эффекты после рендера.

## Глоссарий
- **Состояние (state)** — данные, которые меняются со временем.
- **Побочный эффект** — операция вне рендера (запрос, таймер).

## Вопросы для самопроверки
1. Что возвращает useState?
2. Когда выполняется useEffect?
`,
      },
    });
  }

  // Assignments
  const textAssignmentExists = await prisma.assignment.findFirst({
    where: { courseId: course.id, type: "TEXT" },
  });
  if (!textAssignmentExists) {
    await prisma.assignment.create({
      data: {
        courseId: course.id,
        title: "Эссе: зачем нужны хуки",
        instructions:
          "Напишите эссе (150–300 слов) о том, какие проблемы классовых компонентов решают хуки. Приведите примеры.",
        type: "TEXT",
        maxPoints: 100,
        rubric: JSON.stringify([
          { criterion: "Понимание темы", weight: 0.5 },
          { criterion: "Примеры", weight: 0.3 },
          { criterion: "Структура и язык", weight: 0.2 },
        ]),
      },
    });
  }

  const codeAssignmentExists = await prisma.assignment.findFirst({
    where: { courseId: course.id, type: "CODE" },
  });
  if (!codeAssignmentExists) {
    await prisma.assignment.create({
      data: {
        courseId: course.id,
        title: "Функция суммы массива",
        instructions:
          "Реализуйте функцию sum(arr), которая возвращает сумму элементов массива. Прочитайте массив из stdin (числа через пробел) и выведите сумму.",
        type: "CODE",
        language: "python",
        starterCode: "def sum_array(arr):\n    # ваш код\n    pass\n\nnums = list(map(int, input().split()))\nprint(sum_array(nums))\n",
        maxPoints: 100,
      },
    });
  }

  console.log("✅ Seed complete.");
  console.log("   Teacher: teacher@demo.com / password123");
  console.log("   Student: student@demo.com / password123");
  console.log("   Join code: react7");
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });
