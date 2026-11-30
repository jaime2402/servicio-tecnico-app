"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowUpRight,
  Calendar as CalendarIcon,
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  Clock,
  Home,
  MapPin,
  Navigation,
  Package,
  Phone,
  QrCode,
  Route,
  ShieldAlert,
  Store,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import KpiMetricCard from "@/components/dashboard/KpiMetricCard";
import { buildVerificationPath } from "@/lib/qr-links";
import { cn } from "@/lib/utils";

export interface AgendaEntryItem {
  uid: string;
  kind: "ORDEN" | "CITA";
  idService: number | null;
  codigo: string;
  titulo: string;
  subtitulo: string;
  clienteNombre: string;
  telefonoCliente: string | null;
  direccion: string;
  coordenadasGps: string | null;
  modalidad: "TALLER" | "DOMICILIO" | "ENVIO";
  fecha: string; // YYYY-MM-DD
  hora: string;
  estado: string;
  codigoQr: string;
  esGarantia: boolean;
}

type AgendaFilter = "ALL" | "DOMICILIO" | "TALLER" | "CITAS";

const WEEKDAY_LABELS = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];
const MONTH_NAMES = [
  "Enero",
  "Febrero",
  "Marzo",
  "Abril",
  "Mayo",
  "Junio",
  "Julio",
  "Agosto",
  "Septiembre",
  "Octubre",
  "Noviembre",
  "Diciembre",
];

function parseYmd(ymd: string): { year: number; month: number; day: number } {
  const [y, m, d] = ymd.split("-").map(Number);
  return {
    year: y || new Date().getFullYear(),
    month: (m || 1) - 1,
    day: d || 1,
  };
}

