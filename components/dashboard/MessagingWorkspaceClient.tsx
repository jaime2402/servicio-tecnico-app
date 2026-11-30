"use client";

import { useState, useEffect, useMemo, useCallback } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { motion, useReducedMotion } from "framer-motion";
import { Dialog as DialogPrimitive } from "radix-ui";
import {
  ArrowLeft,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  Cpu,
  Gamepad2,
  Inbox,
  Laptop,
  MessageSquare,
  PanelRightClose,
  PanelRightOpen,
  QrCode,
  Search,
  Smartphone,
  Sparkles,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import ChatServicio from "@/components/ChatServicio";
import { buildVerificationPath } from "@/lib/qr-links";
import { cn } from "@/lib/utils";

export interface ThreadSummaryItem {
  id_service: number;
  marca: string;
  modelo: string;
  tipoEquipo: string;
  numeroSerie: string | null;
  codigoQrEquipo: string;
  problemaReportado: string;
  diagnosticoTecnico: string | null;
  costoTotal: number;
  pagado: boolean;
  estadoActual: string;
  stepIndex: number;
  progresoPct: number;
  tallerNombre: string;
  clienteNombre: string;
  tecnicoNombre: string | null;
  tieneTecnico: boolean;
  mensajesCount: number;
  unreadCount?: number;
  ultimaActividadMs: number;
  ultimoMensaje: {
    id_mensaje: number;
    remitente_tipo: string;
    mensaje: string;
    fechaIso: string;
  } | null;
  historialReciente: {
    id_historial: number;
    estado: string;
    fechaIso: string;
    detalle: string | null;
  }[];
}

function getStatusPillClasses(estado: string): string {
  const st = (estado || "").trim().toUpperCase();
  if (st === "FINALIZADO" || st === "COMPLETADO") {
    return "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400";
  }
  if (st === "ESPERANDO COTIZACIÓN") {
    return "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400";
  }
  if (st === "CANCELADO") {
    return "border-destructive/30 bg-destructive/10 text-destructive";
  }
  return "border-primary/25 bg-primary/10 text-primary";
}

function getDeviceIcon(tipo: string) {
  const t = (tipo || "").toLowerCase();
  if (t.includes("smart") || t.includes("cel")) return Smartphone;
  if (t.includes("consola")) return Gamepad2;
  if (t.includes("desk") || t.includes("pc")) return Cpu;
  return Laptop;
}

function getInitials(name: string): string {
  const cleaned = name.replace(/\(.*?\)/g, "").split("↔")[0].trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "LF";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

function cleanSnippet(raw: string): string {
  return raw.replace(/^\[[^\]]+\]\s*/, "").trim();
}

function formatShortTime(ms: number): string {
  const d = new Date(ms);
  const now = new Date();
  if (d.toDateString() === now.toDateString()) {
    return d.toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit" });
  }
  return d.toLocaleDateString("es-MX", { day: "2-digit", month: "short" });
}

export default function MessagingWorkspaceClient({
  userRole,
  initialThreads,
}: {
  userRole: "CLIENTE" | "TECNICO" | "ADMIN";
  initialThreads: ThreadSummaryItem[];
}) {
  const searchParams = useSearchParams();
  const prefersReduced = useReducedMotion();
  const [threads, setThreads] = useState<ThreadSummaryItem[]>(initialThreads);
  const [query, setQuery] = useState("");
  const [tabFilter, setTabFilter] = useState<"ALL" | "ACTIVE" | "QUOTE">("ALL");

  const ordenParam = searchParams.get("orden");
  const [prevOrdenParam, setPrevOrdenParam] = useState<string | null>(ordenParam);

  const initialSelectedId = useMemo(() => {
    if (ordenParam) {
      const parsed = parseInt(ordenParam, 10);
      if (initialThreads.some((t) => t.id_service === parsed)) return parsed;
    }
    return initialThreads[0]?.id_service ?? null;
  }, [ordenParam, initialThreads]);

  const [selectedId, setSelectedId] = useState<number | null>(initialSelectedId);
  const [mobileView, setMobileView] = useState<"list" | "chat">(
    ordenParam ? "chat" : "list"
  );
  const [showContextPane, setShowContextPane] = useState(true);
  const [mobileContextDrawer, setMobileContextDrawer] = useState(false);

  if (ordenParam !== prevOrdenParam) {
    setPrevOrdenParam(ordenParam);
    if (ordenParam) {
      const parsed = parseInt(ordenParam, 10);
      if (!isNaN(parsed)) {
        setTabFilter("ALL");
        setSelectedId(parsed);
        setMobileView("chat");
      }
    }
  }

  useEffect(() => {
    if (!ordenParam) return;
    const parsed = parseInt(ordenParam, 10);
    if (isNaN(parsed)) return;
    const raf = requestAnimationFrame(() => {
      const el = document.getElementById(`thread-item-${parsed}`);
      el?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    });
    return () => cancelAnimationFrame(raf);
  }, [ordenParam]);

  const refreshThreads = useCallback(async () => {
    try {
      const res = await fetch("/api/chat/hilos", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      if (data.success && Array.isArray(data.threads)) {
        setThreads(data.threads);
      }
    } catch {
      // silencioso
    }
  }, []);

  useEffect(() => {
    const interval = setInterval(() => {
      if (document.visibilityState === "visible") {
        refreshThreads();
      }
    }, 3500);
    return () => clearInterval(interval);
  }, [refreshThreads]);

  const counts = useMemo(() => {
    const active = threads.filter(
      (t) =>
        t.estadoActual !== "FINALIZADO" &&
        t.estadoActual !== "COMPLETADO" &&
        t.estadoActual !== "CANCELADO"
    ).length;
    const quote = threads.filter(
      (t) => t.estadoActual === "ESPERANDO COTIZACIÓN"
    ).length;
    return { all: threads.length, active, quote };
  }, [threads]);

  const filteredThreads = useMemo(() => {
    const q = query.trim().toLowerCase();
    return threads.filter((t) => {
      const isClosed =
        t.estadoActual === "FINALIZADO" ||
        t.estadoActual === "COMPLETADO" ||
        t.estadoActual === "CANCELADO";
      if (tabFilter === "ACTIVE" && isClosed) return false;
      if (tabFilter === "QUOTE" && t.estadoActual !== "ESPERANDO COTIZACIÓN") {
        return false;
      }
      if (!q) return true;
      return (
        String(t.id_service).includes(q) ||
        t.marca.toLowerCase().includes(q) ||
        t.modelo.toLowerCase().includes(q) ||
        t.clienteNombre.toLowerCase().includes(q) ||
        (t.tecnicoNombre || "").toLowerCase().includes(q) ||
        t.problemaReportado.toLowerCase().includes(q)
      );
    });
  }, [threads, query, tabFilter]);

  const activeThread =
    threads.find((t) => t.id_service === selectedId) ??
    filteredThreads[0] ??
    null;

  const counterpartyLabel = (thread: ThreadSummaryItem) => {
    if (userRole === "CLIENTE") {
      return thread.tecnicoNombre || `${thread.tallerNombre}`;
    }
    if (userRole === "TECNICO") {
      return thread.clienteNombre;
    }
    return `${thread.clienteNombre} ↔ ${thread.tecnicoNombre || "Por asignar"}`;
  };

  const orderDetailHref = activeThread
    ? userRole === "CLIENTE"
      ? `/cliente/servicio/${activeThread.id_service}`
      : userRole === "TECNICO"
        ? `/tecnico/servicio/${activeThread.id_service}`
        : "/admin"
    : "#";

  const renderContextDetails = (thread: ThreadSummaryItem) => {
    const DeviceIcon = getDeviceIcon(thread.tipoEquipo);
    const activeStageCount =
      thread.stepIndex < 0 ? 0 : Math.min(5, thread.stepIndex + 1);

    return (
      <div className="space-y-5">
        {/* Tarjeta principal del dispositivo + barra segmentada */}
        <div className="rounded-2xl border border-border bg-card p-4 space-y-3.5 shadow-2xs">
          <div className="flex items-start justify-between gap-2.5">
            <div className="flex items-center gap-3 min-w-0">
              <div className="size-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0 border border-primary/15">
                <DeviceIcon className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-bold text-foreground truncate">
                  {thread.marca} {thread.modelo}
                </p>
                <p className="font-mono text-[10px] text-muted-foreground mt-0.5">
                  ORDEN #{thread.id_service} · {thread.tipoEquipo.toUpperCase()}
                </p>
              </div>
            </div>
          </div>

          {/* 5 segmentos de avance */}
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-1.5 text-[11px]">
              <Badge
                variant="outline"
                className={cn(
                  "font-mono text-[11px] font-semibold uppercase px-2 py-0.5 max-w-[calc(100%-3rem)] truncate",
                  getStatusPillClasses(thread.estadoActual)
                )}
              >
                {thread.estadoActual}
              </Badge>
              <span className="font-mono text-[11px] font-bold text-foreground tabular-nums shrink-0">
                {thread.progresoPct}%
              </span>
            </div>

            <div className="grid grid-cols-5 gap-1 pt-0.5">
              {Array.from({ length: 5 }).map((_, i) => {
                const filled = i < activeStageCount;
                return (
                  <span
                    key={i}
                    className={cn(
                      "h-1.5 rounded-full transition-colors",
                      filled
                        ? thread.progresoPct === 100
                          ? "bg-emerald-500"
                          : "bg-primary"
                        : "bg-muted"
                    )}
                  />
                );
              })}
            </div>
          </div>
        </div>

        {/* Lista de propiedades estilo Linear Inspector */}
        <div className="space-y-2">
          <span className="font-mono text-[10px] font-semibold uppercase tracking-widest text-muted-foreground px-0.5">
            Ficha Operativa
          </span>
          <div className="rounded-2xl border border-border bg-card divide-y divide-border/70 text-xs shadow-2xs overflow-hidden">
            <div className="px-3.5 py-2.5 flex items-center justify-between gap-3">
              <span className="text-muted-foreground shrink-0">Serie</span>
              <span className="font-mono text-[11px] font-semibold text-foreground truncate min-w-0 text-right">
                {thread.numeroSerie || "S/N"}
              </span>
            </div>
            <div className="px-3.5 py-2.5 flex items-center justify-between gap-3">
              <span className="text-muted-foreground shrink-0">Sucursal</span>
              <span className="font-medium text-foreground truncate min-w-0 text-right">
                {thread.tallerNombre}
              </span>
            </div>
            <div className="px-3.5 py-2.5 flex items-center justify-between gap-3">
              <span className="text-muted-foreground shrink-0">Titular</span>
              <span className="font-medium text-foreground truncate min-w-0 text-right">
                {thread.clienteNombre}
              </span>
            </div>
            {thread.costoTotal > 0 && (
              <div className="px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
                <span className="text-muted-foreground shrink-0">Importe</span>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="font-mono font-bold text-foreground tabular-nums">
                    ${thread.costoTotal.toLocaleString("es-MX")}
                  </span>
                  <span
                    className={cn(
                      "rounded px-1.5 py-0.5 font-mono text-[11px] font-bold uppercase whitespace-nowrap",
                      thread.pagado
                        ? "bg-emerald-500/12 text-emerald-600 dark:text-emerald-400"
                        : "bg-amber-500/12 text-amber-700 dark:text-amber-400"
                    )}
                  >
                    {thread.pagado ? "Pagado" : "Por pagar"}
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Sello interactivo QR Único */}
        <Link
          href={buildVerificationPath(thread.codigoQrEquipo)}
          className="group flex items-center justify-between gap-2 rounded-2xl border border-primary/25 bg-primary/[0.05] hover:bg-primary/10 px-3.5 py-2.5 transition-colors"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="size-8 rounded-lg bg-primary/12 text-primary flex items-center justify-center shrink-0">
              <QrCode className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <span className="block font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                QR Único del Activo
              </span>
              <span className="block font-mono text-[11px] font-bold text-primary truncate">
                {thread.codigoQrEquipo}
              </span>
            </div>
          </div>
          <ArrowUpRight className="w-4 h-4 text-primary shrink-0 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
        </Link>

        {/* Reporte y Diagnóstico */}
        <div className="space-y-2.5">
          <div className="rounded-2xl border border-border bg-card p-3.5 space-y-1 text-xs shadow-2xs">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              Síntoma reportado
            </span>
            <p className="text-foreground/90 leading-relaxed">
              &ldquo;{thread.problemaReportado}&rdquo;
            </p>
          </div>

          {thread.diagnosticoTecnico && (
            <div className="rounded-2xl border border-primary/25 bg-primary/[0.05] p-3.5 space-y-1 text-xs">
              <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-primary">
                Dictamen de laboratorio
              </span>
              <p className="text-foreground leading-relaxed">
                {thread.diagnosticoTecnico}
              </p>
            </div>
          )}
        </div>

        {/* Mini-Timeline vertical conectada */}
        <div className="space-y-2.5">
          <span className="font-mono text-[10px] font-semibold uppercase tracking-widest text-muted-foreground px-0.5 flex items-center gap-1.5">
            <Clock className="w-3 h-3 text-primary" />
            Actividad Reciente
          </span>
          <div className="relative pl-2 space-y-3">
            {thread.historialReciente.length > 1 && (
              <div className="absolute left-[13px] top-2 bottom-2 w-px bg-border" />
            )}
            {thread.historialReciente.slice(0, 4).map((h, i) => (
              <div key={h.id_historial} className="relative flex items-start gap-3">
                <span
                  className={cn(
                    "mt-1 size-3 rounded-full shrink-0 z-10 ring-4 ring-card",
                    i === 0 ? "bg-primary" : "bg-muted-foreground/35"
                  )}
                />
                <div className="min-w-0 flex-1">
                  <p
                    className={cn(
                      "text-[11px] font-bold uppercase tracking-wide",
                      i === 0 ? "text-foreground" : "text-muted-foreground"
                    )}
                  >
                    {h.estado}
                  </p>
                  {h.detalle && (
                    <p className="text-[11px] text-muted-foreground line-clamp-2 leading-snug mt-0.5">
                      {h.detalle}
                    </p>
                  )}
                  <p
                    suppressHydrationWarning
                    className="font-mono text-[10px] text-muted-foreground/75 tabular-nums mt-0.5"
                  >
                    {new Date(h.fechaIso).toLocaleString("es-MX", {
                      day: "2-digit",
                      month: "short",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="pt-1">
          <Button
            asChild
            variant="outline"
            size="sm"
            className="w-full h-11 sm:h-9 rounded-xl text-xs font-semibold bg-card"
          >
            <Link href={orderDetailHref}>
              Abrir vista completa de la orden
              <ArrowUpRight className="w-3.5 h-3.5 ml-1 text-primary" aria-hidden="true" />
            </Link>
          </Button>
        </div>
      </div>
    );
  };

  return (
    <div className="flex flex-col h-[calc(100dvh-6.5rem)] min-h-[520px] gap-3.5">
      {/* Encabezado limpio y equilibrado */}
      <div className="flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <div className="hidden sm:flex size-10 rounded-2xl bg-primary/10 border border-primary/20 text-primary items-center justify-center shrink-0">
            <MessageSquare className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h1 className="text-lg sm:text-xl font-bold tracking-tight text-foreground leading-tight truncate">
              Mensajería Técnica Directa
            </h1>
            <p className="text-xs text-muted-foreground hidden sm:block">
              Conversaciones vinculadas en tiempo real a cada orden, diagnóstico y garantía.
            </p>
          </div>
        </div>

        <div className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1 text-xs font-medium text-muted-foreground shrink-0 shadow-2xs">
          <span className="size-2 rounded-full bg-emerald-500" aria-hidden="true" />
          <span className="font-mono text-[11px] font-semibold text-foreground tabular-nums">
            {counts.active}
          </span>
          <span className="text-[11px]">en curso</span>
        </div>
      </div>

      {/* Marco maestro de 3 columnas con bordes limpios */}
      <div className="flex-1 min-h-0 rounded-2xl border border-border bg-card shadow-sm overflow-hidden flex relative">
        {/* COLUMNA 1: Bandeja de hilos con tarjetas flotantes */}
        <aside
          aria-label="Lista de conversaciones por orden"
          className={cn(
            "w-full md:w-[310px] lg:w-[340px] shrink-0 border-r border-border flex flex-col bg-muted/15 dark:bg-card",
            mobileView === "chat" ? "hidden md:flex" : "flex"
          )}
        >
          <div className="p-3 border-b border-border/80 space-y-2.5 bg-card shrink-0">
            <label className="relative flex items-center">
              <span className="sr-only">Buscar conversación</span>
              <Search
                className="w-4 h-4 text-muted-foreground absolute left-3 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={
                  userRole === "TECNICO"
                    ? "Buscar #orden, equipo o cliente..."
                    : userRole === "ADMIN"
                      ? "Buscar #orden, equipo, cliente o técnico..."
                      : "Buscar #orden, equipo o especialista..."
                }
                className="w-full h-11 sm:h-9 rounded-xl border border-input bg-muted/35 focus:bg-background pl-9 pr-3 text-xs text-foreground placeholder:text-muted-foreground outline-none transition-colors focus:border-primary focus:ring-3 focus:ring-primary/12"
              />
            </label>

            {/* Selector segmentado con indicador animado */}
            <div
              role="tablist"
              aria-label="Filtrar conversaciones"
              className="grid grid-cols-3 gap-1 rounded-xl bg-muted/65 p-1"
            >
              {(
                [
                  { id: "ALL", label: "Todas", count: counts.all },
                  { id: "ACTIVE", label: "Activas", count: counts.active },
                  {
                    id: "QUOTE",
                    label: userRole === "TECNICO" ? "Cotizadas" : "Por aprobar",
                    count: counts.quote,
                  },
                ] as const
              ).map((t) => {
                const active = tabFilter === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setTabFilter(t.id)}
                    className={cn(
                      "relative h-11 sm:h-8 rounded-lg text-xs sm:text-[11px] font-semibold transition-colors cursor-pointer flex items-center justify-center gap-1 z-0",
                      active
                        ? "text-foreground"
                        : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {active && (
                      <motion.span
                        layoutId="inbox-tab-pill"
                        transition={
                          prefersReduced
                            ? { duration: 0 }
                            : { type: "spring", stiffness: 380, damping: 30 }
                        }
                        className="absolute inset-0 rounded-lg bg-card border border-border/80 shadow-2xs -z-10"
                      />
                    )}
                    <span className="truncate">{t.label}</span>
                    {t.count > 0 && (
                      <span
                        className={cn(
                          "font-mono text-[11px] tabular-nums",
                          active ? "text-primary font-bold" : "opacity-65"
                        )}
                      >
                        {t.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Tarjetas flotantes espaciadas (estilo Linear / Apple Mail) */}
          <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-2 space-y-1">
            {filteredThreads.length === 0 ? (
              <div className="py-16 px-5 text-center space-y-2">
                <div className="size-10 rounded-xl bg-muted flex items-center justify-center mx-auto text-muted-foreground">
                  <Inbox className="w-5 h-5" />
                </div>
                <p className="text-xs font-semibold text-foreground">
                  No hay conversaciones aquí
                </p>
                <p className="text-[11px] text-muted-foreground">
                  Prueba cambiando el filtro o el término de búsqueda.
                </p>
              </div>
            ) : (
              filteredThreads.map((thread) => {
                const isSelected = activeThread?.id_service === thread.id_service;
                const isSystemLast =
                  thread.ultimoMensaje?.remitente_tipo === "SISTEMA";
                const DeviceIcon = getDeviceIcon(thread.tipoEquipo);
                const label = counterpartyLabel(thread);
                const initials = getInitials(label);
                const isDone =
                  thread.estadoActual === "FINALIZADO" ||
                  thread.estadoActual === "COMPLETADO";

                return (
                  <button
                    key={thread.id_service}
                    id={`thread-item-${thread.id_service}`}
                    type="button"
                    onClick={() => {
                      setSelectedId(thread.id_service);
                      setMobileView("chat");
                    }}
                    className={cn(
                      "w-full text-left rounded-xl p-3 transition-all cursor-pointer flex items-start gap-3 border",
                      isSelected
                        ? "bg-primary/[0.07] dark:bg-primary/[0.13] border-primary/30 shadow-2xs"
                        : "bg-transparent border-transparent hover:bg-card hover:border-border/70"
                    )}
                  >
                    {/* Monograma con punto de estado en vivo */}
                    <div className="relative shrink-0 mt-0.5">
                      <div
                        className={cn(
                          "size-10 rounded-xl flex items-center justify-center text-xs font-bold border transition-colors",
                          isSelected
                            ? "bg-primary text-primary-foreground border-primary shadow-xs"
                            : "bg-card text-foreground border-border"
                        )}
                      >
                        {initials}
                      </div>
                      <span
                        className={cn(
                          "absolute -bottom-0.5 -right-0.5 size-2.5 rounded-full ring-2 ring-card",
                          isDone
                            ? "bg-emerald-500"
                            : thread.tieneTecnico
                              ? "bg-emerald-500"
                              : "bg-amber-400"
                        )}
                      />
                    </div>

                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-bold text-foreground truncate">
                          {label}
                        </p>
                        <span
                          suppressHydrationWarning
                          className="font-mono text-[10px] text-muted-foreground tabular-nums shrink-0"
                        >
                          {formatShortTime(thread.ultimaActividadMs)}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5 text-[11px] font-medium text-foreground/85">
                        <DeviceIcon className="w-3 h-3 text-primary shrink-0" />
                        <span className="truncate">
                          {thread.marca} {thread.modelo}
                        </span>
                        <span className="font-mono text-[10px] text-muted-foreground shrink-0">
                          #{thread.id_service}
                        </span>
                      </div>

                      <p className="text-[11px] text-muted-foreground line-clamp-1 flex items-center gap-1">
                        {isSystemLast && (
                          <Sparkles className="w-3 h-3 text-primary shrink-0" />
                        )}
                        <span className="truncate">
                          {thread.ultimoMensaje
                            ? cleanSnippet(thread.ultimoMensaje.mensaje)
                            : thread.problemaReportado}
                        </span>
                      </p>

                      <div className="flex items-center justify-between gap-2 pt-1">
                        <span
                          className={cn(
                            "inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 font-mono text-[11px] font-semibold uppercase truncate max-w-[175px]",
                            getStatusPillClasses(thread.estadoActual)
                          )}
                        >
                          {isDone && <CheckCircle2 className="w-3 h-3 shrink-0" aria-hidden="true" />}
                          <span className="truncate">{thread.estadoActual}</span>
                        </span>
                        {(thread.unreadCount ?? 0) > 0 ? (
                          <span
                            title={`${thread.unreadCount} por responder`}
                            aria-label={`${thread.unreadCount} mensajes pendientes de respuesta`}
                            className="rounded-full bg-primary text-primary-foreground px-2 py-0.5 font-mono text-[11px] font-bold tabular-nums shrink-0"
                          >
                            {thread.unreadCount}
                          </span>
                        ) : thread.mensajesCount > 0 ? (
                          <span
                            title={`${thread.mensajesCount} mensajes en el historial`}
                            className="rounded-full bg-muted text-muted-foreground px-2 py-0.5 font-mono text-[11px] font-medium tabular-nums shrink-0"
                          >
                            {thread.mensajesCount}
                          </span>
                        ) : null}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        {/* COLUMNA 2: Lienzo central de conversación */}
        {activeThread ? (
          <section
            aria-label="Conversación activa"
            className={cn(
              "flex-1 min-w-0 min-h-0 flex flex-col bg-card",
              mobileView === "list" ? "hidden md:flex" : "flex"
            )}
          >
            {/* Cabecera refinada con monograma, subtítulo de sucursal y estado */}
            <div className="h-16 px-3.5 sm:px-5 border-b border-border/80 flex items-center justify-between gap-3 shrink-0 bg-card/95 backdrop-blur-xs">
              <div className="flex items-center gap-2.5 min-w-0">
                <button
                  type="button"
                  onClick={() => setMobileView("list")}
                  className="md:hidden inline-flex items-center justify-center size-11 -ml-2 rounded-xl text-muted-foreground hover:text-foreground hover:bg-muted cursor-pointer shrink-0"
                  aria-label="Volver a la lista de conversaciones"
                >
                  <ArrowLeft className="w-5 h-5" aria-hidden="true" />
                </button>

                <div className="relative shrink-0">
                  <div className="size-9 rounded-xl bg-primary/12 text-primary font-bold text-xs flex items-center justify-center border border-primary/20">
                    {getInitials(counterpartyLabel(activeThread))}
                  </div>
                  <span className="absolute -bottom-0.5 -right-0.5 size-2.5 rounded-full bg-emerald-500 ring-2 ring-card" />
                </div>

                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h2 className="text-sm font-bold text-foreground truncate">
                      {counterpartyLabel(activeThread)}
                    </h2>
                    <span
                      className={cn(
                        "hidden sm:inline-flex rounded-md border px-2 py-0.5 font-mono text-[11px] font-semibold uppercase shrink-0",
                        getStatusPillClasses(activeThread.estadoActual)
                      )}
                    >
                      {activeThread.estadoActual}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground truncate mt-0.5">
                    <span className="font-semibold text-foreground/85">
                      {activeThread.marca} {activeThread.modelo}
                    </span>{" "}
                    · {activeThread.tallerNombre}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <Button
                  asChild
                  variant="outline"
                  size="sm"
                  className="hidden sm:inline-flex h-9 rounded-xl text-xs font-semibold cursor-pointer"
                >
                  <Link href={orderDetailHref}>
                    Orden #{activeThread.id_service}
                    <ArrowUpRight className="w-3.5 h-3.5 ml-1 text-primary" aria-hidden="true" />
                  </Link>
                </Button>

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setMobileContextDrawer(true)}
                  aria-label="Abrir ficha técnica"
                  title="Abrir ficha técnica"
                  className="xl:hidden h-11 min-w-11 sm:h-9 sm:min-w-9 px-2.5 rounded-xl text-xs font-semibold cursor-pointer"
                >
                  <PanelRightOpen className="w-4 h-4 sm:w-3.5 sm:h-3.5 sm:mr-1 text-primary" aria-hidden="true" />
                  <span className="hidden sm:inline">Ficha</span>
                </Button>

                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => setShowContextPane((v) => !v)}
                  title={showContextPane ? "Ocultar inspector" : "Mostrar inspector"}
                  aria-label="Alternar panel de ficha técnica"
                  className={cn(
                    "hidden xl:inline-flex h-8 w-8 rounded-xl cursor-pointer",
                    showContextPane
                      ? "bg-primary/10 text-primary"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {showContextPane ? (
                    <PanelRightClose className="w-4 h-4" />
                  ) : (
                    <PanelRightOpen className="w-4 h-4" />
                  )}
                </Button>
              </div>
            </div>

            <ChatServicio
              key={activeThread.id_service}
              idServicio={activeThread.id_service}
              remitenteTipo={userRole}
              nombreContraparte={counterpartyLabel(activeThread)}
              variant="embedded"
              hideHeader
              orderContext={{
                marca: activeThread.marca,
                modelo: activeThread.modelo,
                estadoActual: activeThread.estadoActual,
                costoTotal: activeThread.costoTotal,
                diagnosticoTecnico: activeThread.diagnosticoTecnico,
              }}
              onOrderUpdated={refreshThreads}
            />
          </section>
        ) : (
          <div className="hidden md:flex flex-1 items-center justify-center p-8 text-center bg-muted/10">
            <div className="max-w-xs space-y-2.5">
              <div className="size-12 rounded-2xl bg-primary/10 text-primary flex items-center justify-center mx-auto">
                <MessageSquare className="w-5 h-5" />
              </div>
              <p className="text-sm font-bold text-foreground">
                Selecciona una conversación
              </p>
              <p className="text-xs text-muted-foreground leading-relaxed">
                {userRole === "TECNICO"
                  ? "Coordina diagnósticos con tus clientes, confirma refacciones y consulta el QR único del equipo en un solo lugar."
                  : userRole === "ADMIN"
                    ? "Supervisa conversaciones activas, audita presupuestos y da seguimiento a clientes y técnicos."
                    : "Revisa mensajes del especialista, aprueba presupuestos y consulta el QR único del equipo en un solo lugar."}
              </p>
            </div>
          </div>
        )}

        {/* COLUMNA 3 (Escritorio XL): Inspector Técnico */}
        {activeThread && showContextPane && (
          <aside
            aria-label="Expediente técnico de la orden"
            className="hidden xl:flex w-[316px] shrink-0 border-l border-border bg-muted/15 dark:bg-card flex-col overflow-y-auto overscroll-contain p-4"
          >
            {renderContextDetails(activeThread)}
          </aside>
        )}

        {/* COLUMNA 3 (Móvil y Tablet): Sheet accesible con Radix Dialog (Escape + focus trap + sin recorte) */}
        <DialogPrimitive.Root
          open={Boolean(activeThread && mobileContextDrawer)}
          onOpenChange={(open) => setMobileContextDrawer(open)}
        >
          <DialogPrimitive.Portal>
            <DialogPrimitive.Overlay className="xl:hidden fixed inset-0 z-50 bg-slate-950/55 backdrop-blur-xs" />
            <DialogPrimitive.Content
              aria-describedby={undefined}
              className="xl:hidden fixed inset-y-0 right-0 z-50 w-[min(360px,92vw)] max-w-full h-dvh bg-card border-l border-border shadow-2xl flex flex-col overflow-hidden outline-none"
            >
              <div className="px-4 py-3.5 border-b border-border flex items-center justify-between gap-2 shrink-0">
                <DialogPrimitive.Title className="text-xs font-bold text-foreground truncate">
                  Ficha Técnica · Orden #{activeThread?.id_service}
                </DialogPrimitive.Title>
                <DialogPrimitive.Close asChild>
                  <button
                    type="button"
                    aria-label="Cerrar ficha técnica"
                    className="inline-flex items-center justify-center size-11 rounded-xl text-muted-foreground hover:text-foreground hover:bg-muted cursor-pointer shrink-0"
                  >
                    <X className="w-5 h-5" aria-hidden="true" />
                  </button>
                </DialogPrimitive.Close>
              </div>
              <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 bg-muted/15 dark:bg-card">
                {activeThread && renderContextDetails(activeThread)}
              </div>
            </DialogPrimitive.Content>
          </DialogPrimitive.Portal>
        </DialogPrimitive.Root>
      </div>
    </div>
  );
}
