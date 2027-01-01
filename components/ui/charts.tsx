"use client";

/* ============================================================================
 * Loop Alpha — Chart kit (Recharts wrapper)
 * Design-system enforced: single glass tooltip per chart, brand palette,
 * non-overlapping month ticks (short labels + min tick gap), consistent
 * grid/axes. Pages compose these primitives only.
 * ========================================================================== */
import { useId, useMemo, type ReactNode } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  TooltipProps,
  XAxis,
  YAxis,
} from "recharts";
import { fmtK } from "@/lib/format";

export const CHART = {
  turq: "#12C7C4",
  turqDark: "#0AA39F",
  lime: "#A8E600",
  green: "#38B84A",
  teal: "#064E50",
  amber: "#F4B740",
  coral: "#F07867",
  slate: "#5c7a7c",
} as const;

/* --------------------------- shared style atoms --------------------------- */
const TICK = { fontSize: 10.5, fill: "rgba(9,45,47,0.62)" } as const;

/** "2026-01" → "Jan", disambiguating years only when several are present. */
export function monthShort(mm: string, multiYear = false): string {
  const [y, m] = mm.split("-").map(Number);
  const names = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const base = names[(m ?? 1) - 1] ?? "?";
  return multiYear ? `${base} ${String(y ?? 0).slice(2)}` : base;
}

function monthLong(mm: string): string {
  const [y, m] = mm.split("-").map(Number);
  const names = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  return `${names[(m ?? 1) - 1] ?? "?"} ${y}`;
}

export function isMultiYear(months: string[]): boolean {
  return new Set(months.map((m) => m.slice(0, 4))).size > 1;
}