function toYmd(year: number, monthIndex: number, day: number): string {
  return `${year}-${String(monthIndex + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function formatReadableDate(ymd: string): string {
  const { year, month, day } = parseYmd(ymd);
  const dt = new Date(Date.UTC(year, month, day, 12, 0, 0));
  return new Intl.DateTimeFormat("es-MX", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  }).format(dt);
}

export default function TecnicoAgendaClient({
  tallerNombre,
  tallerHorario,
  tallerDireccion,
  hoyIso,
  entries,
}: {
  tallerNombre: string;
  tallerHorario: string;
  tallerDireccion: string;
  hoyIso: string;
  entries: AgendaEntryItem[];
}) {
  const initialDate = parseYmd(hoyIso);
  const [viewYear, setViewYear] = useState(initialDate.year);
  const [viewMonth, setViewMonth] = useState(initialDate.month);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [filter, setFilter] = useState<AgendaFilter>("ALL");

  // Mapa rápido fecha (YYYY-MM-DD) -> compromisos de ese día
  const entriesByDate = useMemo(() => {
    const map = new Map<string, AgendaEntryItem[]>();
    for (const item of entries) {
      const list = map.get(item.fecha) || [];
      list.push(item);
      map.set(item.fecha, list);
    }
    return map;
  }, [entries]);

  // Celdas del mes visible (arrancando en Lunes)
  const calendarCells = useMemo(() => {
    const firstDayUtc = new Date(Date.UTC(viewYear, viewMonth, 1));
    const jsDow = firstDayUtc.getUTCDay(); // 0=Dom..6=Sáb
    const leadingBlanks = (jsDow + 6) % 7; // 0=Lun..6=Dom
    const daysInMonth = new Date(Date.UTC(viewYear, viewMonth + 1, 0)).getUTCDate();

    const cells: { ymd: string | null; day: number | null }[] = [];
    for (let i = 0; i < leadingBlanks; i++) {
      cells.push({ ymd: null, day: null });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({ ymd: toYmd(viewYear, viewMonth, d), day: d });
    }
    while (cells.length % 7 !== 0) {
      cells.push({ ymd: null, day: null });
    }
    return cells;
  }, [viewYear, viewMonth]);

  const monthPrefix = `${viewYear}-${String(viewMonth + 1).padStart(2, "0")}-`;
  const busyDaysInMonth = useMemo(() => {
    let count = 0;
    for (const key of entriesByDate.keys()) {
      if (key.startsWith(monthPrefix)) count++;
    }
    return count;
  }, [entriesByDate, monthPrefix]);

  const domicilioStops = useMemo(
    () => entries.filter((e) => e.modalidad === "DOMICILIO"),
    [entries]
  );
  const tallerStops = useMemo(
    () => entries.filter((e) => e.modalidad === "TALLER"),
    [entries]
  );
  const citasCount = useMemo(
    () => entries.filter((e) => e.kind === "CITA").length,
    [entries]
  );

  // Compromisos tras aplicar fecha seleccionada + filtro de modalidad
  const baseForTabs = useMemo(() => {
    if (!selectedDate) return entries;
    return entriesByDate.get(selectedDate) || [];
  }, [entries, entriesByDate, selectedDate]);

  const filtered = useMemo(() => {
    return baseForTabs.filter((e) => {
      if (filter === "DOMICILIO") return e.modalidad === "DOMICILIO";
      if (filter === "TALLER") return e.modalidad === "TALLER";
      if (filter === "CITAS") return e.kind === "CITA";
      return true;
    });
  }, [baseForTabs, filter]);

  // URL de ruta multi-parada en Google Maps para visitas a domicilio visibles
  const visibleDomicilioStops = useMemo(
    () => baseForTabs.filter((e) => e.modalidad === "DOMICILIO"),
    [baseForTabs]
  );

  const multiStopMapsUrl = useMemo(() => {
    const dests = visibleDomicilioStops
      .map((s) => s.coordenadasGps || s.direccion)
      .filter(Boolean);
    if (dests.length === 0) return null;
    const destination = encodeURIComponent(dests[dests.length - 1]);
    const waypoints =
      dests.length > 1
        ? `&waypoints=${dests
            .slice(0, -1)
            .map((d) => encodeURIComponent(d))
            .join("|")}`
        : "";
    return `https://www.google.com/maps/dir/?api=1&destination=${destination}${waypoints}`;
  }, [visibleDomicilioStops]);

  const goPrevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const goToday = () => {
    const today = parseYmd(hoyIso);
    setViewYear(today.year);
    setViewMonth(today.month);
    setSelectedDate(hoyIso);
  };

  const tabs: { id: AgendaFilter; label: string; count: number }[] = [
    { id: "ALL", label: "Todos", count: baseForTabs.length },
    {
      id: "DOMICILIO",
      label: "Domicilio",
      count: baseForTabs.filter((e) => e.modalidad === "DOMICILIO").length,
    },
    {
      id: "TALLER",
      label: "En sucursal",
      count: baseForTabs.filter((e) => e.modalidad === "TALLER").length,
    },
    {
      id: "CITAS",
      label: "Citas",
      count: baseForTabs.filter((e) => e.kind === "CITA").length,
    },
  ];

  return (
    <div className="space-y-6 pb-8">
      {/* Cabecera */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-primary">
            Agenda de Campo y Banco · {tallerNombre}
          </p>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-foreground mt-1">
            Agenda y Horarios del Día
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Visualiza en el calendario los días con trabajo asignado, citas confirmadas y organiza tu ruta GPS.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {multiStopMapsUrl && (
            <Button
              asChild
              className="h-10 rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 text-xs font-semibold"
            >
              <a href={multiStopMapsUrl} target="_blank" rel="noopener noreferrer">
                <Route className="w-4 h-4 mr-1.5" aria-hidden="true" />
                Abrir ruta GPS ({visibleDomicilioStops.length} parada
                {visibleDomicilioStops.length === 1 ? "" : "s"})
              </a>
            </Button>
          )}
          <Button asChild variant="outline" className="h-10 rounded-xl text-xs font-semibold">
            <Link href="/tecnico">
              Ver Ruta de Servicios
              <ArrowUpRight className="w-3.5 h-3.5 ml-1" aria-hidden="true" />
            </Link>
          </Button>
        </div>
      </div>

      {/* KPIs de Agenda */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <KpiMetricCard
          label="Compromisos activos"
          value={String(entries.length)}
          delta={`${domicilioStops.length} en ruta`}
          subtitle={`${busyDaysInMonth} día${busyDaysInMonth === 1 ? "" : "s"} con trabajo en ${MONTH_NAMES[viewMonth]}`}
          positive
        />
        <KpiMetricCard
          label="En banco / sucursal"
          value={String(tallerStops.length)}
          subtitle={`Horario local: ${tallerHorario}`}
          positive
        />
        <KpiMetricCard
          label="Citas confirmadas"
          value={String(citasCount)}
          delta={citasCount > 0 ? "Recepción QR" : "Sin citas"}
          subtitle={tallerDireccion}
          positive
        />
      </div>

      {/* Layout Principal: Calendario Mensual Interactivo + Timeline */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* CALENDARIO MENSUAL INTERACTIVO */}
        <section
          aria-label="Calendario mensual de trabajo"
          className="xl:col-span-5 rounded-2xl border border-border bg-card p-4 sm:p-5 shadow-2xs space-y-4"
        >
          {/* Header del calendario */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="size-8 rounded-xl bg-primary/12 text-primary flex items-center justify-center shrink-0">
                <CalendarIcon className="w-4 h-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h2 className="text-sm font-bold text-foreground truncate">
                  {MONTH_NAMES[viewMonth]} {viewYear}
                </h2>
                <p className="font-mono text-[10px] text-muted-foreground">
                  {busyDaysInMonth}{" "}
                  {busyDaysInMonth === 1 ? "día con trabajo" : "días con trabajo"}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={goToday}
                className="h-8 px-2.5 rounded-lg border border-border bg-background hover:bg-muted text-[11px] font-semibold text-foreground transition-colors cursor-pointer"
              >
                Hoy
              </button>
              <button
                type="button"
                onClick={goPrevMonth}
                aria-label="Mes anterior"
                className="size-8 rounded-lg border border-border bg-background hover:bg-muted text-muted-foreground hover:text-foreground inline-flex items-center justify-center transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={goNextMonth}
                aria-label="Mes siguiente"
                className="size-8 rounded-lg border border-border bg-background hover:bg-muted text-muted-foreground hover:text-foreground inline-flex items-center justify-center transition-colors cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Días de la semana */}
          <div className="grid grid-cols-7 gap-1 text-center">
            {WEEKDAY_LABELS.map((dayName) => (
              <span
                key={dayName}
                className="py-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-muted-foreground"
              >
                {dayName}
              </span>
            ))}
          </div>

          {/* Cuadrícula mensual */}
          <div className="grid grid-cols-7 gap-1.5">
            {calendarCells.map((cell, index) => {
              if (!cell.ymd || !cell.day) {
                return <div key={`empty-${index}`} className="h-12 sm:h-13" aria-hidden="true" />;
              }

              const dayJobs = entriesByDate.get(cell.ymd) || [];
              const hasWork = dayJobs.length > 0;
              const isToday = cell.ymd === hoyIso;
              const isSelected = selectedDate === cell.ymd;
              const hasOrders = dayJobs.some((j) => j.kind === "ORDEN");
              const hasCitas = dayJobs.some((j) => j.kind === "CITA");
              const hasWarranty = dayJobs.some((j) => j.esGarantia);

              return (
                <button
                  key={cell.ymd}
                  type="button"
                  onClick={() =>
                    setSelectedDate((prev) => (prev === cell.ymd ? null : cell.ymd))
                  }
                  aria-pressed={isSelected}
                  aria-label={`${cell.day} de ${MONTH_NAMES[viewMonth]}${
                    hasWork ? `, ${dayJobs.length} trabajo${dayJobs.length === 1 ? "" : "s"}` : ", sin trabajos"
                  }`}
                  className={cn(
                    "relative h-12 sm:h-13 rounded-xl border flex flex-col items-center justify-center gap-1 transition-all cursor-pointer",
                    isSelected
                      ? "bg-primary text-primary-foreground border-primary shadow-sm"
                      : hasWork
                        ? "bg-primary/10 border-primary/30 text-foreground hover:bg-primary/18"
                        : "bg-background border-border/60 text-muted-foreground hover:bg-muted/60 hover:text-foreground",
                    isToday && !isSelected && "ring-2 ring-primary/50 font-bold text-foreground"
                  )}
                >
                  <span className="font-mono text-xs font-bold leading-none tabular-nums">
                    {cell.day}
                  </span>

                  {/* Indicadores de trabajo del día */}
                  {hasWork ? (
                    <span className="flex items-center gap-0.5">
                      {hasOrders && (
                        <span
                          className={cn(
                            "size-1.5 rounded-full",
                            isSelected ? "bg-primary-foreground" : "bg-primary"
                          )}
                        />
                      )}
                      {hasCitas && (
                        <span
                          className={cn(
                            "size-1.5 rounded-full",
                            isSelected ? "bg-primary-foreground/85" : "bg-emerald-500"
                          )}
                        />
                      )}
                      {hasWarranty && (
                        <span
                          className={cn(
                            "size-1.5 rounded-full",
                            isSelected ? "bg-primary-foreground/75" : "bg-amber-500"
                          )}
                        />
                      )}
                      {dayJobs.length > 1 && (
                        <span
                          className={cn(
                            "ml-0.5 font-mono text-[9px] font-bold leading-none tabular-nums",
                            isSelected ? "text-primary-foreground" : "text-primary"
                          )}
                        >
                          {dayJobs.length}
                        </span>
                      )}
                    </span>
                  ) : (
                    <span className="h-1.5" aria-hidden="true" />
                  )}
                </button>
              );
            })}
          </div>

          {/* Leyenda + Botón ver todos */}
          <div className="pt-3 border-t border-border flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-1.5">
                <span className="size-2 rounded-full bg-primary" aria-hidden="true" />
                Órdenes
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="size-2 rounded-full bg-emerald-500" aria-hidden="true" />
                Citas
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="size-2 rounded-full bg-amber-500" aria-hidden="true" />
                Garantía
              </span>
            </div>

            {selectedDate && (
              <button
                type="button"
                onClick={() => setSelectedDate(null)}
                className="inline-flex items-center gap-1 font-semibold text-primary hover:underline cursor-pointer"
              >
                <X className="w-3 h-3" aria-hidden="true" />
                Ver todos los días
              </button>
            )}
          </div>
        </section>

        {/* TIMELINE CRONOLÓGICO */}
        <div className="xl:col-span-7 space-y-4">
          {/* Cabecera del día seleccionado + Filtros */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-primary">
                {selectedDate
                  ? selectedDate === hoyIso
                    ? "Día seleccionado · Hoy"
                    : "Día seleccionado"
                  : "Vista completa de próximos trabajos"}
              </p>
              <h2 className="text-base font-bold text-foreground capitalize mt-0.5">
                {selectedDate
                  ? formatReadableDate(selectedDate)
                  : `Todos los días programados (${entries.length})`}
              </h2>
            </div>

            <div
              role="tablist"
              aria-label="Filtrar agenda por modalidad"
              className="flex flex-wrap items-center gap-1 rounded-xl bg-muted/70 p-1 w-fit"
            >
              {tabs.map((tab) => {
                const active = filter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setFilter(tab.id)}
                    className={cn(
                      "relative h-9 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer inline-flex items-center gap-1.5",
                      active ? "text-foreground" : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {active && (
                      <motion.span
                        layoutId="tec-agenda-filter-pill"
                        transition={{ type: "spring", stiffness: 420, damping: 34 }}
                        aria-hidden="true"
                        className="absolute inset-0 rounded-lg bg-card shadow-2xs border border-border"
                      />
                    )}
                    <span className="relative z-10">{tab.label}</span>
                    <span className="relative z-10 font-mono text-[11px] opacity-75 tabular-nums">
                      {tab.count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {filtered.length === 0 ? (
            <div className="rounded-2xl border border-border bg-card p-10 text-center space-y-3">
              <CalendarClock className="w-9 h-9 text-muted-foreground/50 mx-auto" aria-hidden="true" />
              <div className="space-y-1">
                <p className="text-sm font-semibold text-foreground">
                  {selectedDate
                    ? "Día libre · Sin trabajos programados"
                    : "Sin compromisos en esta vista"}
                </p>
                <p className="text-xs text-muted-foreground">
                  {selectedDate
                    ? "Toca otro día marcado en el calendario o muestra toda la agenda completa."
                    : "Cambia de filtro o toma una nueva orden desde la Cola del Taller en Ruta de Servicios."}
                </p>
              </div>
              {selectedDate && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setSelectedDate(null);
                    setFilter("ALL");
                  }}
                  className="h-9 rounded-xl text-xs font-semibold cursor-pointer"
                >
                  Ver todos los días con trabajo
                </Button>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              {filtered.map((item) => {
                const isHoy = item.fecha === hoyIso;
                const ModIcon =
                  item.modalidad === "TALLER"
                    ? Store
                    : item.modalidad === "ENVIO"
                      ? Package
                      : Home;

                return (
                  <article
                    key={item.uid}
                    className="rounded-2xl border border-border bg-card p-4 sm:p-5 shadow-2xs hover:border-primary/40 transition-colors flex flex-col gap-3.5"
                  >
                    <div className="flex items-start gap-3.5 min-w-0">
                      {/* Bloque horario */}
                      <div className="w-20 rounded-xl border border-border bg-muted/45 p-2.5 text-center shrink-0">
                        <span className="block font-mono text-sm font-bold text-primary tabular-nums">
                          {item.hora}
                        </span>
                        <span className="block font-mono text-[10px] uppercase text-muted-foreground mt-0.5">
                          {isHoy ? "HOY" : item.fecha.slice(5)}
                        </span>
                      </div>

                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-mono text-xs font-bold text-foreground">
                            {item.codigo}
                          </span>
                          <Badge
                            variant="outline"
                            className={cn(
                              "font-mono text-[10px] uppercase",
                              item.kind === "CITA"
                                ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                                : "border-primary/30 bg-primary/10 text-primary"
                            )}
                          >
                            {item.estado}
                          </Badge>
                          <span className="inline-flex items-center gap-1 rounded-md border border-border bg-muted/50 px-2 py-0.5 text-[10px] font-semibold text-foreground">
                            <ModIcon className="w-3 h-3 text-primary" aria-hidden="true" />
                            {item.modalidad === "TALLER"
                              ? "En sucursal"
                              : item.modalidad === "ENVIO"
                                ? "Recolección"
                                : "A domicilio"}
                          </span>
                          {item.esGarantia && (
                            <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/12 border border-emerald-500/30 px-2 py-0.5 font-mono text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                              <ShieldAlert className="w-3 h-3" aria-hidden="true" />
                              GARANTÍA
                            </span>
                          )}
                        </div>

                        <h3 className="text-base font-bold text-foreground leading-tight">
                          {item.titulo}{" "}
                          <span className="text-xs font-medium text-muted-foreground">
                            · {item.clienteNombre}
                          </span>
                        </h3>

                        <p className="text-xs text-muted-foreground line-clamp-2">
                          &ldquo;{item.subtitulo}&rdquo;
                        </p>

                        <p className="text-xs text-muted-foreground flex items-center gap-1.5 pt-0.5">
                          <MapPin className="w-3.5 h-3.5 text-primary shrink-0" aria-hidden="true" />
                          <span className="truncate">{item.direccion}</span>
                        </p>
                      </div>
                    </div>

                    {/* Acciones rápidas */}
                    <div className="flex flex-wrap items-center justify-end gap-2 pt-3 border-t border-border">
                      {item.modalidad !== "TALLER" && (
                        <a
                          href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(
                            item.coordenadasGps || item.direccion
                          )}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl border border-border bg-background hover:bg-muted text-xs font-semibold text-foreground transition-colors"
                        >
                          <Navigation className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
                          GPS
                        </a>
                      )}
                      {item.telefonoCliente && (
                        <a
                          href={`tel:${item.telefonoCliente.replace(/\s+/g, "")}`}
                          className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl border border-border bg-background hover:bg-muted text-xs font-semibold text-foreground transition-colors"
                        >
                          <Phone className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                          Llamar
                        </a>
                      )}
                      <Link
                        href={buildVerificationPath(item.codigoQr)}
                        className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl border border-border bg-background hover:bg-muted font-mono text-xs font-semibold text-foreground transition-colors"
                      >
                        <QrCode className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
                        QR
                      </Link>
                      {item.idService && (
                        <Button
                          asChild
                          size="sm"
                          className="h-9 rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 text-xs font-semibold"
                        >
                          <Link href={`/tecnico/servicio/${item.idService}`}>
                            Abrir expediente
                            <ArrowUpRight className="w-3.5 h-3.5 ml-1" aria-hidden="true" />
                          </Link>
                        </Button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Tarjeta de horario base de la sucursal */}
      <div className="rounded-2xl border border-border bg-muted/35 p-4 flex flex-wrap items-center justify-between gap-3 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-2 font-medium text-foreground">
          <Clock className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
          Sucursal base: <strong>{tallerNombre}</strong> · {tallerHorario}
        </span>
        <span>{tallerDireccion}</span>
      </div>
    </div>
  );
}
