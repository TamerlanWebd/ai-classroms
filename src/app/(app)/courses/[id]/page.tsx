import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { prisma } from "@/lib/prisma";
import { requireUser, getCourseForUser, teacherHasAiKey } from "@/lib/session";
import { initials, formatDate } from "@/lib/utils";
import { StreamComposer } from "@/components/stream-composer";
import { JoinCodeCard } from "@/components/join-code-card";
import { AnnouncementComments } from "@/components/announcement-comments";
import { DeleteContentButton } from "@/components/delete-button";
import { FileText, ClipboardList, HelpCircle } from "lucide-react";

type FeedItem =
  | {
      kind: "announcement";
      id: string;
      createdAt: Date;
      authorName: string | null;
      content: string;
      comments: {
        id: string;
        content: string;
        createdAt: Date;
        authorId: string;
        author: { name: string | null };
      }[];
    }
  | {
      kind: "material" | "assignment" | "quiz";
      id: string;
      createdAt: Date;
      title: string;
      meta?: string;
    };

export default async function StreamPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await requireUser();
  const access = await getCourseForUser(id, user.id);
  if (!access) notFound();
  const { course, isTeacher } = access;
  const t = await getTranslations("feed");
  const hasKey = await teacherHasAiKey(course.teacherId);

  const [announcements, materials, assignments, quizzes] = await Promise.all([
    prisma.announcement.findMany({
      where: { courseId: id },
      include: {
        author: { select: { name: true } },
        comments: {
          orderBy: { createdAt: "asc" },
          include: { author: { select: { name: true } } },
        },
      },
    }),
    prisma.material.findMany({ where: { courseId: id } }),
    prisma.assignment.findMany({ where: { courseId: id } }),
    prisma.quiz.findMany({
      where: { courseId: id },
      include: { _count: { select: { questions: true } } },
    }),
  ]);

  // Merge everything into a single chronological feed (newest first).
  const feed: FeedItem[] = [
    ...announcements.map((a) => ({
      kind: "announcement" as const,
      id: a.id,
      createdAt: a.createdAt,
      authorName: a.author.name,
      content: a.content,
      comments: a.comments,
    })),
    ...materials.map((m) => ({
      kind: "material" as const,
      id: m.id,
      createdAt: m.createdAt,
      title: m.title,
      meta: m.aiGenerated ? "✨ AI" : undefined,
    })),
    ...assignments.map((a) => ({
      kind: "assignment" as const,
      id: a.id,
      createdAt: a.createdAt,
      title: a.title,
      meta: `${a.maxPoints} баллов`,
    })),
    ...quizzes.map((q) => ({
      kind: "quiz" as const,
      id: q.id,
      createdAt: q.createdAt,
      title: q.title,
      meta: `${q._count.questions} вопросов`,
    })),
  ].sort((x, y) => y.createdAt.getTime() - x.createdAt.getTime());

  return (
    <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
      <aside className="space-y-4 md:col-span-1">
        {isTeacher && <JoinCodeCard code={course.joinCode} />}
        {course.description && (
          <div className="gc-card p-4">
            <h3 className="mb-2 text-sm font-medium text-ink-muted">
              О курсе
            </h3>
            <p className="text-sm text-ink">{course.description}</p>
          </div>
        )}
      </aside>

      <div className="space-y-4 md:col-span-2">
        <StreamComposer courseId={id} placeholder={t("announce")} />

        {feed.length === 0 ? (
          <div className="gc-card p-6 text-center text-sm text-ink-muted">
            Лента пуста
          </div>
        ) : (
          feed.map((item) =>
            item.kind === "announcement" ? (
              <div key={`a-${item.id}`} className="gc-card p-4">
                <div className="mb-2 flex items-center gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-full bg-primary text-sm font-medium uppercase text-white">
                    {initials(item.authorName)}
                  </div>
                  <div className="flex-1">
                    <p className="text-sm font-medium text-ink">
                      {item.authorName}
                    </p>
                    <p className="text-xs text-ink-muted">
                      {formatDate(item.createdAt)}
                    </p>
                  </div>
                  {isTeacher && (
                    <DeleteContentButton
                      courseId={id}
                      kind="announcement"
                      id={item.id}
                    />
                  )}
                </div>
                <p className="whitespace-pre-wrap text-sm text-ink">
                  {item.content}
                </p>
                <AnnouncementComments
                  announcementId={item.id}
                  comments={item.comments}
                  currentUserId={user.id}
                  canModerate={isTeacher}
                />
              </div>
            ) : (
              <ActivityCard
                key={`${item.kind}-${item.id}`}
                courseId={id}
                item={item}
                isTeacher={isTeacher}
                label={t(
                  item.kind === "material"
                    ? "newMaterial"
                    : item.kind === "assignment"
                      ? "newAssignment"
                      : "newQuiz",
                )}
              />
            ),
          )
        )}
        {!hasKey && isTeacher && (
          <p className="text-xs text-ink-muted">
            💡 AI-функции отключены: добавьте API-ключ в настройках, чтобы
            генерировать материалы и автоматически оценивать работы.
          </p>
        )}
      </div>
    </div>
  );
}

function ActivityCard({
  courseId,
  item,
  isTeacher,
  label,
}: {
  courseId: string;
  item: Extract<FeedItem, { kind: "material" | "assignment" | "quiz" }>;
  isTeacher: boolean;
  label: string;
}) {
  const config = {
    material: {
      href: `/courses/${courseId}/m/${item.id}`,
      Icon: FileText,
      circle: "bg-green-100 text-green-700",
    },
    assignment: {
      href: `/courses/${courseId}/a/${item.id}`,
      Icon: ClipboardList,
      circle: "bg-primary-light text-primary",
    },
    quiz: {
      href: `/courses/${courseId}/quiz/${item.id}`,
      Icon: HelpCircle,
      circle: "bg-purple-100 text-purple-700",
    },
  }[item.kind];

  const { Icon } = config;

  return (
    <div className="gc-card flex items-center gap-3 p-4">
      <Link href={config.href} className="flex flex-1 items-center gap-3">
        <div
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${config.circle}`}
        >
          <Icon size={20} />
        </div>
        <div className="flex-1">
          <p className="text-xs text-ink-muted">
            {label} · {formatDate(item.createdAt)}
          </p>
          <p className="font-medium text-ink">{item.title}</p>
          {item.meta && <p className="text-xs text-ink-muted">{item.meta}</p>}
        </div>
      </Link>
      {isTeacher && (
        <DeleteContentButton courseId={courseId} kind={item.kind} id={item.id} />
      )}
    </div>
  );
}
