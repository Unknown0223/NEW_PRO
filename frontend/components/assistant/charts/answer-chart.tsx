"use client";

/**
 * AI Assistant — javob diagrammasi.
 *
 * Backend `AiChart` spetsifikatsiyasini beradi (labels + series), bu komponent
 * recharts bilan chizadi. Diagramma turi javob mazmuniga qarab tanlanadi:
 * bar / line / area / pie / donut.
 */
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from "recharts";
import type { AiChart } from "@/components/assistant/types";

const COLORS = [
  "#0f9d89",
  "#1e63c9",
  "#e09b25",
  "#8b5cf6",
  "#cf6242",
  "#35c8ae",
  "#4d8ff0",
  "#d97746"
];

function formatCompact(value: number): string {
  const abs = Math.abs(value);
  if (abs >= 1_000_000_000) return `${(value / 1_000_000_000).toFixed(1)} mlrd`;
  if (abs >= 1_000_000) return `${(value / 1_000_000).toFixed(1)} mln`;
  if (abs >= 1_000) return `${Math.round(value / 1_000)} ming`;
  return String(Math.round(value));
}

function formatFull(value: number, format: "money" | "number"): string {
  const text = new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 2 }).format(value);
  return format === "money" ? `${text} so‘m` : text;
}

function shortLabel(label: string, max = 18): string {
  const clean = label.replace(/\s+/g, " ").trim();
  return clean.length > max ? `${clean.slice(0, max - 1)}…` : clean;
}

const KIND_LABEL: Record<AiChart["kind"], string> = {
  bar: "Ustunli diagramma",
  line: "Chiziqli grafik",
  area: "Dinamika",
  pie: "Ulushlar",
  donut: "Ulushlar"
};

