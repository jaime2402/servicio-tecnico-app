"use client";

import { Fragment, useId, useSyncExternalStore } from "react";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import { useTheme } from "next-themes";
import { ArrowRight, ShieldCheck } from "lucide-react";
import { APP_THEMES, resolveEffectiveTheme } from "@/lib/themes";
import { cn } from "@/lib/utils";
import FluidOrb from "@/components/ui/fluid-orb";

interface BentoSpan {
  label: string;
  start: number;
  duration: number;
  highlight?: boolean;
}

const REPAIR_SPANS: BentoSpan[] = [
  { label: "recepcion_qr", start: 0, duration: 0.6 },
  { label: "diagnostico_lab", start: 0.6, duration: 1.8 },
  { label: "aprobacion_cli", start: 2.4, duration: 0.9 },
  { label: "microsoldadura", start: 3.3, duration: 4.1, highlight: true },
  { label: "pruebas_qa", start: 7.4, duration: 1.4 },
  { label: "entrega_garantia", start: 8.8, duration: 0.8 },
];

const ALERTS = [
  {
    title: "Cotización #101 aprobada por cliente",
    meta: "TechFix Villahermosa · hace 3 min",
  },
  {
    title: "Técnico Luis H. en ruta a recolección",
    meta: "Orden #104 · hace 14 min",
  },
  {
    title: "Control de calidad superado (100%)",
    meta: "iPhone 14 Pro #102 · hace 1 h",
  },
];

const COST_BARS = [4, 7, 11, 16, 20, 18, 12, 9, 6, 5, 4, 8];

const PORTAL_SHORTCUTS = [
  { keys: ["ADMIN"], label: "Panel central, KPIs y despacho", href: "/login?demo=admin" },
  { keys: ["TÉCNICO"], label: "Ruta en campo, cotización y chat", href: "/login?demo=tecnico" },
  { keys: ["CLIENTE"], label: "Seguimiento, mapa de talleres y QR", href: "/login?demo=cliente" },
];

