"use client";

import { useState } from "react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { ChevronLeft, ChevronRight, ShieldCheck, Star } from "lucide-react";
import { cn } from "@/lib/utils";

interface ReviewItem {
  id: number;
  author: string;
  role: string;
  device: string;
  rating: number;
  quote: string;
  date: string;
  workshop: string;
}

const REVIEWS: ReviewItem[] = [
  {
    id: 1,
    author: "Carlos Méndez",
    role: "Arquitecto independiente",
    device: "Apple iPhone 14 Pro · Cambio OLED",
    rating: 5,
    quote:
      "Me enviaron fotos del daño interno y el desglose exacto antes de cobrar un peso. Aprobé desde el celular y el mismo día recogí con mi PIN y garantía digital.",
    date: "Hace 3 días",
    workshop: "TechFix Villahermosa",
  },
  {
    id: 2,
    author: "Ana García Ruiz",
    role: "Diseñadora UX",
    device: "Dell Latitude 5420 · Flex eDP + Pasta MX-6",
    rating: 5,
    quote:
      "Lo que más tranquilidad me dio fue ver cada etapa en vivo y chatear directo con el técnico. Ya no tuve que llamar diez veces para saber si mi laptop estaba lista.",
    date: "Hace 1 semana",
    workshop: "TechFix Villahermosa",
  },
  {
    id: 3,
    author: "Diego Ramírez Vega",
    role: "Desarrollador de software",
    device: "Nintendo Switch OLED · Puerto USB-C",
    rating: 5,
    quote:
      "Microsoldadura impecable, factura CFDI descargada en un clic y el código QR del equipo me deja ver todo el historial de piezas cambiadas.",
    date: "Hace 2 semanas",
    workshop: "LinkFix Lab Tabasco 2000",
  },
  {
    id: 4,
    author: "Mariana López",
    role: "Contadora",
    device: "MacBook Pro M3 · Mantenimiento y MagSafe",
    rating: 5,
    quote:
      "Agendé visita a domicilio con horario exacto. El especialista llegó puntual, validó mi PIN en puerta y entregó constancia digital al instante.",
    date: "Hace 3 semanas",
    workshop: "LinkFix Centro Sur",
  },
];

const RATING_DISTRIBUTION = [
  { stars: 5, pct: 94, count: 312 },
  { stars: 4, pct: 5, count: 16 },
  { stars: 3, pct: 1, count: 4 },
  { stars: 2, pct: 0, count: 0 },
  { stars: 1, pct: 0, count: 0 },
];

/**
 * Animated Reviews Carousel + Rating Distribution Bars
 * Inspired by 21st.dev (educalvolpz/reviews-carousel [id: 18924] & ruixen.ui/review-filter-bars [id: 8243]).
 */
