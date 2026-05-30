import { notFound, redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { prisma } from "@/lib/prisma";
import { requireUser, getCourseForUser } from "@/lib/session";
import { GradeDistribution, HardestTopics } from "@/components/analytics-charts";
import { TrendingUp, FileCheck, Users } from "lucide-react";

export default async function DashboardPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await requireUser();
  const access = await getCourseForUser(id, user.id);
  if (!access) notFound();
  if (!access.isTeacher) redirect(`/courses/${id}`);
  const t = await getTranslations("dashboard");

  const submissions = await prisma.submission.findMany({
    where: { assignment: { courseId: id } },
    include: { assignment: { select: { title: true, maxPoints: true } } },
  });

  const graded = submissions.filter((s) => s.grade != null);
  const avgGrade =
    graded.length > 0
      ? Math.round(
          graded.reduce(
            (acc, s) => acc + (s.grade! / s.assignment.maxPoints) * 100,
            0,
          ) / graded.length,
        )
      : 0;

  const activeStudents = new Set(submissions.map((s) => s.studentId)).size;

  // Grade distribution buckets
  const buckets = ["0-59", "60-69", "70-79", "80-89", "90-100"];
  const distribution = buckets.map((bucket) => ({ bucket, count: 0 }));
  for (const s of graded) {
    const pct = (s.grade! / s.assignment.maxPoints) * 100;
    const idx =
      pct < 60 ? 0 : pct < 70 ? 1 : pct < 80 ? 2 : pct < 90 ? 3 : 4;
    distribution[idx].count++;
  }

  // Hardest topics (per assignment avg %)
  const byAssignment = new Map<string, { sum: number; n: number }>();
  for (const s of graded) {
    const key = s.assignment.title;
    const cur = byAssignment.get(key) ?? { sum: 0, n: 0 };
    cur.sum += (s.grade! / s.assignment.maxPoints) * 100;
    cur.n++;
    byAssignment.set(key, cur);
  }
  const hardest = Array.from(byAssignment.entries())
    .map(([topic, v]) => ({ topic, avg: Math.round(v.sum / v.n) }))
    .sort((a, b) => a.avg - b.avg)
    .slice(0, 6);

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-medium text-ink">{t("title")}</h1>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard icon={<TrendingUp size={20} />} label={t("avgGrade")} value={`${avgGrade}%`} />
        <StatCard icon={<FileCheck size={20} />} label={t("submissions")} value={submissions.length} />
        <StatCard icon={<Users size={20} />} label={t("activeStudents")} value={activeStudents} />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <GradeDistribution data={distribution} />
        <HardestTopics data={hardest} />
      </div>
    </div>
  );
}

function StatCard({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string | number;
}) {
  return (
    <div className="gc-card flex items-center gap-3 p-4">
      <div className="flex h-11 w-11 items-center justify-center rounded-full bg-primary-light text-primary">
        {icon}
      </div>
      <div>
        <p className="text-2xl font-semibold text-ink">{value}</p>
        <p className="text-xs text-ink-muted">{label}</p>
      </div>
    </div>
  );
}