export default function LinkFixFeatureBento() {
  const titleId = useId();
  const reduceMotion = useReducedMotion();
  const { resolvedTheme } = useTheme();
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );
  const activeThemeId = mounted ? resolveEffectiveTheme(resolvedTheme) : "light";
  const orbColor =
    APP_THEMES.find((t) => t.id === activeThemeId)?.preview.primary ?? "#1d4ed8";

  const growBar = (delay: number) =>
    reduceMotion
      ? {}
      : {
          initial: { scaleX: 0 },
          whileInView: { scaleX: 1 },
          viewport: { once: true, amount: 0.4 },
          transition: {
            type: "spring" as const,
            stiffness: 180,
            damping: 26,
            mass: 0.9,
            delay,
          },
        };

  const revealCard = (delay: number) =>
    reduceMotion
      ? {}
      : {
          initial: { opacity: 0, y: 16 },
          whileInView: { opacity: 1, y: 0 },
          viewport: { once: true, amount: 0.2 },
          transition: { duration: 0.45, delay, ease: [0.22, 1, 0.36, 1] as const },
        };

  return (
    <section
      id="plataforma"
      aria-labelledby={titleId}
      className="py-24 px-6 bg-background border-t border-border"
    >
      <div className="max-w-7xl mx-auto">
        {/* Header estilo 21st.dev Marketing Feature Bento */}
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] lg:items-end lg:gap-16">
          <div>
            <p className="font-mono text-xs font-semibold uppercase tracking-[0.16em] text-primary mb-3">
              Arquitectura operativa
            </p>
            <h2
              id={titleId}
              className="text-3xl md:text-4xl font-bold tracking-tight text-foreground leading-[1.12]"
            >
              Todo lo que ocurre desde el reporte hasta la entrega.
            </h2>
          </div>
          <div className="flex flex-col items-start gap-5">
            <p className="max-w-[48ch] text-base leading-7 text-muted-foreground">
              Cada orden genera su propia línea de tiempo técnica, presupuesto validado y canal privado. Sin llamadas a ciegas ni cobros ocultos.
            </p>
            <Link
              href="/login"
              className="inline-flex items-center gap-2 text-sm font-semibold text-primary hover:underline underline-offset-4 group"
            >
              Probar el sistema ahora
              <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" aria-hidden="true" />
            </Link>
          </div>
        </div>

        {/* 6-column Bento Grid */}
        <div className="mt-14 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-6 gap-4">
          {/* Card 1 (lg - 4 cols): Live Trace Waterfall */}
          <motion.article
            {...revealCard(0)}
            className="lg:col-span-4 flex flex-col justify-between rounded-2xl border border-border bg-card shadow-xs overflow-hidden hover:border-primary/40 transition-colors"
          >
            <div className="p-6 pb-2">
              <div className="rounded-xl border border-border bg-muted/50 p-4">
                <div className="grid grid-cols-[106px_minmax(0,1fr)] gap-x-3 items-center">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                    Etapa SLA
                  </span>
                  <div className="relative h-4 mb-2 font-mono text-[10px] text-muted-foreground">
                    {[0, 0.25, 0.5, 0.75, 1].map((t) => (
                      <span
                        key={t}
                        className="absolute top-0 -translate-x-1/2 tabular-nums first:translate-x-0 last:-translate-x-full"
                        style={{ left: `${t * 100}%` }}
                      >
                        {(t * 10).toFixed(t === 0 || t === 1 ? 0 : 1)}h
                      </span>
                    ))}
                  </div>

                  {REPAIR_SPANS.map((span, idx) => (
                    <Fragment key={span.label}>
                      <span
                        className={cn(
                          "truncate py-1.5 font-mono text-[11px]",
                          span.highlight
                            ? "font-semibold text-foreground"
                            : "text-muted-foreground"
                        )}
                      >
                        {span.label}
                      </span>
                      <div className="relative py-1.5">
                        <div
                          className="absolute inset-0 opacity-60"
                          style={{
                            backgroundImage:
                              "linear-gradient(to right, var(--border) 1px, transparent 1px)",
                            backgroundSize: "25% 100%",
                          }}
                        />
                        <div
                          className="relative h-4"
                          style={{
                            marginLeft: `${(span.start / 10) * 100}%`,
                            width: `${(span.duration / 10) * 100}%`,
                          }}
                        >
                          <motion.div
                            {...growBar(0.08 + idx * 0.06)}
                            className={cn(
                              "h-full origin-left rounded-[4px]",
                              span.highlight
                                ? "bg-primary ring-4 ring-primary/15"
                                : "bg-foreground/20 dark:bg-foreground/25"
                            )}
                          />
                        </div>
                      </div>
                    </Fragment>
                  ))}
                </div>
              </div>
            </div>

            <div className="px-6 pb-6 pt-4">
              <h3 className="text-base font-semibold tracking-tight text-foreground">
                Trazabilidad de reparación paso a paso
              </h3>
              <p className="mt-1.5 text-sm leading-6 text-muted-foreground max-w-[54ch]">
                Visualiza en qué etapa exacta está cada equipo, qué técnico lo atiende y el tiempo invertido en diagnóstico, reparación y pruebas.
              </p>
            </div>
          </motion.article>

          {/* Card 2 (sm - 2 cols): Alert Stack */}
          <motion.article
            {...revealCard(0.06)}
            className="lg:col-span-2 flex flex-col justify-between rounded-2xl border border-border bg-card shadow-xs overflow-hidden hover:border-primary/40 transition-colors"
          >
            <div className="p-6 pb-2 flex flex-col justify-center gap-2.5 flex-1">
              {ALERTS.map((item, i) => (
                <div
                  key={item.title}
                  className={cn(
                    "rounded-xl border border-border bg-muted/50 px-3.5 py-2.5 transition-transform",
                    i === 0 && "border-primary/40 bg-primary/5"
                  )}
                >
                  <div className="flex items-center gap-2">
                    <span
                      className={cn(
                        "size-2 rounded-full shrink-0",
                        i === 0 ? "bg-primary" : i === 1 ? "bg-amber-500" : "bg-emerald-500"
                      )}
                    />
                    <p className="text-xs font-semibold text-foreground truncate">
                      {item.title}
                    </p>
                  </div>
                  <p className="mt-1 pl-4 font-mono text-[10px] text-muted-foreground">
                    {item.meta}
                  </p>
                </div>
              ))}
            </div>

            <div className="px-6 pb-6 pt-4">
              <h3 className="text-base font-semibold tracking-tight text-foreground">
                Notificaciones claras en tiempo real
              </h3>
              <p className="mt-1.5 text-sm leading-6 text-muted-foreground">
                Cada cambio de estado y autorización de cotización llega al instante al cliente y al taller.
              </p>
            </div>
          </motion.article>

          {/* Card 3 (sm - 2 cols): Cost Histogram */}
          <motion.article
            {...revealCard(0.1)}
            className="lg:col-span-2 flex flex-col justify-between rounded-2xl border border-border bg-card shadow-xs overflow-hidden hover:border-primary/40 transition-colors"
          >
            <div className="p-6 pb-2 flex flex-col justify-center flex-1">
              <div className="rounded-xl border border-border bg-muted/50 p-4">
                <div className="flex items-baseline justify-between mb-4">
                  <span className="text-2xl font-bold tracking-tight tabular-nums text-foreground">
                    $1,450
                  </span>
                  <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                    Ticket medio MXN
                  </span>
                </div>
                <div className="flex items-end gap-1.5 h-20">
                  {COST_BARS.map((bar, i) => (
                    <div
                      key={i}
                      className={cn(
                        "flex-1 rounded-t-[4px] transition-all",
                        i === 4
                          ? "bg-primary"
                          : "bg-foreground/15 dark:bg-foreground/20"
                      )}
                      style={{ height: `${(bar / 20) * 100}%` }}
                    />
                  ))}
                </div>
              </div>
            </div>

            <div className="px-6 pb-6 pt-4">
              <h3 className="text-base font-semibold tracking-tight text-foreground">
                Cotización aprobada antes de reparar
              </h3>
              <p className="mt-1.5 text-sm leading-6 text-muted-foreground">
                Desglose claro de diagnóstico, refacciones y mano de obra con aprobación digital en un clic.
              </p>
            </div>
          </motion.article>

          {/* Card 4 (sm - 2 cols): Ambient Live Telemetry / Privacy */}
          <motion.article
            {...revealCard(0.14)}
            className="lg:col-span-2 flex flex-col justify-between rounded-2xl border border-border bg-card shadow-xs overflow-hidden hover:border-primary/40 transition-colors"
          >
            <div className="p-6 pb-2 flex flex-col justify-center gap-3 flex-1">
              <div className="rounded-xl border border-border bg-muted/50 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 rounded-md bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 font-mono text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                    <ShieldCheck className="w-3 h-3" aria-hidden="true" />
                    3 campos protegidos
                  </span>
                  <FluidOrb size={28} color={orbColor} className="shrink-0" aria-hidden="true" />
                </div>
                <p className="text-xs leading-6 text-muted-foreground">
                  Equipo{" "}
                  <span className="inline-block rounded bg-foreground/15 px-1.5 py-0.5 font-mono text-[10px] text-foreground">
                    DL-5420-•••
                  </span>{" "}
                  recibido en{" "}
                  <span className="inline-block rounded bg-foreground/15 px-1.5 py-0.5 font-mono text-[10px] text-foreground">
                    Zona Centro
                  </span>{" "}
                  con ticket cifrado{" "}
                  <span className="inline-block rounded bg-foreground/15 px-1.5 py-0.5 font-mono text-[10px] text-foreground">
                    #LFX-101
                  </span>
                  .
                </p>
              </div>
            </div>

            <div className="px-6 pb-6 pt-4">
              <h3 className="text-base font-semibold tracking-tight text-foreground">
                Privacidad y cadena de custodia
              </h3>
              <p className="mt-1.5 text-sm leading-6 text-muted-foreground">
                Tus números de serie, chat privado y ubicación se gestionan bajo control de acceso por rol.
              </p>
            </div>
          </motion.article>

          {/* Card 5 (sm - 2 cols): Quick Role Shortcuts */}
          <motion.article
            {...revealCard(0.18)}
            className="lg:col-span-2 flex flex-col justify-between rounded-2xl border border-border bg-card shadow-xs overflow-hidden hover:border-primary/40 transition-colors"
          >
            <div className="p-6 pb-2 flex flex-col justify-center gap-2 flex-1">
              {PORTAL_SHORTCUTS.map((item) => (
                <Link
                  key={item.label}
                  href={item.href}
                  className="flex items-center justify-between gap-2 rounded-xl border border-border bg-muted/50 px-3 py-2.5 hover:border-primary/50 hover:bg-accent/50 transition-colors group"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <kbd className="rounded-md border border-border bg-card px-2 py-0.5 font-mono text-[10px] font-semibold text-primary shrink-0">
                      {item.keys[0]}
                    </kbd>
                    <span className="text-xs font-medium text-foreground truncate">
                      {item.label}
                    </span>
                  </div>
                  <ArrowRight
                    className="w-3.5 h-3.5 text-muted-foreground group-hover:text-primary group-hover:translate-x-0.5 transition-all shrink-0"
                    aria-hidden="true"
                  />
                </Link>
              ))}
            </div>

            <div className="px-6 pb-6 pt-4">
              <h3 className="text-base font-semibold tracking-tight text-foreground">
                Tres portales sincronizados
              </h3>
              <p className="mt-1.5 text-sm leading-6 text-muted-foreground">
                Entra en un clic como Administrador, Técnico o Cliente para probar cada flujo completo.
              </p>
            </div>
          </motion.article>
        </div>
      </div>
    </section>
  );
}