/* ------------------------------- tooltip --------------------------------- */
interface TipRow {
  name: string;
  value: number;
  color: string;
  unit?: string;
}
function GlassTooltip({
  active,
  payload,
  label,
  hideDot,
}: TooltipProps<number, string> & { hideDot?: boolean }) {
  if (!active || !payload?.length) return null;
  const rows: TipRow[] = payload
    .filter((p) => typeof p.value === "number")
    .map((p) => ({
      name: String(p.name),
      value: p.value as number,
      color: String(p.color ?? p.stroke ?? (p as { color?: string }).color ?? (p.payload as { color?: string } | null)?.color ?? "#12C7C4"),
      unit: (p.payload as { __unit?: string } | undefined)?.__unit,
    }));
  return (
    <div className="glass rounded-xl px-3 py-2 shadow-card text-[12px] min-w-[106px] max-w-[240px]">
      {label != null && (
        <div className="text-[10.5px] font-bold uppercase tracking-[0.05em] text-brand-slate/65 mb-1">{label}</div>
      )}
      <div className="space-y-0.5">
        {rows.slice(0, 4).map((r, i) => (
          <div key={i} className="flex items-center gap-1.5">
            {!hideDot && <span className="h-2 w-2 rounded-full shrink-0" style={{ background: r.color }} />}
            <span className="text-brand-slate/75 truncate">{r.name}</span>
            <span className="ml-auto num-tabular font-semibold text-brand-ink whitespace-nowrap">
              {fmtK(r.value, 1)}
              {r.unit && <span className="text-brand-slate/60 font-normal"> {r.unit}</span>}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

/* -------------------------------- ChartBox ------------------------------- */
export function ChartBox({ height = 230, children }: { height?: number; children: ReactNode }) {
  return (
    <div style={{ width: "100%", height }}>
      <ResponsiveContainer width="100%" height="100%">
        {children as never}
      </ResponsiveContainer>
    </div>
  );
}

/* ------------------------------- TrendArea ------------------------------- */
export interface SeriesDef {
  key: string;
  name: string;
  color: string;
  unit?: string;
  /** Draw as a line (secondary series) instead of a filled area. */
  line?: boolean;
}

/**
 * Monthly trend chart. Data entries carry the raw month ("2026-07") under
 * `xKey`; axis ticks show short labels and tooltips show the long label.
 * Multiple area series stack; `line: true` series overlay unstacked.
 */
export function TrendArea({
  data,
  series,
  height = 230,
}: {
  data: Array<Record<string, number | string>>;
  series: SeriesDef[];
  height?: number;
}) {
  const gid = useId().replace(/[:]/g, "");
  const multiYear = isMultiYear(data.map((d) => String(d.month)));
  const chartData = useMemo(
    () => data.map((d) => ({ ...d, __tick: monthShort(String(d.month), multiYear), __full: monthLong(String(d.month)), __unit: series[0]?.unit })),
    [data, multiYear, series]
  );
  const stacked = series.filter((s) => !s.line).length > 1;
  return (
    <ChartBox height={height}>
      <AreaChart data={chartData} margin={{ top: 8, right: 8, bottom: 0, left: -10 }}>
        <defs>
          {series
            .filter((s) => !s.line)
            .map((s) => (
              <linearGradient key={s.key} id={`g-${gid}-${s.key}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={s.color} stopOpacity={0.42} />
                <stop offset="100%" stopColor={s.color} stopOpacity={0.05} />
              </linearGradient>
            ))}
        </defs>
        <CartesianGrid stroke="rgba(6,78,80,0.08)" vertical={false} />
        <XAxis dataKey="__tick" tick={TICK} axisLine={false} tickLine={false} interval="preserveStartEnd" minTickGap={16} dy={5} />
        <YAxis tick={TICK} axisLine={false} tickLine={false} width={42} tickFormatter={(v: number) => fmtK(v, 0)} />
        <Tooltip
          cursor={{ stroke: "rgba(6,78,80,0.25)", strokeWidth: 1, strokeDasharray: "4 3" }}
          content={<GlassTooltip />}
        />
        <Legend
          verticalAlign="top"
          height={24}
          align="left"
          iconType="circle"
          iconSize={8}
          formatter={(v: string) => <span className="text-[11.5px] text-brand-slate/80 font-medium">{v}</span>}
        />
        {series.map((s, i) =>
          s.line ? (
            <Line key={s.key} type="monotone" dataKey={s.key} name={s.name} stroke={s.color} strokeWidth={2.2} dot={false} activeDot={{ r: 3.5 }} />
          ) : (
            <Area
              key={s.key}
              type="monotone"
              dataKey={s.key}
              name={s.name}
              stroke={s.color}
              strokeWidth={2}
              fill={`url(#g-${gid}-${s.key})`}
              fillOpacity={1}
              stackId={stacked ? "stack" : undefined}
              connectNulls
            />
          )
        )}
      </AreaChart>
    </ChartBox>
  );
}

/* ------------------------------- Bars ------------------------------------ */
export function Bars({
  data,
  yKey,
  color = CHART.turq,
  height = 210,
  unit,
  colorByIndex,
  radius = 5,
  name = "value",
}: {
  data: Array<Record<string, number | string>>;
  yKey: string;
  color?: string;
  height?: number;
  unit?: string;
  /** One colour per bar (same length as data). */
  colorByIndex?: string[];
  radius?: number;
  name?: string;
}) {
  const multiYear = isMultiYear(data.map((d) => String(d.month)));
  const chartData = useMemo(
    () => data.map((d) => ({ ...d, __tick: monthShort(String(d.month), multiYear), __full: monthLong(String(d.month)), __unit: unit })),
    [data, multiYear, unit]
  );
  return (
    <ChartBox height={height}>
      <BarChart data={chartData} margin={{ top: 8, right: 8, bottom: 0, left: -10 }}>
        <CartesianGrid stroke="rgba(6,78,80,0.08)" vertical={false} />
        <XAxis dataKey="__tick" tick={TICK} axisLine={false} tickLine={false} interval="preserveStartEnd" minTickGap={12} dy={5} />
        <YAxis tick={TICK} axisLine={false} tickLine={false} width={42} tickFormatter={(v: number) => fmtK(v, 0)} />
        <Tooltip cursor={{ fill: "rgba(6,78,80,0.06)" }} content={<GlassTooltip />} />
        <Bar dataKey={yKey} radius={[radius, radius, 0, 0]} maxBarSize={34} name={name}>
          {chartData.map((_, i) => (
            <Cell key={i} fill={colorByIndex?.[i % colorByIndex.length] ?? color} />
          ))}
        </Bar>
      </BarChart>
    </ChartBox>
  );
}

/* ------------------------------- Donut ----------------------------------- */
export function Donut({
  data,
  height = 220,
  center,
  cutout = "68%",
}: {
  data: Array<{ name: string; value: number; color: string; unit?: string }>;
  height?: number;
  center?: ReactNode;
  cutout?: string;
}) {
  return (
    <div className="relative" style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Tooltip content={<GlassTooltip hideDot />} />
          <Pie
            data={data}
            dataKey="value"
            nameKey="name"
            innerRadius={cutout}
            outerRadius="94%"
            paddingAngle={2.5}
            strokeWidth={0}
            startAngle={90}
            endAngle={-270}
          >
            {data.map((d, i) => (
              <Cell key={i} fill={d.color} />
            ))}
          </Pie>
        </PieChart>
      </ResponsiveContainer>
      {center && (
        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
          {center}
        </div>
      )}
    </div>
  );
}

/* ---------------------------- HBars (CSS bars) ---------------------------- */
export function HBars({
  items,
  height,
  max,
  formatValue,
}: {
  items: Array<{ name: string; value: number; color: string; note?: string }>;
  height?: number;
  max?: number;
  formatValue?: (n: number) => string;
}) {
  const top = max ?? Math.max(...items.map((i) => i.value), 1e-9);
  return (
    <div className="space-y-3" style={height ? { height } : undefined}>
      {items.map((it) => (
        <div key={it.name}>
          <div className="flex items-baseline justify-between gap-3 mb-1">
            <span className="text-[11.5px] font-medium text-brand-slate/85 truncate">{it.name}</span>
            <span className="num-tabular text-[11.5px] font-bold text-brand-ink whitespace-nowrap">
              {formatValue ? formatValue(it.value) : fmtK(it.value, 1)}
            </span>
          </div>
          <div className="h-2 rounded-full bg-[#064E50]/8 overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-500"
              style={{ width: `${Math.max(2, (it.value / top) * 100)}%`, background: `linear-gradient(90deg, ${it.color}CC, ${it.color})` }}
            />
          </div>
          {it.note && <div className="text-[10px] text-brand-slate/55 mt-0.5 leading-snug">{it.note}</div>}
        </div>
      ))}
    </div>
  );
}

/* ------------------------------ MiniLegend ------------------------------- */
export function MiniLegend({
  items,
  className,
}: {
  items: Array<{ name: string; color: string; value?: string }>;
  className?: string;
}) {
  return (
    <div className={className}>
      {items.map((it) => (
        <div key={it.name} className="flex items-center gap-2 mb-1.5">
          <span className="h-2.5 w-2.5 rounded-[3px] shrink-0" style={{ background: it.color }} />
          <span className="text-[11.5px] text-brand-slate/80 truncate">{it.name}</span>
          {it.value && <span className="ml-auto num-tabular text-[11.5px] font-semibold text-brand-ink pl-2 whitespace-nowrap">{it.value}</span>}
        </div>
      ))}
    </div>
  );
}
