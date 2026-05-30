"use client";

import { useTranslations } from "next-intl";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from "recharts";

export function GradeDistribution({
  data,
}: {
  data: { bucket: string; count: number }[];
}) {
  const t = useTranslations("dashboard");
  return (
    <div className="gc-card p-4">
      <h3 className="mb-3 text-sm font-medium text-ink">
        {t("gradeDistribution")}
      </h3>
      <ResponsiveContainer width="100%" height={220}>
        <BarChart data={data}>
          <XAxis dataKey="bucket" fontSize={12} />
          <YAxis allowDecimals={false} fontSize={12} />
          <Tooltip />
          <Bar dataKey="count" fill="#1a73e8" radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function HardestTopics({
  data,
}: {
  data: { topic: string; avg: number }[];
}) {
  const t = useTranslations("dashboard");
  return (
    <div className="gc-card p-4">
      <h3 className="mb-3 text-sm font-medium text-ink">
        {t("hardestTopics")}
      </h3>
      {data.length === 0 ? (
        <p className="text-sm text-ink-muted">{t("noData")}</p>
      ) : (
        <ResponsiveContainer width="100%" height={220}>
          <BarChart data={data} layout="vertical" margin={{ left: 20 }}>
            <XAxis type="number" domain={[0, 100]} fontSize={12} />
            <YAxis type="category" dataKey="topic" width={120} fontSize={11} />
            <Tooltip />
            <Bar dataKey="avg" radius={[0, 4, 4, 0]}>
              {data.map((d, i) => (
                <Cell
                  key={i}
                  fill={d.avg < 60 ? "#d93025" : d.avg < 80 ? "#e8710a" : "#0b8043"}
                />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      )}
    </div>
  );
}
