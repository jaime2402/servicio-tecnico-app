"use client";

import { useState, useMemo, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Calendar, MessageSquare, Star, Wrench, Award } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface TallerValoracionItem {
  id_resena: number;
  id_servicio: number;
  estrellas: number;
  comentario: string;
  fechaIso: string | null;
  clienteNombre: string;
  equipo: string;
  tecnicoNombre: string | null;
  respuestaTecnico: string | null;
  fechaRespuestaIso: string | null;
}

export default function TallerValoracionesClient({
  tallerNombre,
  resenas,
}: {
  tallerNombre: string;
  resenas: TallerValoracionItem[];
}) {
  const router = useRouter();
  const [starFilter, setStarFilter] = useState<number | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        router.refresh();
      }
    }, 6000);
    const onFocus = () => router.refresh();
    window.addEventListener("focus", onFocus);
    return () => {
      window.clearInterval(id);
      window.removeEventListener("focus", onFocus);
    };
  }, [router]);

  const stats = useMemo(() => {
    const total = resenas.length;
    const counts: Record<1 | 2 | 3 | 4 | 5, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    let sum = 0;
    for (const r of resenas) {
      const s = Math.min(5, Math.max(1, Math.round(Number(r.estrellas || 0)))) as 1 | 2 | 3 | 4 | 5;
      counts[s] += 1;
      sum += s;
    }
    const avg = total > 0 ? Number((sum / total).toFixed(1)) : 0;
    return { total, counts, avg };
  }, [resenas]);

  const filteredResenas = useMemo(() => {
    if (!starFilter) return resenas;
    return resenas.filter((r) => Math.round(Number(r.estrellas || 0)) === starFilter);
  }, [resenas, starFilter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            Valoraciones de {tallerNombre}
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
            Calificaciones reales de tus clientes y desglose por estrellas de cada servicio atendido.
          </p>
        </div>
        <Badge
          variant="outline"
          className="h-8 px-3 rounded-full text-xs font-semibold gap-1.5"
        >
          <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" aria-hidden="true" />
          {stats.total} {stats.total === 1 ? "opinión" : "opiniones"}
        </Badge>
      </div>

      {/* Tarjeta principal estilo Mercado Libre / Mercado Pago / Tienda */}
      <section className="rounded-2xl border border-border bg-card p-6 shadow-sm">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
          {/* Promedio grande */}
          <div className="md:col-span-4 flex flex-col items-center md:items-start justify-center md:border-r md:border-border md:pr-6 space-y-2">
            <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              Calificación general
            </span>
            <div className="flex items-baseline gap-2">
              <span className="text-5xl font-extrabold tracking-tight tabular-nums text-foreground">
                {stats.total > 0 ? stats.avg.toFixed(1) : "0.0"}
              </span>
              <span className="text-sm font-medium text-muted-foreground">/ 5.0</span>
            </div>
            <div className="flex items-center gap-1" aria-label={`${stats.avg} de 5 estrellas`}>
              {[1, 2, 3, 4, 5].map((i) => (
                <Star
                  key={i}
                  className={cn(
                    "w-5 h-5",
                    stats.total > 0 && i <= Math.round(stats.avg)
                      ? "fill-amber-400 text-amber-400"
                      : "text-muted-foreground/30"
                  )}
                  aria-hidden="true"
                />
              ))}
            </div>
            <p className="text-xs text-muted-foreground">
              {stats.total > 0
                ? `Promedio entre ${stats.total} ${stats.total === 1 ? "calificación" : "calificaciones"}`
                : "Aún sin calificaciones de clientes"}
            </p>
          </div>

          {/* Barritas clásicas de 5 a 1 estrellas */}
          <div className="md:col-span-8 space-y-2.5">
            {([5, 4, 3, 2, 1] as const).map((star) => {
              const count = stats.counts[star];
              const pct = stats.total > 0 ? Math.round((count / stats.total) * 100) : 0;
              const isActive = starFilter === star;
              return (
                <button
                  key={star}
                  type="button"
                  onClick={() => setStarFilter((prev) => (prev === star ? null : star))}
                  className={cn(
                    "w-full flex items-center gap-3 rounded-xl px-2.5 py-1.5 text-left transition-colors cursor-pointer",
                    isActive
                      ? "bg-amber-500/10 ring-1 ring-amber-500/40"
                      : "hover:bg-muted/50"
                  )}
                >
                  <span className="w-16 shrink-0 flex items-center gap-1 text-xs font-semibold text-foreground tabular-nums">
                    <span>{star}</span>
                    <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" aria-hidden="true" />
                  </span>
                  <div className="flex-1 h-2.5 rounded-full bg-muted overflow-hidden">
                    <div
                      className="h-full rounded-full bg-amber-400 transition-all duration-300"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <span className="w-20 shrink-0 text-right font-mono text-xs text-muted-foreground tabular-nums">
                    {pct}% ({count})
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {starFilter !== null && (
          <div className="mt-4 pt-4 border-t border-border flex items-center justify-between gap-2">
            <p className="text-xs text-muted-foreground">
              Mostrando reseñas de{" "}
              <strong className="text-foreground">
                {starFilter} {starFilter === 1 ? "estrella" : "estrellas"}
              </strong>{" "}
              ({filteredResenas.length})
            </p>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setStarFilter(null)}
              className="h-8 text-xs font-semibold"
            >
              Ver todas
            </Button>
          </div>
        )}
      </section>

      {/* Lista de opiniones */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-foreground flex items-center gap-2">
            <MessageSquare className="w-4 h-4 text-primary" aria-hidden="true" />
            Comentarios recientes ({filteredResenas.length})
          </h2>
        </div>

        {filteredResenas.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-card p-10 text-center space-y-2">
            <Award className="w-8 h-8 text-muted-foreground/40 mx-auto" aria-hidden="true" />
            <p className="text-sm font-semibold text-foreground">
              {starFilter !== null
                ? `No hay reseñas con ${starFilter} ${starFilter === 1 ? "estrella" : "estrellas"}`
                : "Todavía no hay reseñas para tu taller"}
            </p>
            <p className="text-xs text-muted-foreground max-w-md mx-auto">
              Cuando los clientes finalicen una orden y califiquen el servicio, sus estrellas y comentarios aparecerán aquí en tiempo real.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3">
            {filteredResenas.map((r) => (
              <article
                key={r.id_resena}
                className="rounded-2xl border border-border bg-card p-5 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-foreground">
                        {r.clienteNombre}
                      </span>
                      <span className="font-mono text-[11px] font-semibold text-primary">
                        Orden #{r.id_servicio}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                      <span>{r.equipo}</span>
                      {r.tecnicoNombre && (
                        <span className="inline-flex items-center gap-1">
                          <Wrench className="w-3 h-3" aria-hidden="true" />
                          Técnico: {r.tecnicoNombre}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 rounded-full border border-border bg-muted/40 px-2.5 py-1">
                    {[1, 2, 3, 4, 5].map((i) => (
                      <Star
                        key={i}
                        className={cn(
                          "w-3.5 h-3.5",
                          i <= r.estrellas
                            ? "fill-amber-400 text-amber-400"
                            : "text-muted-foreground/30"
                        )}
                        aria-hidden="true"
                      />
                    ))}
                  </div>
                </div>

                <p className="text-sm text-foreground leading-relaxed rounded-xl bg-muted/35 px-3.5 py-2.5">
                  &ldquo;{r.comentario}&rdquo;
                </p>

                {r.respuestaTecnico && (
                  <div className="rounded-xl border border-primary/25 bg-primary/[0.04] px-3.5 py-2.5 space-y-1">
                    <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-primary">
                      Respuesta del técnico ({r.tecnicoNombre || "Especialista"})
                    </p>
                    <p className="text-xs text-foreground">{r.respuestaTecnico}</p>
                  </div>
                )}

                {r.fechaIso && (
                  <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                    <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>
                      {new Date(r.fechaIso).toLocaleDateString("es-MX", {
                        day: "numeric",
                        month: "long",
                        year: "numeric",
                      })}
                    </span>
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