export function AnswerChart({ chart }: { chart: AiChart }) {
  const primary = chart.series[0];
  if (!primary || chart.labels.length < 2) return null;
  /* SVG `id` faqat lotin harflari, raqam va `-` dan iborat bo‘lishi kerak. */
  const gradientKey = chart.id.replace(/[^a-zA-Z0-9_-]/g, "");

  const data = chart.labels.map((label, index) => {
    const row: Record<string, string | number> = { label: shortLabel(label), fullLabel: label };
    for (const series of chart.series) {
      row[series.name] = series.values[index] ?? 0;
    }
    return row;
  });

  const pieData = chart.labels.map((label, index) => ({
    name: label,
    value: primary.values[index] ?? 0
  }));
  const total = pieData.reduce((sum, item) => sum + item.value, 0);

  const tooltip = (
    <Tooltip
      cursor={{ fill: "rgba(15,157,137,0.08)" }}
      contentStyle={{
        fontSize: 11,
        borderRadius: 12,
        border: "1px solid var(--ai-line)",
        background: "var(--ai-surface)",
        color: "var(--ai-text)"
      }}
      formatter={(value: unknown) => formatFull(Number(value), chart.format)}
    />
  );
  const yAxis = (
    <YAxis
      tick={{ fontSize: 9 }}
      tickFormatter={(value: number) => formatCompact(value)}
      width={44}
    />
  );
  const grid = <CartesianGrid strokeDasharray="3 3" stroke="var(--ai-line)" vertical={false} />;
  const xAxis = (
    <XAxis
      dataKey="label"
      tick={{ fontSize: 9 }}
      interval={0}
      angle={data.length > 6 ? -18 : 0}
      textAnchor={data.length > 6 ? "end" : "middle"}
      height={data.length > 6 ? 40 : 24}
    />
  );

  return (
    <div className="mt-4 overflow-hidden rounded-2xl border border-[var(--ai-line)] bg-[var(--ai-surface)]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--ai-line)] bg-[var(--ai-surface-2)] px-4 py-2.5">
        <div className="min-w-0">
          <p className="truncate text-[12px] font-semibold text-[var(--ai-text)]">{chart.title}</p>
          {chart.subtitle ? (
            <p className="truncate text-[10px] text-[var(--ai-faint)]">{chart.subtitle}</p>
          ) : null}
        </div>
        <span className="rounded-full bg-[var(--ai-teal-soft)] px-2 py-0.5 text-[9px] font-semibold text-[var(--ai-teal)]">
          {KIND_LABEL[chart.kind]}
        </span>
      </div>

      <div className="h-[230px] w-full px-2 pb-2 pt-3">
        <ResponsiveContainer width="100%" height="100%">
          {chart.kind === "pie" || chart.kind === "donut" ? (
            <PieChart>
              <Pie
                data={pieData}
                dataKey="value"
                nameKey="name"
                innerRadius={chart.kind === "donut" ? "52%" : 0}
                outerRadius="84%"
                paddingAngle={1.5}
                stroke="none"
              >
                {pieData.map((item, index) => (
                  <Cell key={`${item.name}-${index}`} fill={COLORS[index % COLORS.length]} />
                ))}
              </Pie>
              {tooltip}
            </PieChart>
          ) : chart.kind === "line" ? (
            <LineChart data={data} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
              {grid}
              {xAxis}
              {yAxis}
              {tooltip}
              {chart.series.length > 1 ? <Legend wrapperStyle={{ fontSize: 10 }} /> : null}
              {chart.series.map((series, index) => (
                <Line
                  key={series.name}
                  type="monotone"
                  dataKey={series.name}
                  stroke={COLORS[index % COLORS.length]}
                  strokeWidth={2}
                  dot={false}
                />
              ))}
            </LineChart>
          ) : chart.kind === "area" ? (
            <AreaChart data={data} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
              <defs>
                {chart.series.map((series, index) => (
                  <linearGradient
                    key={series.name}
                    id={`ai-area-${gradientKey}-${index}`}
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="1"
                  >
                    <stop
                      offset="0%"
                      stopColor={COLORS[index % COLORS.length]}
                      stopOpacity={0.35}
                    />
                    <stop
                      offset="100%"
                      stopColor={COLORS[index % COLORS.length]}
                      stopOpacity={0.02}
                    />
                  </linearGradient>
                ))}
              </defs>
              {grid}
              {xAxis}
              {yAxis}
              {tooltip}
              {chart.series.length > 1 ? <Legend wrapperStyle={{ fontSize: 10 }} /> : null}
              {chart.series.map((series, index) => (
                <Area
                  key={series.name}
                  type="monotone"
                  dataKey={series.name}
                  stroke={COLORS[index % COLORS.length]}
                  strokeWidth={2}
                  fill={`url(#ai-area-${gradientKey}-${index})`}
                />
              ))}
            </AreaChart>
          ) : (
            <BarChart data={data} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
              {grid}
              {xAxis}
              {yAxis}
              {tooltip}
              {chart.series.length > 1 ? <Legend wrapperStyle={{ fontSize: 10 }} /> : null}
              {chart.series.map((series, index) => (
                <Bar
                  key={series.name}
                  dataKey={series.name}
                  fill={COLORS[index % COLORS.length]}
                  radius={[4, 4, 0, 0]}
                  maxBarSize={46}
                />
              ))}
            </BarChart>
          )}
        </ResponsiveContainer>
      </div>

      {chart.kind === "pie" || chart.kind === "donut" ? (
        <ul className="grid grid-cols-1 gap-x-4 gap-y-1 border-t border-[var(--ai-line)] px-4 py-2.5 text-[10.5px] sm:grid-cols-2">
          {pieData.map((item, index) => (
            <li key={`${item.name}-legend`} className="flex items-center gap-2">
              <span
                className="size-2 shrink-0 rounded-full"
                style={{ background: COLORS[index % COLORS.length] }}
              />
              <span className="min-w-0 flex-1 truncate text-[var(--ai-muted)]">{item.name}</span>
              <span className="shrink-0 font-semibold text-[var(--ai-text)]">
                {total ? `${((item.value / total) * 100).toFixed(1)}%` : "—"}
              </span>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
