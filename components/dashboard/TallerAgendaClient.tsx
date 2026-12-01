"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Calendar as CalendarIcon,
  CalendarClock,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Home,
  Loader2,
  Package,
  Plus,
  QrCode,
  Store,
  UserCheck,
  Wrench,
  X,
  XCircle,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import KpiMetricCard from "@/components/dashboard/KpiMetricCard";
import { useToast } from "@/components/ui/ToastProvider";
import { buildVerificationPath } from "@/lib/qr-links";
import { cn } from "@/lib/utils";

export interface TallerAgendaItem {
  uid: string;
  kind: "ORDEN" | "CITA";
  idService: number | null;
  idCita: number | null;
  codigo: string;
  titulo: string;
  subtitulo: string;
  clienteNombre: string;
  modalidad: "TALLER" | "DOMICILIO" | "ENVIO";
  fecha: string;
  hora: string;
  estado: string;
  idTecnico: number | null;
  tecnicoNombre: string | null;
  codigoQr: string;
  tieneCita?: boolean;
}

const WEEKDAYS = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];
const MONTHS = [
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

function parseYmd(ymd: string) {
  const [y, m, d] = ymd.split("-").map(Number);
  return { year: y || 2026, month: (m || 1) - 1, day: d || 1 };
}

function toYmd(y: number, m: number, d: number) {
  return `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

function formatReadableDate(ymd: string) {
  const { year, month, day } = parseYmd(ymd);
  return new Intl.DateTimeFormat("es-MX", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, month, day, 12, 0, 0)));
}

export default function TallerAgendaClient({
  tallerNombre,
  tallerHorario,
  hoyIso,
  items,
  tecnicos,
}: {
  tallerNombre: string;
  tallerHorario: string;
  hoyIso: string;
  items: TallerAgendaItem[];
  tecnicos: { id_tecnico: number; nombre: string; disponible: boolean }[];
}) {
  const router = useRouter();
  const toast = useToast();
  const hoyPrefix = hoyIso.slice(0, 7);
  const hasTodayMonthItems = items.some((i) => String(i.fecha).slice(0, 7) === hoyPrefix);
  const firstUpcomingItem = items.find((i) => String(i.fecha).slice(0, 10) >= hoyIso) || items[0];
  const init = parseYmd(
    !hasTodayMonthItems && firstUpcomingItem
      ? String(firstUpcomingItem.fecha).slice(0, 10)
      : hoyIso
  );

  const [viewYear, setViewYear] = useState(init.year);
  const [viewMonth, setViewMonth] = useState(init.month);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [techFilter, setTechFilter] = useState<string>("ALL");
  const [busyUid, setBusyUid] = useState<string | null>(null);

  // Modal agendar cita en mostrador
  const [newCitaOpen, setNewCitaOpen] = useState(false);
  const [dispositivo, setDispositivo] = useState("");
  const [falla, setFalla] = useState("");
  const [fechaCita, setFechaCita] = useState(hoyIso);
  const [horaCita, setHoraCita] = useState("11:00");
  const [modalidadCita, setModalidadCita] = useState<"TALLER" | "DOMICILIO" | "ENVIO">("TALLER");
  const [creatingCita, setCreatingCita] = useState(false);

  const itemsByDate = useMemo(() => {
    const map = new Map<string, TallerAgendaItem[]>();
    for (const item of items) {
      const ymd = String(item.fecha || "").slice(0, 10);
      const list = map.get(ymd) || [];
      list.push(item);
      map.set(ymd, list);
    }
    return map;
  }, [items]);

  const calendarCells = useMemo(() => {
    const first = new Date(Date.UTC(viewYear, viewMonth, 1));
    const leading = (first.getUTCDay() + 6) % 7;
    const totalDays = new Date(Date.UTC(viewYear, viewMonth + 1, 0)).getUTCDate();
    const cells: { ymd: string | null; day: number | null }[] = [];
    for (let i = 0; i < leading; i++) cells.push({ ymd: null, day: null });
    for (let d = 1; d <= totalDays; d++) cells.push({ ymd: toYmd(viewYear, viewMonth, d), day: d });
    while (cells.length % 7 !== 0) cells.push({ ymd: null, day: null });
    return cells;
  }, [viewYear, viewMonth]);

  const monthPrefix = `${viewYear}-${String(viewMonth + 1).padStart(2, "0")}-`;
  const busyDays = useMemo(() => {
    let n = 0;
    for (const k of itemsByDate.keys()) {
      if (k.startsWith(monthPrefix)) n++;
    }
    return n;
  }, [itemsByDate, monthPrefix]);

  const totalBusyDays = itemsByDate.size;
  const sinAsignarCount = items.filter((i) => i.kind === "ORDEN" && !i.idTecnico).length;
  const citasConfirmadas = items.filter(
    (i) =>
      (i.kind === "CITA" && i.estado === "CONFIRMADA") ||
      (i.kind === "ORDEN" && i.tieneCita && i.estado.toUpperCase() !== "CANCELADO")
  ).length;

  const filtered = useMemo(() => {
    const base = selectedDate ? itemsByDate.get(selectedDate) || [] : items;
    return base.filter((i) => {
      if (techFilter === "UNASSIGNED") return i.kind === "ORDEN" && !i.idTecnico;
      if (techFilter === "CITAS") return i.kind === "CITA" || Boolean(i.tieneCita);
      if (techFilter !== "ALL") return String(i.idTecnico || "") === techFilter;
      return true;
    });
  }, [items, itemsByDate, selectedDate, techFilter]);

  const handleAssignTech = async (idServicio: number, idTecnicoStr: string) => {
    const idTecnico = parseInt(idTecnicoStr, 10);
    if (isNaN(idTecnico)) return;
    setBusyUid(`ord-${idServicio}`);
    try {
      const res = await fetch("/api/taller/dashboard", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "ASIGNAR_TECNICO",
          id_servicio: idServicio,
          id_tecnico: idTecnico,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        toast.success("Técnico asignado", data.message);
        router.refresh();
      } else {
        toast.error("Error", data.error || "No se pudo asignar.");
      }
    } finally {
      setBusyUid(null);
    }
  };

  const handleOrderDecision = async (
    idServicio: number,
    action: "ACEPTAR_ORDEN" | "RECHAZAR_ORDEN"
  ) => {
    setBusyUid(`ord-${idServicio}`);
    try {
      const res = await fetch("/api/taller/dashboard", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          id_servicio: idServicio,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        toast.success(
          action === "ACEPTAR_ORDEN" ? "Cita aceptada" : "Orden cancelada",
          data.message
        );
        router.refresh();
      } else {
        toast.error("Error", data.error || "No se pudo procesar la solicitud.");
      }
    } finally {
      setBusyUid(null);
    }
  };

  const handleUpdateCita = async (idCita: number, estado: "COMPLETADA" | "CANCELADA") => {
    setBusyUid(`cita-${idCita}`);
    try {
      const res = await fetch("/api/taller/agenda", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "ACTUALIZAR_CITA",
          id_cita: idCita,
          estado,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        toast.success("Cita actualizada", data.message);
        router.refresh();
      } else {
        toast.error("Error", data.error || "No se pudo actualizar.");
      }
    } finally {
      setBusyUid(null);
    }
  };

  const handleCreateCita = async (e: React.FormEvent) => {
    e.preventDefault();
    if (creatingCita) return;
    setCreatingCita(true);
    try {
      const res = await fetch("/api/taller/agenda", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          dispositivo,
          falla,
          fecha: fechaCita,
          hora: horaCita,
          modalidad: modalidadCita,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        toast.success("Cita registrada", data.message);
        setNewCitaOpen(false);
        setDispositivo("");
        setFalla("");
        setSelectedDate(fechaCita);
        router.refresh();
      } else {
        toast.error("Error", data.error || "Revisa los campos.");
      }
    } finally {
      setCreatingCita(false);
    }
  };

  return (
    <div className="space-y-6 pb-10">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-primary">
            Coordinación de Sucursal · {tallerNombre}
          </p>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-foreground mt-1">
            Agenda y Citas del Taller
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Supervisa el calendario consolidado de todos tus técnicos, citas en mostrador y asigna órdenes sin técnico.
          </p>
        </div>

        <Button
          type="button"
          onClick={() => {
            setFechaCita(selectedDate || hoyIso);
            setNewCitaOpen(true);
          }}
          className="h-10 rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 text-xs font-semibold w-fit cursor-pointer"
        >
          <Plus className="w-4 h-4 mr-1.5" aria-hidden="true" />
          Agendar cita en mostrador
        </Button>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <KpiMetricCard
          label="Trabajos en agenda"
          value={String(items.length)}
          delta={`${totalBusyDays} día${totalBusyDays === 1 ? "" : "s"} ocupados`}
          subtitle={`Sincronizado con la Agenda de tus técnicos`}
          positive
        />
        <KpiMetricCard
          label="Órdenes sin técnico"
          value={String(sinAsignarCount)}
          delta={sinAsignarCount > 0 ? "Asignar hoy" : "Todo cubierto"}
          positive={sinAsignarCount === 0}
          subtitle="También visibles en Cola del Taller para tu equipo"
        />
        <KpiMetricCard
          label="Citas confirmadas"
          value={String(citasConfirmadas)}
          subtitle={`Horario sucursal: ${tallerHorario}`}
          positive
        />
      </div>

      {/* Calendario + Lista */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Calendario Mensual */}
        <section
          aria-label="Calendario mensual de la sucursal"
          className="xl:col-span-5 rounded-2xl border border-border bg-card p-4 sm:p-5 shadow-2xs space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="size-8 rounded-xl bg-primary/12 text-primary flex items-center justify-center shrink-0">
                <CalendarIcon className="w-4 h-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h2 className="text-sm font-bold text-foreground truncate">
                  {MONTHS[viewMonth]} {viewYear}
                </h2>
                <p className="font-mono text-[10px] text-muted-foreground">
                  {busyDays} día{busyDays === 1 ? "" : "s"} con actividad
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => {
                  const t = parseYmd(hoyIso);
                  setViewYear(t.year);
                  setViewMonth(t.month);
                  setSelectedDate(hoyIso);
                }}
                className="h-8 px-2.5 rounded-lg border border-border bg-background hover:bg-muted text-[11px] font-semibold text-foreground cursor-pointer"
              >
                Hoy
              </button>
              <button
                type="button"
                aria-label="Mes anterior"
                onClick={() => {
                  if (viewMonth === 0) {
                    setViewMonth(11);
                    setViewYear((y) => y - 1);
                  } else {
                    setViewMonth((m) => m - 1);
                  }
                }}
                className="size-8 rounded-lg border border-border bg-background hover:bg-muted text-muted-foreground hover:text-foreground inline-flex items-center justify-center cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label="Mes siguiente"
                onClick={() => {
                  if (viewMonth === 11) {
                    setViewMonth(0);
                    setViewYear((y) => y + 1);
                  } else {
                    setViewMonth((m) => m + 1);
                  }
                }}
                className="size-8 rounded-lg border border-border bg-background hover:bg-muted text-muted-foreground hover:text-foreground inline-flex items-center justify-center cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center">
            {WEEKDAYS.map((w) => (
              <span
                key={w}
                className="py-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-muted-foreground"
              >
                {w}
              </span>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {calendarCells.map((cell, i) => {
              if (!cell.ymd || !cell.day) {
                return <div key={`e-${i}`} className="h-12" aria-hidden="true" />;
              }
              const dayItems = itemsByDate.get(cell.ymd) || [];
              const hasWork = dayItems.length > 0;
              const hasUnassigned = dayItems.some((x) => x.kind === "ORDEN" && !x.idTecnico);
              const hasCitas = dayItems.some((x) => x.kind === "CITA");
              const isToday = cell.ymd === hoyIso;
              const isSelected = selectedDate === cell.ymd;

              return (
                <button
                  key={cell.ymd}
                  type="button"
                  onClick={() => setSelectedDate((prev) => (prev === cell.ymd ? null : cell.ymd))}
                  aria-pressed={isSelected}
                  className={cn(
                    "relative h-12 rounded-xl border flex flex-col items-center justify-center gap-1 transition-all cursor-pointer",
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
                  {hasWork ? (
                    <span className="flex items-center gap-0.5">
                      <span
                        className={cn(
                          "size-1.5 rounded-full",
                          isSelected
                            ? "bg-primary-foreground"
                            : hasUnassigned
                              ? "bg-amber-500"
                              : "bg-primary"
                        )}
                      />
                      {hasCitas && (
                        <span
                          className={cn(
                            "size-1.5 rounded-full",
                            isSelected ? "bg-primary-foreground/85" : "bg-emerald-500"
                          )}
                        />
                      )}
                      {dayItems.length > 1 && (
                        <span
                          className={cn(
                            "ml-0.5 font-mono text-[9px] font-bold leading-none",
                            isSelected ? "text-primary-foreground" : "text-primary"
                          )}
                        >
                          {dayItems.length}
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

          <div className="pt-3 border-t border-border flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-1.5">
                <span className="size-2 rounded-full bg-primary" />
                Asignadas
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="size-2 rounded-full bg-amber-500" />
                Sin técnico
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="size-2 rounded-full bg-emerald-500" />
                Citas
              </span>
            </div>
            {selectedDate && (
              <button
                type="button"
                onClick={() => setSelectedDate(null)}
                className="inline-flex items-center gap-1 font-semibold text-primary hover:underline cursor-pointer"
              >
                <X className="w-3 h-3" />
                Ver todo el mes
              </button>
            )}
          </div>
        </section>

        {/* Lista de compromisos + filtro por técnico */}
        <div className="xl:col-span-7 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-primary">
                {selectedDate ? "Fecha seleccionada" : "Agenda completa del taller"}
              </p>
              <h2 className="text-base font-bold text-foreground capitalize mt-0.5">
                {selectedDate ? formatReadableDate(selectedDate) : `Todos los días (${items.length})`}
              </h2>
            </div>

            <select
              aria-label="Filtrar agenda por técnico o tipo"
              value={techFilter}
              onChange={(e) => setTechFilter(e.target.value)}
              className="h-10 rounded-xl border border-input bg-card px-3 text-xs font-semibold text-foreground outline-none focus:border-primary"
            >
              <option value="ALL">Todo el taller ({items.length})</option>
              <option value="UNASSIGNED">Órdenes sin técnico ({sinAsignarCount})</option>
              <option value="CITAS">Solo citas ({citasConfirmadas})</option>
              {tecnicos.map((t) => (
                <option key={t.id_tecnico} value={String(t.id_tecnico)}>
                  Técnico: {t.nombre}
                </option>
              ))}
            </select>
          </div>

          {filtered.length === 0 ? (
            <div className="rounded-2xl border border-border bg-card p-10 text-center space-y-3">
              <CalendarClock className="w-9 h-9 text-muted-foreground/50 mx-auto" aria-hidden="true" />
              <p className="text-sm font-semibold text-foreground">
                {selectedDate ? "Sin compromisos para este día" : "Sin registros con este filtro"}
              </p>
              <div className="flex flex-wrap justify-center gap-2">
                {selectedDate && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setSelectedDate(null)}
                    className="h-9 rounded-xl text-xs font-semibold cursor-pointer"
                  >
                    Ver todos los días
                  </Button>
                )}
                <Button
                  type="button"
                  size="sm"
                  onClick={() => {
                    setFechaCita(selectedDate || hoyIso);
                    setNewCitaOpen(true);
                  }}
                  className="h-9 rounded-xl text-xs font-semibold cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5 mr-1" />
                  Agendar cita aquí
                </Button>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              {filtered.map((item) => {
                const ModIcon =
                  item.modalidad === "TALLER"
                    ? Store
                    : item.modalidad === "ENVIO"
                      ? Package
                      : Home;
                const isBusy = busyUid === item.uid;

                return (
                  <article
                    key={item.uid}
                    className="rounded-2xl border border-border bg-card p-4 sm:p-5 shadow-2xs space-y-3.5"
                  >
                    <div className="flex items-start gap-3.5">
                      <div className="w-20 rounded-xl border border-border bg-muted/45 p-2.5 text-center shrink-0">
                        <span className="block font-mono text-sm font-bold text-primary tabular-nums">
                          {item.hora}
                        </span>
                        <span className="block font-mono text-[10px] uppercase text-muted-foreground mt-0.5">
                          {item.fecha === hoyIso ? "HOY" : item.fecha.slice(5)}
                        </span>
                      </div>

                      <div className="min-w-0 flex-1 space-y-1">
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
                                : !item.idTecnico
                                  ? "border-amber-500/35 bg-amber-500/10 text-amber-700 dark:text-amber-300"
                                  : "border-primary/30 bg-primary/10 text-primary"
                            )}
                          >
                            {item.kind === "CITA"
                              ? `CITA · ${item.estado}`
                              : !item.idTecnico &&
                                  (item.estado.toUpperCase() === "RECIBIDO" ||
                                    item.estado.toUpperCase() === "PENDIENTE")
                                ? "PENDIENTE DE ACEPTAR"
                                : !item.idTecnico
                                  ? "ACEPTADA · POR ASIGNAR"
                                  : item.estado}
                          </Badge>
                          <span className="inline-flex items-center gap-1 rounded-md border border-border bg-muted/50 px-2 py-0.5 text-[10px] font-semibold text-foreground">
                            <ModIcon className="w-3 h-3 text-primary" aria-hidden="true" />
                            {item.modalidad}
                          </span>
                        </div>
                        <h3 className="text-sm font-bold text-foreground">
                          {item.titulo}{" "}
                          <span className="text-xs font-medium text-muted-foreground">
                            · {item.clienteNombre}
                          </span>
                        </h3>
                        <p className="text-xs text-muted-foreground line-clamp-1">
                          &ldquo;{item.subtitulo}&rdquo;
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2.5 pt-3 border-t border-border">
                      <Link
                        href={buildVerificationPath(item.codigoQr)}
                        className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl border border-border bg-background hover:bg-muted font-mono text-xs font-semibold text-foreground"
                      >
                        <QrCode className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
                        Ver QR
                      </Link>

                      {item.kind === "ORDEN" && item.idService ? (
                        !item.idTecnico &&
                        (item.estado.toUpperCase() === "RECIBIDO" ||
                          item.estado.toUpperCase() === "PENDIENTE") ? (
                          <div className="flex items-center gap-2">
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              disabled={isBusy}
                              onClick={() => handleOrderDecision(item.idService!, "RECHAZAR_ORDEN")}
                              className="h-9 rounded-xl border-destructive/30 text-destructive hover:bg-destructive/10 text-xs font-semibold cursor-pointer"
                            >
                              <XCircle className="w-3.5 h-3.5 mr-1" />
                              Rechazar
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              disabled={isBusy}
                              onClick={() => handleOrderDecision(item.idService!, "ACEPTAR_ORDEN")}
                              className="h-9 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                            >
                              {isBusy ? (
                                <Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" />
                              ) : (
                                <CheckCircle2 className="w-3.5 h-3.5 mr-1" />
                              )}
                              Aceptar cita
                            </Button>
                          </div>
                        ) : (
                          <div className="flex items-center gap-2">
                            <Wrench className="w-3.5 h-3.5 text-primary shrink-0" aria-hidden="true" />
                            <select
                              aria-label={`Asignar técnico a orden #${item.idService}`}
                              disabled={isBusy}
                              value={item.idTecnico ? String(item.idTecnico) : ""}
                              onChange={(e) => handleAssignTech(item.idService!, e.target.value)}
                              className="h-9 rounded-xl border border-input bg-background px-2.5 text-xs font-semibold text-foreground outline-none focus:border-primary"
                            >
                              <option value="">Asignar técnico...</option>
                              {tecnicos.map((t) => (
                                <option key={t.id_tecnico} value={t.id_tecnico}>
                                  {t.nombre} {t.disponible ? "(Disp.)" : "(Ocup.)"}
                                </option>
                              ))}
                            </select>
                            {isBusy && <Loader2 className="w-4 h-4 animate-spin text-primary" />}
                          </div>
                        )
                      ) : item.idCita && item.estado === "CONFIRMADA" ? (
                        <div className="flex items-center gap-2">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={isBusy}
                            onClick={() => handleUpdateCita(item.idCita!, "CANCELADA")}
                            className="h-9 rounded-xl border-destructive/30 text-destructive hover:bg-destructive/10 text-xs font-semibold cursor-pointer"
                          >
                            <XCircle className="w-3.5 h-3.5 mr-1" />
                            Cancelar
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            disabled={isBusy}
                            onClick={() => handleUpdateCita(item.idCita!, "COMPLETADA")}
                            className="h-9 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5 mr-1" />
                            Atendida
                          </Button>
                        </div>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                          <UserCheck className="w-3.5 h-3.5" />
                          {item.estado}
                        </span>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Modal Agendar Cita en Mostrador */}
      <Dialog open={newCitaOpen} onOpenChange={setNewCitaOpen}>
        <DialogContent className="sm:max-w-[440px] rounded-2xl bg-card border-border">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-foreground flex items-center gap-2">
              <Clock className="w-4 h-4 text-primary" aria-hidden="true" />
              Agendar cita en mostrador / teléfono
            </DialogTitle>
            <DialogDescription>
              La cita se sincronizará al instante en el calendario de {tallerNombre} y en la agenda de tus técnicos.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateCita} className="space-y-3.5 pt-1">
            <div className="space-y-1">
              <label htmlFor="mc-dev" className="text-xs font-semibold text-foreground">
                Dispositivo *
              </label>
              <input
                id="mc-dev"
                required
                value={dispositivo}
                onChange={(e) => setDispositivo(e.target.value)}
                placeholder="Ej. iPhone 15 Pro / MacBook Air M2"
                className="w-full h-10 rounded-xl border border-input bg-background px-3 text-xs text-foreground outline-none focus:border-primary"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="mc-falla" className="text-xs font-semibold text-foreground">
                Motivo / falla *
              </label>
              <input
                id="mc-falla"
                required
                value={falla}
                onChange={(e) => setFalla(e.target.value)}
                placeholder="Ej. Cambio de batería y revisión de puerto USB-C"
                className="w-full h-10 rounded-xl border border-input bg-background px-3 text-xs text-foreground outline-none focus:border-primary"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label htmlFor="mc-fecha" className="text-xs font-semibold text-foreground">
                  Fecha *
                </label>
                <input
                  id="mc-fecha"
                  type="date"
                  required
                  value={fechaCita}
                  onChange={(e) => setFechaCita(e.target.value)}
                  className="w-full h-10 rounded-xl border border-input bg-background px-3 font-mono text-xs text-foreground outline-none focus:border-primary"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="mc-hora" className="text-xs font-semibold text-foreground">
                  Hora *
                </label>
                <select
                  id="mc-hora"
                  value={horaCita}
                  onChange={(e) => setHoraCita(e.target.value)}
                  className="w-full h-10 rounded-xl border border-input bg-background px-3 font-mono text-xs text-foreground outline-none focus:border-primary"
                >
                  {["09:30", "11:00", "12:30", "14:00", "16:00", "17:30"].map((h) => (
                    <option key={h} value={h}>
                      {h} hrs
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-1">
              <label htmlFor="mc-mod" className="text-xs font-semibold text-foreground">
                Modalidad
              </label>
              <select
                id="mc-mod"
                value={modalidadCita}
                onChange={(e) =>
                  setModalidadCita(e.target.value as "TALLER" | "DOMICILIO" | "ENVIO")
                }
                className="w-full h-10 rounded-xl border border-input bg-background px-3 text-xs font-semibold text-foreground outline-none focus:border-primary"
              >
                <option value="TALLER">Entrega en mostrador</option>
                <option value="DOMICILIO">Visita a domicilio</option>
                <option value="ENVIO">Recolección asegurada</option>
              </select>
            </div>

            <Button
              type="submit"
              disabled={creatingCita}
              className="w-full h-11 rounded-xl bg-primary text-primary-foreground text-xs font-semibold cursor-pointer"
            >
              {creatingCita ? (
                <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />
              ) : (
                <CalendarIcon className="w-4 h-4 mr-1.5" />
              )}
              Confirmar cita en calendario
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
