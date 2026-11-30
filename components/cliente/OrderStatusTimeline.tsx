"use client";

import { useState } from "react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import {
  Ban,
  Car,
  Check,
  CheckCircle2,
  Clock,
  Inbox,
  MapPin,
  Receipt,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  UserCheck,
  Wrench,
} from "lucide-react";
import { cn } from "@/lib/utils";

export interface TimelineHistoryEntry {
  id_historial: number;
  estado: string;
  fechaIso: string;
  ubicacionGps?: string | null;
  detalle?: string | null;
}

const STEPS_META = [
  {
    key: "RECIBIDO",
    label: "Recibido",
    shortLabel: "Recibido",
    desc: "Solicitud registrada con folio de trazabilidad y código QR único del equipo.",
    icon: Inbox,
  },
  {
    key: "TÉCNICO ASIGNADO",
    label: "Técnico asignado",
    shortLabel: "Asignado",
    desc: "Especialista certificado asignado para acudir o recibir tu dispositivo.",
    icon: UserCheck,
  },
  {
    key: "ESPERANDO COTIZACIÓN",
    label: "Cotización",
    shortLabel: "Cotización",
    desc: "Diagnóstico técnico documentado y presupuesto transparente para tu revisión.",
    icon: Receipt,
  },
  {
    key: "REPARANDO",
    label: "Reparando",
    shortLabel: "Reparando",
    desc: "Intervención activa en laboratorio, instalación de refacciones y pruebas.",
    icon: Wrench,
  },
  {
    key: "FINALIZADO",
    label: "Finalizado",
    shortLabel: "Finalizado",
    desc: "Equipo reparado, validado y respaldado con 90 días de garantía digital.",
    icon: ShieldCheck,
  },
] as const;

export function resolveStepIndex(estado: string): number {
  const normalized = (estado || "").trim().toUpperCase();
  if (normalized === "CANCELADO") return -1;
  if (normalized === "FINALIZADO" || normalized === "COMPLETADO") return 4;
  if (normalized === "REPARANDO" || normalized === "COTIZACIÓN ACEPTADA") return 3;
  if (normalized === "ESPERANDO COTIZACIÓN" || normalized === "REALIZANDO COTIZACIÓN") return 2;
  if (
    normalized === "TÉCNICO ASIGNADO" ||
    normalized === "ASIGNADO" ||
    normalized === "EN CAMINO"
  ) {
    return 1;
  }
  return 0;
}

export function resolveProgressPercentage(estado: string): number {
  const normalized = (estado || "").trim().toUpperCase();
  switch (normalized) {
    case "RECIBIDO":
    case "PENDIENTE":
      return 20;
    case "TÉCNICO ASIGNADO":
    case "ASIGNADO":
      return 35;
    case "EN CAMINO":
      return 45;
    case "REALIZANDO COTIZACIÓN":
      return 52;
    case "ESPERANDO COTIZACIÓN":
      return 60;
    case "COTIZACIÓN ACEPTADA":
      return 72;
    case "REPARANDO":
      return 85;
    case "FINALIZADO":
    case "COMPLETADO":
      return 100;
    case "CANCELADO":
      return 0;
    default:
      return 20;
  }
}

function getDynamicCurrentStepMeta(estadoActual: string, stepIdx: number) {
  const normalized = (estadoActual || "").trim().toUpperCase();
  const base = STEPS_META[stepIdx] ?? STEPS_META[0];

  if (stepIdx === 1 && normalized === "EN CAMINO") {
    return {
      ...base,
      label: "En camino",
      shortLabel: "En ruta",
      desc: "Tu especialista va en ruta hacia el punto acordado para atender tu equipo.",
      icon: Car,
    };
  }
  if (stepIdx === 2 && normalized === "REALIZANDO COTIZACIÓN") {
    return {
      ...base,
      label: "Diagnosticando",
      shortLabel: "Diagnóstico",
      desc: "El técnico está inspeccionando el equipo y preparando tu cotización detallada.",
    };
  }
  if (stepIdx === 2 && normalized === "ESPERANDO COTIZACIÓN") {
    return {
      ...base,
      label: "Esperando cotización",
      shortLabel: "Por aprobar",
      desc: "Presupuesto listo para tu decisión. Autorízalo abajo para iniciar la reparación.",
    };
  }
  if (stepIdx === 3 && normalized === "COTIZACIÓN ACEPTADA") {
    return {
      ...base,
      label: "Cotización aceptada",
      shortLabel: "Autorizado",
      desc: "Presupuesto autorizado por ti. El técnico fue notificado para iniciar la reparación.",
    };
  }
  return base;
}

