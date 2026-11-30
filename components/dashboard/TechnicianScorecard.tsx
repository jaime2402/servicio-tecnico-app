"use client";

import { Star } from "lucide-react";
import { cn } from "@/lib/utils";

export interface ScorecardRatingInput {
  estrellas: number;
}

interface TechnicianScorecardProps {
  title?: string;
  countLabelSingular?: string;
  countLabelPlural?: string;
  reviews: ScorecardRatingInput[];
  selectedStar?: number | null;
  onSelectStar?: (star: number | null) => void;
  className?: string;
}

export function renderRatingStars(rating: number) {
  return Array.from({ length: 5 }).map((_, i) => (
    <Star
      key={i}
      aria-hidden="true"
      className={`w-4 h-4 ${
        i < Math.round(rating)
          ? "fill-amber-400 text-amber-400"
          : "text-muted-foreground/30"
      }`}
    />
  ));
}

export default function TechnicianScorecard({
  title = "Reputación global",
  countLabelSingular = "Reseña",
  countLabelPlural = "Reseñas",
  reviews,
  selectedStar = null,
  onSelectStar,
  className,
}: TechnicianScorecardProps) {
  const total = reviews.length;
  const avgNum =
    total > 0
      ? reviews.reduce((acc, r) => acc + Number(r.estrellas || 0), 0) / total
      : 0;
  const avgText = avgNum.toFixed(1);

  const distribution = [5, 4, 3, 2, 1].map((stars) => {
    const count = reviews.filter((r) => Math.round(r.estrellas) === stars).length;
    const pct = total > 0 ? Math.round((count / total) * 100) : 0;
    return { stars, count, pct };
  });

  const interactive = typeof onSelectStar === "function";

  return (
    <div
      className={cn(
        "rounded-2xl border border-border bg-card p-6 shadow-2xs flex flex-col justify-between gap-4",
        className
      )}
    >
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            {title}
          </p>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="text-4xl font-bold tracking-tight text-foreground tabular-nums">
              {avgText}
            </span>
            <span className="text-xs text-muted-foreground">/ 5.0</span>
          </div>
          <div
            className="flex gap-0.5 mt-1.5"
            aria-label={`Calificación promedio ${avgText} de 5 estrellas`}
          >
            {renderRatingStars(avgNum)}
          </div>
        </div>

        <div className="rounded-xl border border-border bg-muted/50 px-3.5 py-2 text-center">
          <span className="block text-lg font-bold text-foreground tabular-nums">
            {total}
          </span>
          <span className="text-[11px] font-medium text-muted-foreground">
            {total === 1 ? countLabelSingular : countLabelPlural}
          </span>
        </div>
      </div>

      <div className="space-y-1.5 pt-2 border-t border-border">
        {interactive && (
          <div className="flex items-center justify-between text-[11px] text-muted-foreground mb-1">
            <span>Filtra por calificación</span>
            {selectedStar !== null && (
              <button
                type="button"
                onClick={() => onSelectStar(null)}
                className="text-primary font-semibold hover:underline cursor-pointer"
              >
                Ver todas
              </button>
            )}
          </div>
        )}

        {distribution.map((row) => {
          const isSelected = selectedStar === row.stars;
          const barContent = (
            <>
              <span className="w-7 text-left font-mono text-[11px] text-muted-foreground tabular-nums">
                {row.stars}★
              </span>
              <div
                role="meter"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={row.pct}
                aria-label={`${row.pct}% de reseñas con ${row.stars} estrellas`}
                className="flex-1 h-2 rounded-full bg-muted overflow-hidden"
              >
                <div
                  className="h-full rounded-full bg-amber-400 transition-all"
                  style={{ width: `${row.pct}%` }}
                />
              </div>
              <span className="w-7 text-right font-mono text-[11px] text-muted-foreground tabular-nums">
                {row.count}
              </span>
            </>
          );

          return interactive ? (
            <button
              key={row.stars}
              type="button"
              onClick={() => onSelectStar(isSelected ? null : row.stars)}
              aria-pressed={isSelected}
              aria-label={`Filtrar reseñas de ${row.stars} estrellas (${row.count})`}
              className={cn(
                "w-full min-h-[36px] flex items-center gap-2 text-xs rounded-lg px-2 py-1.5 transition-colors cursor-pointer",
                isSelected ? "bg-primary/10 text-foreground" : "hover:bg-muted/60"
              )}
            >
              {barContent}
            </button>
          ) : (
            <div key={row.stars} className="flex items-center gap-2 text-xs py-0.5">
              {barContent}
            </div>
          );
        })}
      </div>
    </div>
  );
}