export function ReviewsCarouselSection() {
  const [index, setIndex] = useState(0);
  const reduceMotion = useReducedMotion();

  const prev = () => setIndex((i) => (i - 1 + REVIEWS.length) % REVIEWS.length);
  const next = () => setIndex((i) => (i + 1) % REVIEWS.length);
  const active = REVIEWS[index];

  return (
    <section className="py-20 px-6 bg-background border-t border-border">
      <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
        {/* Columna izquierda: Resumen de calificación y barras de distribución */}
        <div className="lg:col-span-5 space-y-6">
          <div>
            <p className="font-mono text-xs font-semibold uppercase tracking-[0.16em] text-primary mb-2">
              Reseñas auditadas por folio
            </p>
            <h2 className="text-3xl font-bold tracking-tight text-foreground">
              Clientes reales, reparaciones verificadas con QR.
            </h2>
          </div>

          <div className="rounded-2xl border border-border bg-card p-5 space-y-4 shadow-2xs">
            <div className="flex items-center justify-between gap-4 pb-3 border-b border-border">
              <div>
                <p className="text-4xl font-bold tracking-tight tabular-nums text-foreground">
                  4.9
                  <span className="text-lg font-normal text-muted-foreground">/5</span>
                </p>
                <div className="flex items-center gap-0.5 mt-1" aria-label="4.9 de 5 estrellas">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star
                      key={i}
                      className="w-4 h-4 fill-amber-400 text-amber-400"
                      aria-hidden="true"
                    />
                  ))}
                </div>
              </div>
              <div className="text-right">
                <p className="font-mono text-xs font-bold text-foreground tabular-nums">
                  332 reseñas
                </p>
                <p className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium">
                  100% vinculadas a orden
                </p>
              </div>
            </div>

            <div className="space-y-2">
              {RATING_DISTRIBUTION.map((row) => (
                <div key={row.stars} className="flex items-center gap-2.5 text-xs">
                  <span className="font-mono w-7 text-muted-foreground tabular-nums shrink-0">
                    {row.stars}★
                  </span>
                  <div className="flex-1 h-2 rounded-full bg-muted overflow-hidden">
                    <div
                      className="h-full rounded-full bg-primary transition-all duration-500"
                      style={{ width: `${row.pct}%` }}
                    />
                  </div>
                  <span className="font-mono text-[11px] text-muted-foreground w-9 text-right tabular-nums shrink-0">
                    {row.pct}%
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Columna derecha: Tarjeta animada interactiva */}
        <div
          className="lg:col-span-7 space-y-4"
          onKeyDown={(e) => {
            if (e.key === "ArrowLeft") prev();
            if (e.key === "ArrowRight") next();
          }}
        >
          <div className="relative min-h-[250px] rounded-2xl border border-border bg-card p-6 sm:p-8 shadow-sm overflow-hidden flex flex-col justify-between">
            <AnimatePresence mode="wait">
              <motion.article
                key={active.id}
                initial={reduceMotion ? false : { opacity: 0, x: 18 }}
                animate={{ opacity: 1, x: 0 }}
                exit={reduceMotion ? undefined : { opacity: 0, x: -18 }}
                transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
                className="space-y-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1">
                    {Array.from({ length: active.rating }).map((_, i) => (
                      <Star
                        key={i}
                        className="w-4 h-4 fill-amber-400 text-amber-400"
                        aria-hidden="true"
                      />
                    ))}
                  </div>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-emerald-700 dark:text-emerald-400">
                    <ShieldCheck className="w-3 h-3" aria-hidden="true" />
                    Orden verificada · {active.date}
                  </span>
                </div>

                <blockquote className="text-base sm:text-lg font-medium leading-relaxed text-foreground">
                  &ldquo;{active.quote}&rdquo;
                </blockquote>

                <div className="pt-4 border-t border-border flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-bold text-foreground">{active.author}</p>
                    <p className="text-xs text-muted-foreground">
                      {active.role} · {active.workshop}
                    </p>
                  </div>
                  <span className="rounded-lg bg-muted px-2.5 py-1 font-mono text-[11px] font-semibold text-primary">
                    {active.device}
                  </span>
                </div>
              </motion.article>
            </AnimatePresence>
          </div>

          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-1.5" role="tablist" aria-label="Seleccionar reseña">
              {REVIEWS.map((r, i) => (
                <button
                  key={r.id}
                  type="button"
                  role="tab"
                  aria-selected={i === index}
                  aria-label={`Ver reseña de ${r.author}`}
                  onClick={() => setIndex(i)}
                  className={cn(
                    "h-2 rounded-full transition-all cursor-pointer",
                    i === index ? "w-7 bg-primary" : "w-2 bg-border hover:bg-muted-foreground"
                  )}
                />
              ))}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={prev}
                aria-label="Reseña anterior"
                className="size-10 rounded-xl border border-border bg-card hover:bg-muted flex items-center justify-center text-foreground transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={next}
                aria-label="Siguiente reseña"
                className="size-10 rounded-xl border border-border bg-card hover:bg-muted flex items-center justify-center text-foreground transition-colors cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