interface OrderProgressStepperProps {
  estadoActual: string;
  ultimaActualizacionIso?: string;
  entries?: TimelineHistoryEntry[];
  selectedStepIdx?: number;
  onSelectStepIdx?: (idx: number) => void;
}

export function OrderProgressStepper({
  estadoActual,
  ultimaActualizacionIso,
  entries = [],
  selectedStepIdx,
  onSelectStepIdx,
}: OrderProgressStepperProps) {
  const prefersReduced = useReducedMotion();
  const isCancelled = (estadoActual || "").trim().toUpperCase() === "CANCELADO";
  const activeStep = resolveStepIndex(estadoActual);
  const safeActiveStep = Math.max(0, activeStep);
  const isFinished = activeStep === 4;

  const [internalSelected, setInternalSelected] = useState<number>(safeActiveStep);
  const [syncedStepKey, setSyncedStepKey] = useState(`${estadoActual}:${activeStep}`);

  const currentStepKey = `${estadoActual}:${activeStep}`;
  if (currentStepKey !== syncedStepKey) {
    setSyncedStepKey(currentStepKey);
    if (activeStep >= 0) {
      setInternalSelected(activeStep);
    }
  }

  const currentSelected =
    typeof selectedStepIdx === "number" ? selectedStepIdx : internalSelected;

  const handleSelectStep = (idx: number) => {
    setInternalSelected(idx);
    onSelectStepIdx?.(idx);
  };

  if (isCancelled) {
    const cancelEntry = entries.find(
      (e) => e.estado.trim().toUpperCase() === "CANCELADO"
    );
    return (
      <motion.div
        initial={prefersReduced ? false : { opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        className="rounded-xl border border-destructive/30 bg-destructive/10 p-4 flex items-start gap-3 text-destructive"
      >
        <Ban className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
        <div className="space-y-1">
          <p className="text-xs font-bold uppercase tracking-wider">Orden cancelada</p>
          <p className="text-xs opacity-90">
            {cancelEntry?.detalle ||
              "Esta solicitud fue cerrada sin cargo de reparación. Puedes consultar la bitácora completa en el historial."}
          </p>
        </div>
      </motion.div>
    );
  }

  // Avance visual exacto en el riel (considerando sub-etapas intermedias)
  const subOffset =
    estadoActual === "EN CAMINO"
      ? 0.35
      : estadoActual === "REALIZANDO COTIZACIÓN"
        ? -0.25
        : estadoActual === "COTIZACIÓN ACEPTADA"
          ? -0.3
          : 0;
  const clampedRailStep = Math.max(0, Math.min(4, safeActiveStep + subOffset));
  const progressPct = (clampedRailStep / (STEPS_META.length - 1)) * 100;
  const displayPct = resolveProgressPercentage(estadoActual);

  const focusedMeta =
    currentSelected === safeActiveStep
      ? getDynamicCurrentStepMeta(estadoActual, currentSelected)
      : STEPS_META[currentSelected] ?? STEPS_META[safeActiveStep];

  // Buscar el último registro real en el historial para la etapa inspeccionada
  const matchingHistoryEntry = entries.find(
    (e) => resolveStepIndex(e.estado) === currentSelected
  );

  return (
    <div className="space-y-5" aria-label="Línea del tiempo del progreso de la orden">
      {/* Barra superior informativa */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-2">
          <span className="relative flex size-2.5">
            {!isFinished && !prefersReduced && (
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75" />
            )}
            <span
              className={cn(
                "relative inline-flex rounded-full size-2.5",
                isFinished ? "bg-emerald-500" : "bg-primary"
              )}
            />
          </span>
          <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Trazabilidad en vivo · Paso {safeActiveStep + 1} de {STEPS_META.length}
          </span>
        </div>

        <div className="flex items-center gap-2.5">
          {ultimaActualizacionIso && (
            <span
              suppressHydrationWarning
              className="hidden sm:inline-flex items-center gap-1 text-[11px] text-muted-foreground tabular-nums"
            >
              <Clock className="w-3 h-3 text-primary" aria-hidden="true" />
              Actualizado{" "}
              {new Date(ultimaActualizacionIso).toLocaleDateString("es-MX", {
                day: "2-digit",
                month: "short",
                hour: "2-digit",
                minute: "2-digit",
              })}
            </span>
          )}
          <span
            className={cn(
              "rounded-full px-2.5 py-0.5 font-mono text-[11px] font-bold tabular-nums border transition-colors",
              isFinished
                ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                : "border-primary/30 bg-primary/10 text-primary"
            )}
          >
            {displayPct}%
          </span>
        </div>
      </div>

      {/* Track horizontal con nodos e íconos animados */}
      <div className="relative pt-2 pb-1">
        <div
          aria-hidden="true"
          className="absolute left-[10%] right-[10%] top-[28px] sm:top-[30px] h-2 -translate-y-1/2 rounded-full bg-muted overflow-hidden"
        >
          <motion.div
            initial={prefersReduced ? { width: `${progressPct}%` } : { width: "0%" }}
            animate={{ width: `${progressPct}%` }}
            transition={
              prefersReduced
                ? { duration: 0 }
                : { type: "spring", stiffness: 85, damping: 18 }
            }
            className={cn(
              "relative h-full rounded-full overflow-hidden",
              isFinished
                ? "bg-gradient-to-r from-primary via-sky-500 to-emerald-500"
                : "bg-gradient-to-r from-primary via-blue-500 to-sky-400"
            )}
          >
            {!prefersReduced && !isFinished && progressPct > 0 && (
              <motion.span
                initial={{ x: "-100%" }}
                animate={{ x: "240%" }}
                transition={{
                  repeat: Infinity,
                  duration: 2.4,
                  ease: "easeInOut",
                }}
                className="absolute inset-y-0 w-1/2 bg-gradient-to-r from-transparent via-white/60 to-transparent"
              />
            )}
          </motion.div>
        </div>

        <ol className="relative z-10 grid grid-cols-5 gap-1 sm:gap-2">
          {STEPS_META.map((baseStep, idx) => {
            const step =
              idx === safeActiveStep
                ? getDynamicCurrentStepMeta(estadoActual, idx)
                : baseStep;
            const Icon = step.icon;
            const isCompleted = idx < safeActiveStep || (isFinished && idx === safeActiveStep);
            const isCurrent = idx === safeActiveStep && !isFinished;
            const isSelected = idx === currentSelected;

            return (
              <li
                key={baseStep.key}
                className="flex flex-col items-center text-center"
                aria-current={idx === safeActiveStep ? "step" : undefined}
              >
                <motion.button
                  type="button"
                  onClick={() => handleSelectStep(idx)}
                  initial={prefersReduced ? false : { opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    duration: 0.3,
                    delay: prefersReduced ? 0 : idx * 0.06,
                    ease: "easeOut",
                  }}
                  whileHover={prefersReduced ? undefined : { y: -2 }}
                  whileTap={prefersReduced ? undefined : { scale: 0.96 }}
                  className="group relative flex flex-col items-center rounded-2xl py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-card cursor-pointer w-full"
                >
                  <div className="relative flex items-center justify-center">
                    {isCurrent && !prefersReduced && (
                      <motion.span
                        aria-hidden="true"
                        animate={{
                          scale: [1, 1.38, 1],
                          opacity: [0.5, 0, 0.5],
                        }}
                        transition={{
                          repeat: Infinity,
                          duration: 2.2,
                          ease: "easeInOut",
                        }}
                        className="absolute size-11 rounded-2xl bg-primary/25 pointer-events-none"
                      />
                    )}

                    <div
                      className={cn(
                        "relative size-10 sm:size-11 rounded-2xl flex items-center justify-center border-2 transition-all duration-200",
                        isCompleted
                          ? isFinished && idx === 4
                            ? "bg-emerald-500 border-emerald-500 text-white shadow-sm shadow-emerald-500/25"
                            : "bg-primary border-primary text-primary-foreground shadow-sm shadow-primary/20"
                          : isCurrent
                            ? "bg-card border-primary text-primary shadow-md ring-4 ring-primary/15"
                            : "bg-card border-border text-muted-foreground group-hover:border-primary/40 group-hover:text-foreground",
                        isSelected && idx !== safeActiveStep && "ring-2 ring-primary/35"
                      )}
                    >
                      {isCompleted ? (
                        <motion.span
                          key={`check-${idx}`}
                          initial={prefersReduced ? false : { scale: 0.4, rotate: -20 }}
                          animate={{ scale: 1, rotate: 0 }}
                          transition={{ type: "spring", stiffness: 260, damping: 18 }}
                        >
                          <Check className="w-4 h-4 sm:w-5 sm:h-5 stroke-[2.5]" aria-hidden="true" />
                        </motion.span>
                      ) : (
                        <Icon className="w-4 h-4 sm:w-5 sm:h-5" aria-hidden="true" />
                      )}
                    </div>
                  </div>

                  <span
                    className={cn(
                      "mt-2 font-mono text-[10px] sm:text-[11px] uppercase tracking-normal sm:tracking-wider leading-tight px-0.5 max-w-full truncate transition-colors",
                      isCurrent
                        ? "font-bold text-primary"
                        : isCompleted
                          ? "font-semibold text-foreground"
                          : "font-medium text-muted-foreground group-hover:text-foreground"
                    )}
                  >
                    <span className="hidden md:inline">{step.label}</span>
                    <span className="md:hidden">{step.shortLabel}</span>
                  </span>

                  {isSelected && (
                    <motion.span
                      layoutId="active-timeline-dot"
                      className="mt-1 h-1 w-5 rounded-full bg-primary"
                      transition={{ type: "spring", stiffness: 320, damping: 26 }}
                    />
                  )}
                </motion.button>
              </li>
            );
          })}
        </ol>
      </div>

      {/* Tarjeta contextual sincronizada con el historial real */}
      <AnimatePresence mode="wait">
        <motion.div
          key={`${focusedMeta.label}-${estadoActual}-${currentSelected}`}
          initial={prefersReduced ? { opacity: 1 } : { opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -4 }}
          transition={{ duration: 0.18, ease: "easeOut" }}
          className={cn(
            "rounded-xl border px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs",
            currentSelected === safeActiveStep
              ? isFinished
                ? "border-emerald-500/30 bg-emerald-500/8"
                : "border-primary/25 bg-primary/6"
              : "border-border bg-muted/40"
          )}
        >
          <div className="flex items-start sm:items-center gap-2.5 min-w-0">
            <Sparkles
              className={cn(
                "w-4 h-4 shrink-0 mt-0.5 sm:mt-0",
                isFinished && currentSelected === 4 ? "text-emerald-500" : "text-primary"
              )}
              aria-hidden="true"
            />
            <div className="min-w-0">
              <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-foreground mr-2">
                {matchingHistoryEntry && currentSelected === safeActiveStep
                  ? matchingHistoryEntry.estado
                  : focusedMeta.label}
                :
              </span>
              <span className="text-muted-foreground">
                {matchingHistoryEntry?.detalle || focusedMeta.desc}
              </span>
              {matchingHistoryEntry && (
                <span
                  suppressHydrationWarning
                  className="inline-block font-mono text-[10px] text-primary/80 ml-2 tabular-nums"
                >
                  (
                  {new Date(matchingHistoryEntry.fechaIso).toLocaleString("es-MX", {
                    day: "2-digit",
                    month: "short",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                  )
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {currentSelected !== safeActiveStep && (
              <button
                type="button"
                onClick={() => handleSelectStep(safeActiveStep)}
                className="inline-flex items-center gap-1 rounded-lg border border-primary/25 bg-card px-2 py-1 font-mono text-[10px] font-semibold text-primary hover:bg-primary/10 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" aria-hidden="true" />
                Ir a actual
              </button>
            )}
            <span
              className={cn(
                "font-mono text-[10px] font-semibold uppercase tracking-wider",
                currentSelected < safeActiveStep || (isFinished && currentSelected === 4)
                  ? "text-emerald-600 dark:text-emerald-400"
                  : currentSelected === safeActiveStep
                    ? "text-primary"
                    : "text-muted-foreground"
              )}
            >
              {currentSelected < safeActiveStep || (isFinished && currentSelected === 4)
                ? "Completado"
                : currentSelected === safeActiveStep
                  ? "Etapa actual"
                  : "Próxima etapa"}
            </span>
          </div>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

export function OrderHistoryTimeline({
  entries,
  selectedStepIdx,
  onSelectStepIdx,
}: {
  entries: TimelineHistoryEntry[];
  selectedStepIdx?: number;
  onSelectStepIdx?: (idx: number) => void;
}) {
  const prefersReduced = useReducedMotion();

  if (entries.length === 0) {
    return (
      <p className="text-xs text-muted-foreground py-4">
        Aún no hay movimientos registrados en esta orden.
      </p>
    );
  }

  return (
    <div className="relative pl-1">
      {entries.length > 1 && (
        <motion.div
          aria-hidden="true"
          initial={prefersReduced ? { scaleY: 1 } : { scaleY: 0 }}
          animate={{ scaleY: 1 }}
          transition={{ duration: 0.55, ease: "easeOut" }}
          style={{ originY: 0 }}
          className="absolute left-[15px] top-3 bottom-5 w-[2px] rounded-full bg-gradient-to-b from-primary via-primary/35 to-border"
        />
      )}

      <ol className="space-y-3 relative z-10">
        <AnimatePresence initial={false}>
          {entries.map((item, index) => {
            const isLatest = index === 0;
            const isCancelled = item.estado.trim().toUpperCase() === "CANCELADO";
            const isFinished =
              item.estado.trim().toUpperCase() === "FINALIZADO" ||
              item.estado.trim().toUpperCase() === "COMPLETADO";
            const entryStep = resolveStepIndex(item.estado);
            const isHighlighted =
              typeof selectedStepIdx === "number" &&
              entryStep >= 0 &&
              entryStep === selectedStepIdx;

            return (
              <motion.li
                key={item.id_historial}
                layout={!prefersReduced}
                initial={prefersReduced ? false : { opacity: 0, x: -12, scale: 0.98 }}
                animate={{ opacity: 1, x: 0, scale: 1 }}
                exit={prefersReduced ? { opacity: 0 } : { opacity: 0, x: 10 }}
                transition={{
                  duration: 0.26,
                  delay: prefersReduced ? 0 : Math.min(index * 0.06, 0.3),
                  ease: "easeOut",
                }}
                className="flex items-start gap-3.5"
              >
                <div className="relative mt-1 flex items-center justify-center shrink-0">
                  {isLatest && !prefersReduced && (
                    <motion.span
                      aria-hidden="true"
                      animate={{ scale: [1, 1.5, 1], opacity: [0.45, 0, 0.45] }}
                      transition={{ repeat: Infinity, duration: 2, ease: "easeInOut" }}
                      className={cn(
                        "absolute size-7 rounded-full",
                        isCancelled
                          ? "bg-destructive/25"
                          : isFinished
                            ? "bg-emerald-500/25"
                            : "bg-primary/25"
                      )}
                    />
                  )}
                  <div
                    className={cn(
                      "relative size-7 rounded-full flex items-center justify-center border-2 transition-colors",
                      isLatest
                        ? isCancelled
                          ? "bg-destructive border-destructive text-white shadow-xs"
                          : isFinished
                            ? "bg-emerald-500 border-emerald-500 text-white shadow-xs"
                            : "bg-primary border-primary text-primary-foreground shadow-xs"
                        : isHighlighted
                          ? "bg-primary/15 border-primary text-primary"
                          : "bg-card border-border text-muted-foreground"
                    )}
                  >
                    {isCancelled ? (
                      <Ban className="w-3.5 h-3.5" aria-hidden="true" />
                    ) : isLatest ? (
                      <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                    ) : (
                      <Check className="w-3 h-3 text-primary" aria-hidden="true" />
                    )}
                  </div>
                </div>

                <div
                  onClick={() => {
                    if (onSelectStepIdx && entryStep >= 0) {
                      onSelectStepIdx(entryStep);
                    }
                  }}
                  role={onSelectStepIdx && entryStep >= 0 ? "button" : undefined}
                  tabIndex={onSelectStepIdx && entryStep >= 0 ? 0 : undefined}
                  onKeyDown={(e) => {
                    if (
                      (e.key === "Enter" || e.key === " ") &&
                      onSelectStepIdx &&
                      entryStep >= 0
                    ) {
                      e.preventDefault();
                      onSelectStepIdx(entryStep);
                    }
                  }}
                  className={cn(
                    "flex-1 rounded-xl border p-3.5 transition-all",
                    onSelectStepIdx && entryStep >= 0 && "cursor-pointer",
                    isLatest
                      ? isCancelled
                        ? "border-destructive/35 bg-destructive/8 shadow-2xs"
                        : isFinished
                          ? "border-emerald-500/35 bg-emerald-500/8 shadow-2xs"
                          : "border-primary/35 bg-primary/6 shadow-2xs"
                      : isHighlighted
                        ? "border-primary/45 bg-primary/8 ring-2 ring-primary/15"
                        : "border-border/80 bg-muted/25 hover:bg-muted/45"
                  )}
                >
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <p
                      className={cn(
                        "text-xs font-bold uppercase tracking-wide",
                        isLatest || isHighlighted ? "text-foreground" : "text-muted-foreground"
                      )}
                    >
                      {item.estado}
                    </p>
                    <div className="flex items-center gap-1.5">
                      {isHighlighted && !isLatest && (
                        <span className="rounded-md bg-primary/15 px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-wider text-primary">
                          Seleccionado
                        </span>
                      )}
                      {isLatest && (
                        <span
                          className={cn(
                            "rounded-md px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-wider",
                            isCancelled
                              ? "bg-destructive/15 text-destructive"
                              : isFinished
                                ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                                : "bg-primary/15 text-primary"
                          )}
                        >
                          Actual
                        </span>
                      )}
                    </div>
                  </div>

                  {item.detalle && (
                    <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                      {item.detalle}
                    </p>
                  )}

                  <p
                    suppressHydrationWarning
                    className="text-[11px] text-muted-foreground/90 mt-1.5 tabular-nums flex items-center gap-1.5"
                  >
                    <Clock className="w-3 h-3 shrink-0 text-primary/70" aria-hidden="true" />
                    {new Date(item.fechaIso).toLocaleString("es-MX", {
                      dateStyle: "medium",
                      timeStyle: "short",
                    })}
                  </p>

                  {item.ubicacionGps && (
                    <p className="text-[10px] font-mono text-muted-foreground mt-1 flex items-center gap-1">
                      <MapPin className="w-3 h-3 text-primary" aria-hidden="true" />
                      GPS Técnico: {item.ubicacionGps}
                    </p>
                  )}
                </div>
              </motion.li>
            );
          })}
        </AnimatePresence>
      </ol>
    </div>
  );
}
