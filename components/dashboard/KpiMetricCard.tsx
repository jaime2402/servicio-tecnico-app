"use client";

import { useId } from "react";
import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import { NumberTicker } from "@/components/ui/number-ticker";
import { cn } from "@/lib/utils";

export interface KpiMetricProps {
  label: string;
  value: string;
  delta?: string;
  positive?: boolean;
  subtitle?: string;
  spark?: number[];
}

function buildSparkPath(values: number[], w: number, h: number) {
  if (values.length < 2) return "";
  const min = Math.min(...values);
  const max = Math.max(...values);
  const pts = values.map((v, i) => [
    (i / (values.length - 1)) * (w - 4) + 2,
    h - 3 - ((v - min) / (max - min || 1)) * (h - 6),
  ]);
  return pts
    .map((p, i) => `${i === 0 ? "M" : "L"}${p[0].toFixed(1)},${p[1].toFixed(1)}`)
    .join(" ");
}

export default function KpiMetricCard({
  label,
  value,
  delta,
  positive = true,
  subtitle,
  spark,
}: KpiMetricProps) {
  const gradId = useId();
  const w = 78;
  const h = 32;
  const linePath = spark && spark.length > 1 ? buildSparkPath(spark, w, h) : "";
  const areaPath = linePath ? `${linePath} L${w - 2},${h} L2,${h} Z` : "";

  return (
    <article className="relative flex flex-col justify-between rounded-2xl border border-border bg-card p-4 md:p-5 shadow-2xs transition-colors hover:border-primary/35">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-xs font-medium text-muted-foreground">{label}</h3>
        {delta && (
          <span
            className={cn(
              "inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 font-mono text-[11px] font-semibold tabular-nums",
              positive
                ? "bg-emerald-500/12 text-emerald-700 dark:text-emerald-400"
                : "bg-amber-500/12 text-amber-700 dark:text-amber-400"
            )}
          >
            {positive ? (
              <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
            ) : (
              <ArrowDownRight className="w-3 h-3" aria-hidden="true" />
            )}
            {delta}
          </span>
        )}
      </div>

      <div className="mt-3 flex items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="text-2xl md:text-[28px] font-bold tracking-tight leading-none tabular-nums text-foreground">
            <NumberTicker value={value} />
          </p>
          {subtitle && (
            <p className="mt-2 text-xs text-muted-foreground truncate">
              {subtitle}
            </p>
          )}
        </div>

        {linePath && (
          <svg
            aria-hidden="true"
            width={w}
            height={h}
            viewBox={`0 0 ${w} ${h}`}
            className="hidden sm:block shrink-0 overflow-visible"
          >
            <defs>
              <linearGradient id={gradId} x1="0" x2="0" y1="0" y2="1">
                <stop
                  offset="0%"
                  stopColor={positive ? "var(--primary)" : "var(--warning)"}
                  stopOpacity="0.22"
                />
                <stop
                  offset="100%"
                  stopColor={positive ? "var(--primary)" : "var(--warning)"}
                  stopOpacity="0"
                />
              </linearGradient>
            </defs>
            <path d={areaPath} fill={`url(#${gradId})`} />
            <path
              d={linePath}
              fill="none"
              stroke={positive ? "var(--primary)" : "var(--warning)"}
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        )}
      </div>
    </article>
  );
}
