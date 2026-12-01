"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { QRCodeSVG } from "qrcode.react";
import { useOrigin } from "@/hooks/useOrigin";
import {
  buildVerificationPath,
  buildVerificationUrl,
} from "@/lib/qr-links";
import {
  Calendar,
  CalendarPlus,
  CheckCircle2,
  Clock,
  Laptop,
  Loader2,
  Package,
  ShieldCheck,
  Smartphone,
  Store,
  Trash2,
  Truck,
  Gamepad2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import { useToast } from "@/components/ui/ToastProvider";
import { cn } from "@/lib/utils";
import {
  parseWorkshopHours,
  validateWorkshopDateTime,
} from "@/lib/workshop-hours";

export interface CitaTallerOption {
  id_taller: number;
  razon_social: string;
  direccion: string;
  horario: string;
  servicio_domicilio: boolean;
}

export interface CitaItem {
  id_cita: number;
  id_taller: number;
  modalidad: "TALLER" | "DOMICILIO" | "ENVIO";
  dispositivo: string;
  falla: string;
  fecha: string;
  hora: string;
  estimado_min: number;
  estimado_max: number;
  estado: string;
  codigo: string;
  tallerNombre: string;
}

interface CitasBookingClientProps {
  talleres: CitaTallerOption[];
  citasIniciales: CitaItem[];
}

const MODALIDADES = [
  {
    id: "TALLER" as const,
    label: "Visita en Taller",
    desc: "Diagnóstico inmediato en sucursal (15–30 min)",
    extra: 0,
    icon: Store,
  },
  {
    id: "DOMICILIO" as const,
    label: "Técnico a Domicilio",
    desc: "Un especialista acude a tu casa u oficina",
    extra: 250,
    icon: Truck,
  },
  {
    id: "ENVIO" as const,
    label: "Recolección Asegurada",
    desc: "Envío protegido ida y vuelta con guía",
    extra: 180,
    icon: Package,
  },
];

const REPAIR_CATALOG = [
  {
    category: "Laptop",
    placeholder: "Ej. MacBook Air M2 / Dell Latitude",
    icon: Laptop,
    issues: [
      { label: "Mantenimiento térmico y limpieza profunda", min: 650, max: 950, duration: "2 h" },
      { label: "Cambio de pantalla / panel IPS", min: 1800, max: 3600, duration: "1 día" },
      { label: "Reemplazo de batería o teclado", min: 1100, max: 2200, duration: "4 h" },
      { label: "Reparación de placa madre / microsoldadura", min: 1900, max: 4200, duration: "2–3 días" },
    ],
  },
  {
    category: "Smartphone",
    placeholder: "Ej. iPhone 15 Pro / Galaxy S24",
    icon: Smartphone,
    issues: [
      { label: "Cambio de pantalla OLED / táctil", min: 1500, max: 3900, duration: "2 h" },
      { label: "Sustitución de batería original", min: 750, max: 1450, duration: "1 h" },
      { label: "Puerto de carga USB-C / Lightning", min: 650, max: 1150, duration: "2 h" },
      { label: "Módulo de cámara / cristal trasero", min: 1200, max: 2800, duration: "3 h" },
    ],
  },
  {
    category: "Consola",
    placeholder: "Ej. PlayStation 5 / Nintendo Switch",
    icon: Gamepad2,
    issues: [
      { label: "Puerto HDMI / USB-C sin video", min: 1100, max: 1850, duration: "1 día" },
      { label: "Mantenimiento térmico + metal líquido", min: 750, max: 1200, duration: "3 h" },
      { label: "Reparación de lector o joystick drift", min: 550, max: 1100, duration: "2 h" },
    ],
  },
];

function getUpcomingDays() {
  const days: { iso: string; dayName: string; dayNum: string; month: string; weekday: number }[] = [];
  const base = new Date();
  for (let i = 1; i <= 7; i++) {
    const d = new Date(base.getTime() + i * 86400000);
    const wd = d.getDay();
    days.push({
      iso: d.toISOString().split("T")[0],
      dayName: d.toLocaleDateString("es-MX", { weekday: "short" }).replace(".", ""),
      dayNum: String(d.getDate()).padStart(2, "0"),
      month: d.toLocaleDateString("es-MX", { month: "short" }).replace(".", ""),
      weekday: wd,
    });
  }
  return days;
}

function downloadIcs(cita: CitaItem) {
  const dtStart = `${cita.fecha.replace(/-/g, "")}T${cita.hora.replace(":", "")}00`;
  const [h, m] = cita.hora.split(":").map(Number);
  const dtEnd = `${cita.fecha.replace(/-/g, "")}T${String(h + 1).padStart(2, "0")}${String(m).padStart(2, "0")}00`;

  const ics = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//LinkFix//Citas//ES",
    "BEGIN:VEVENT",
    `UID:${cita.codigo}@linkfix.app`,
    `DTSTART:${dtStart}`,
    `DTEND:${dtEnd}`,
    `SUMMARY:Cita LinkFix - ${cita.dispositivo}`,
    `DESCRIPTION:Falla: ${cita.falla} | Código: ${cita.codigo} | Modalidad: ${cita.modalidad}`,
    `LOCATION:${cita.tallerNombre}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");

  const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${cita.codigo}.ics`;
  a.click();
  URL.revokeObjectURL(url);
}

export default function CitasBookingClient({
  talleres,
  citasIniciales,
}: CitasBookingClientProps) {
  const searchParams = useSearchParams();
  const toast = useToast();
  const days = useMemo(() => getUpcomingDays(), []);
  const firstAvailableDay = days.find((d) => d.weekday !== 0)?.iso ?? days[0].iso;

  const [citas, setCitas] = useState<CitaItem[]>(citasIniciales);
  const [modalidad, setModalidad] = useState<"TALLER" | "DOMICILIO" | "ENVIO">("TALLER");
  const [categoryIdx, setCategoryIdx] = useState(0);
  const [issueIdx, setIssueIdx] = useState(0);
  const [modeloTexto, setModeloTexto] = useState("");
  const [tallerId, setTallerId] = useState<number>(talleres[0]?.id_taller ?? 1);
  const [selectedDate, setSelectedDate] = useState(firstAvailableDay);
  const [selectedTime, setSelectedTime] = useState("11:30");
  const [submitting, setSubmitting] = useState(false);
  const [confirmedCita, setConfirmedCita] = useState<CitaItem | null>(null);
  const [pendingCancelCita, setPendingCancelCita] = useState<CitaItem | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const origin = useOrigin();

  const qTaller = searchParams.get("taller_id");
  const [prevQTaller, setPrevQTaller] = useState<string | null>(null);
  if (qTaller !== prevQTaller) {
    setPrevQTaller(qTaller);
    if (qTaller) {
      const parsed = parseInt(qTaller, 10);
      if (!isNaN(parsed)) setTallerId(parsed);
    }
  }

  const handleSelectModalidad = (nextMod: "TALLER" | "DOMICILIO" | "ENVIO") => {
    setModalidad(nextMod);
    if (nextMod === "DOMICILIO") {
      const current = talleres.find((t) => t.id_taller === tallerId);
      if (current && !current.servicio_domicilio) {
        const compatible = talleres.find((t) => t.servicio_domicilio);
        if (compatible) {
          setTallerId(compatible.id_taller);
          toast.info(
            "Sucursal ajustada para domicilio",
            `${current.razon_social} solo atiende en taller; seleccionamos ${compatible.razon_social}.`
          );
        }
      }
    }
  };

  const activeTaller =
    talleres.find((t) => t.id_taller === tallerId) ?? talleres[0];

  const workshopHours = useMemo(
    () => parseWorkshopHours(activeTaller?.horario),
    [activeTaller?.horario]
  );

  const timeValidation = useMemo(
    () => validateWorkshopDateTime(activeTaller?.horario, selectedTime, selectedDate),
    [activeTaller?.horario, selectedTime, selectedDate]
  );

  const modalidadesDisponibles = useMemo(() => {
    if (!activeTaller) return MODALIDADES;
    return activeTaller.servicio_domicilio
      ? MODALIDADES
      : MODALIDADES.filter((m) => m.id !== "DOMICILIO");
  }, [activeTaller]);

  const effectiveModalidad =
    activeTaller && !activeTaller.servicio_domicilio && modalidad === "DOMICILIO"
      ? "TALLER"
      : modalidad;

  const activeCategory = REPAIR_CATALOG[categoryIdx];
  const activeIssue = activeCategory.issues[issueIdx] ?? activeCategory.issues[0];
  const activeModalidad = MODALIDADES.find((m) => m.id === effectiveModalidad)!;

  const estMin = activeIssue.min + activeModalidad.extra;
  const estMax = activeIssue.max + activeModalidad.extra;

  const handleConfirmBooking = async () => {
    const check = validateWorkshopDateTime(
      activeTaller?.horario,
      selectedTime,
      selectedDate
    );
    if (!check.valid) {
      toast.error(
        "Horario fuera de recepción",
        check.reason || "Selecciona una fecha y hora dentro del rango permitido."
      );
      return;
    }

    setSubmitting(true);
    try {
      const cleanModel = modeloTexto.trim();
      const res = await fetch("/api/citas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id_taller: activeTaller?.id_taller ?? tallerId,
          modalidad: effectiveModalidad,
          dispositivo: cleanModel
            ? `${activeCategory.category} · ${cleanModel}`
            : `${activeCategory.category} · Modelo por confirmar`,
          falla: activeIssue.label,
          fecha: selectedDate,
          hora: selectedTime,
          estimado_min: estMin,
          estimado_max: estMax,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        const nueva: CitaItem = {
          ...data.cita,
          tallerNombre: data.cita.taller?.razon_social || activeTaller?.razon_social || "LinkFix",
        };
        setCitas((prev) => [nueva, ...prev]);
        setConfirmedCita(nueva);
        toast.success("Cita confirmada", `Pase ${nueva.codigo} listo para ${nueva.fecha} a las ${nueva.hora}.`);
      } else {
        const err = await res.json().catch(() => ({}));
        toast.error("No se pudo agendar la cita", err.error || "Verifica el horario seleccionado.");
      }
    } catch {
      toast.error("Error de conexión", "No pudimos registrar tu reserva.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelCita = async () => {
    if (!pendingCancelCita) return;
    setCancelling(true);
    try {
      const res = await fetch(`/api/citas?id=${pendingCancelCita.id_cita}`, { method: "DELETE" });
      if (res.ok) {
        setCitas((prev) => prev.filter((c) => c.id_cita !== pendingCancelCita.id_cita));
        if (confirmedCita?.id_cita === pendingCancelCita.id_cita) setConfirmedCita(null);
        toast.info("Cita cancelada", `Se liberó el horario de la reserva ${pendingCancelCita.codigo}.`);
        setPendingCancelCita(null);
      } else {
        toast.error("No se pudo cancelar", "Intenta de nuevo en unos momentos.");
      }
    } catch {
      toast.error("Error de conexión", "No pudimos cancelar la cita.");
    } finally {
      setCancelling(false);
    }
  };

  return (
    <div className="space-y-6 pb-10">
      <div>
        <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-primary">
          Cotizador y Agenda Omnicanal
        </p>
        <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-foreground mt-1">
          Agendar Cita y Estimador de Costo
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          Calcula un estimado inmediato, elige modalidad (en taller o a domicilio) y reserva tu horario con pase QR descargable.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Configurador de Cita (Izquierda) */}
        <div className="lg:col-span-7 xl:col-span-8 rounded-2xl border border-border bg-card p-6 space-y-6">
          {/* 1. Modalidad */}
          <div className="space-y-2.5">
            <p className="font-mono text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
              1. Modalidad de atención
            </p>
            <div
              className={cn(
                "grid grid-cols-1 gap-2.5",
                modalidadesDisponibles.length === 2 ? "sm:grid-cols-2" : "sm:grid-cols-3"
              )}
            >
              {modalidadesDisponibles.map((m) => {
                const Icon = m.icon;
                const active = effectiveModalidad === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => handleSelectModalidad(m.id)}
                    className={cn(
                      "rounded-xl border p-3.5 text-left transition-all cursor-pointer space-y-1.5",
                      active
                        ? "border-primary bg-primary/10"
                        : "border-border bg-background hover:border-primary/40"
                    )}
                  >
                    <div className="flex items-center justify-between">
                      <Icon className={cn("w-4 h-4", active ? "text-primary" : "text-muted-foreground")} aria-hidden="true" />
                      <span className="font-mono text-[10px] font-semibold text-primary">
                        {m.extra === 0 ? "Gratis" : `+$${m.extra}`}
                      </span>
                    </div>
                    <p className="text-xs font-bold text-foreground">{m.label}</p>
                    <p className="text-[11px] text-muted-foreground leading-snug">{m.desc}</p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. Cotizador rápido por equipo y falla */}
          <div className="space-y-3 pt-2 border-t border-border">
            <p className="font-mono text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
              2. Equipo y servicio estimado
            </p>
            <div className="flex flex-wrap gap-2">
              {REPAIR_CATALOG.map((cat, idx) => {
                const Icon = cat.icon;
                const active = categoryIdx === idx;
                return (
                  <button
                    key={cat.category}
                    type="button"
                    onClick={() => {
                      setCategoryIdx(idx);
                      setIssueIdx(0);
                    }}
                    className={cn(
                      "inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl border text-xs font-semibold transition-colors cursor-pointer",
                      active
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-background text-muted-foreground hover:text-foreground"
                    )}
                  >
                    <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                    {cat.category}
                  </button>
                );
              })}
              <input
                value={modeloTexto}
                onChange={(e) => setModeloTexto(e.target.value)}
                placeholder={activeCategory.placeholder}
                aria-label="Modelo del dispositivo"
                className="flex-1 min-w-[160px] h-9 rounded-xl border border-input bg-background px-3 text-xs text-foreground outline-none focus:border-primary"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {activeCategory.issues.map((issue, idx) => {
                const active = issueIdx === idx;
                return (
                  <button
                    key={issue.label}
                    type="button"
                    onClick={() => setIssueIdx(idx)}
                    className={cn(
                      "rounded-xl border p-3 text-left transition-all cursor-pointer flex items-center justify-between gap-3",
                      active
                        ? "border-primary bg-primary/8"
                        : "border-border bg-background hover:border-primary/40"
                    )}
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-foreground leading-snug">
                        {issue.label}
                      </p>
                      <p className="text-[10px] text-muted-foreground mt-0.5 flex items-center gap-1">
                        <Clock className="w-3 h-3" aria-hidden="true" />
                        Tiempo est: {issue.duration}
                      </p>
                    </div>
                    <span className="font-mono text-[11px] font-bold tabular-nums text-primary shrink-0">
                      ${issue.min}+
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 3. Sucursal + Fecha y Horario (21st.dev Booking Slot Calendar pattern) */}
          <div className="space-y-4 pt-2 border-t border-border">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <p className="font-mono text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
                3. Sucursal, fecha y horario
              </p>
              <select
                value={activeTaller?.id_taller ?? tallerId}
                onChange={(e) => setTallerId(parseInt(e.target.value, 10))}
                aria-label="Seleccionar taller"
                className="h-9 rounded-lg border border-input bg-background px-3 text-xs font-semibold text-foreground outline-none focus:border-primary"
              >
                {talleres.map((t) => {
                  const unavailableForHome = modalidad === "DOMICILIO" && !t.servicio_domicilio;
                  return (
                    <option
                      key={t.id_taller}
                      value={t.id_taller}
                      disabled={unavailableForHome}
                    >
                      {t.razon_social}
                      {unavailableForHome ? " (Solo en sucursal)" : ""}
                    </option>
                  );
                })}
              </select>
            </div>

            {/* Info de horario del taller */}
            {activeTaller && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-muted/30 px-3 py-2 text-xs">
                <div className="flex items-center gap-2 text-foreground font-medium">
                  <Clock className="w-3.5 h-3.5 text-primary shrink-0" />
                  <span>
                    Horario del taller:{" "}
                    <strong className="font-mono">
                      {activeTaller.horario || `${workshopHours.openStr} - ${workshopHours.closeStr}`}
                    </strong>
                  </span>
                </div>
                <span className="text-[11px] text-muted-foreground">
                  Última recepción: <strong className="font-mono text-foreground">{workshopHours.lastAllowedStr}</strong> (60 min antes de cerrar)
                </span>
              </div>
            )}

            {/* Tira de días (carrusel táctil ≥60px en móvil, grid-7 en escritorio) */}
            <div className="flex sm:grid sm:grid-cols-7 gap-2 overflow-x-auto pb-1">
              {days.map((d) => {
                const closed = !workshopHours.openDays.includes(d.weekday);
                const selected = selectedDate === d.iso;
                return (
                  <button
                    key={d.iso}
                    type="button"
                    disabled={closed}
                    aria-pressed={selected}
                    onClick={() => setSelectedDate(d.iso)}
                    className={cn(
                      "min-w-[60px] sm:min-w-0 shrink-0 rounded-xl border py-2.5 px-1.5 text-center transition-all",
                      closed
                        ? "border-border/50 bg-muted/30 text-muted-foreground/40 cursor-not-allowed line-through"
                        : selected
                          ? "border-primary bg-primary text-primary-foreground cursor-pointer shadow-xs"
                          : "border-border bg-background hover:border-primary/40 text-foreground cursor-pointer"
                    )}
                  >
                    <span className="block text-[11px] uppercase opacity-80">{d.dayName}</span>
                    <span className="block text-base font-bold tabular-nums leading-tight mt-0.5">
                      {d.dayNum}
                    </span>
                    <span className="block text-[10px] uppercase opacity-75">{d.month}</span>
                  </button>
                );
              })}
            </div>

            {/* Horarios sugeridos + hora personalizada */}
            <div className="space-y-3">
              <div className="flex flex-wrap gap-2">
                {workshopHours.suggestedSlots.map((slotTime) => {
                  const active = selectedTime === slotTime;
                  return (
                    <button
                      key={slotTime}
                      type="button"
                      onClick={() => setSelectedTime(slotTime)}
                      className={cn(
                        "h-9 px-3.5 rounded-lg border font-mono text-xs font-semibold tabular-nums transition-all cursor-pointer",
                        active
                          ? "border-primary bg-primary/15 text-primary"
                          : "border-border bg-background hover:border-primary/40 text-foreground"
                      )}
                    >
                      {slotTime}
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <label className="text-xs font-medium text-muted-foreground">
                  O elige tu hora exacta ({workshopHours.openStr} – {workshopHours.lastAllowedStr}):
                </label>
                <input
                  type="time"
                  value={selectedTime}
                  min={workshopHours.openStr}
                  max={workshopHours.lastAllowedStr}
                  onChange={(e) => setSelectedTime(e.target.value)}
                  className={cn(
                    "h-9 rounded-lg border bg-background px-3 font-mono text-xs font-semibold text-foreground outline-none",
                    timeValidation.valid
                      ? "border-input focus:border-primary"
                      : "border-destructive text-destructive"
                  )}
                />
              </div>

              {!timeValidation.valid && timeValidation.reason && (
                <p className="text-xs font-medium text-destructive">
                  {timeValidation.reason}
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Panel Derecho: Resumen o Ticket Perforado Confirmado (21st.dev Meeting Booking Calendar pattern) */}
        <div className="lg:col-span-5 xl:col-span-4 space-y-4">
          {confirmedCita ? (
            <div className="rounded-2xl border border-emerald-500/35 bg-card overflow-hidden shadow-md">
              <div className="bg-emerald-600 px-5 py-4 text-white flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
                  <span className="text-sm font-bold">Cita Confirmada</span>
                </div>
                <span className="font-mono text-[11px] bg-white/15 px-2 py-0.5 rounded-md">
                  {confirmedCita.codigo}
                </span>
              </div>

              <div className="p-5 space-y-4">
                <div className="flex flex-col items-center gap-2">
                  <Link
                    href={buildVerificationPath(confirmedCita.codigo)}
                    className="p-3 rounded-xl bg-white border border-slate-200 hover:border-primary transition-colors"
                    title="Abrir pase verificado"
                  >
                    <QRCodeSVG
                      value={buildVerificationUrl(confirmedCita.codigo, origin)}
                      size={136}
                    />
                  </Link>
                  <Link
                    href={buildVerificationPath(confirmedCita.codigo)}
                    className="font-mono text-[10px] font-semibold text-primary hover:underline"
                  >
                    Verificar pase digital →
                  </Link>
                </div>

                {/* Borde perforado estilo ticket */}
                <div className="border-t-2 border-dashed border-border pt-4 space-y-2 text-xs">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Equipo</span>
                    <span className="font-semibold text-foreground">{confirmedCita.dispositivo}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Sucursal</span>
                    <span className="font-semibold text-foreground">{confirmedCita.tallerNombre}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Fecha y hora</span>
                    <span className="font-mono font-semibold text-primary">
                      {confirmedCita.fecha} · {confirmedCita.hora}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Estimado</span>
                    <span className="font-mono font-bold text-foreground">
                      ${confirmedCita.estimado_min.toLocaleString("es-MX")} – ${confirmedCita.estimado_max.toLocaleString("es-MX")}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-2 pt-2">
                  <Button
                    type="button"
                    onClick={() => downloadIcs(confirmedCita)}
                    className="w-full h-10 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-semibold cursor-pointer"
                  >
                    <CalendarPlus className="w-4 h-4 mr-1.5" aria-hidden="true" />
                    Descargar evento (.ics)
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setConfirmedCita(null)}
                    className="w-full h-9 rounded-xl text-xs font-semibold cursor-pointer"
                  >
                    Agendar otra cita
                  </Button>
                </div>
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border border-border bg-card p-6 space-y-5">
              <div className="flex items-center justify-between">
                <p className="font-mono text-[10px] font-semibold uppercase tracking-widest text-primary">
                  Resumen de reserva
                </p>
                <Badge variant="outline" className="font-mono text-[10px] border-primary/30 text-primary">
                  {activeModalidad.label}
                </Badge>
              </div>

              <div>
                <p className="text-xs text-muted-foreground">Estimado transparente (MXN)</p>
                <p className="text-3xl font-bold tabular-nums tracking-tight text-foreground mt-0.5">
                  ${estMin.toLocaleString("es-MX")} – ${estMax.toLocaleString("es-MX")}
                </p>
                <p className="text-[11px] text-muted-foreground mt-1">
                  Diagnóstico sin compromiso · Pagas hasta aprobar cotización final
                </p>
              </div>

              <div className="rounded-xl border border-border bg-muted/40 p-4 space-y-2 text-xs">
                <div className="flex justify-between gap-2">
                  <span className="text-muted-foreground">Dispositivo</span>
                  <span className="font-semibold text-foreground text-right">
                    {activeCategory.category} · {modeloTexto || "Por definir"}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-muted-foreground">Servicio</span>
                  <span className="font-medium text-foreground text-right truncate max-w-[180px]">
                    {activeIssue.label}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-muted-foreground">Sucursal</span>
                  <span className="font-semibold text-foreground text-right">
                    {activeTaller?.razon_social}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-muted-foreground">Fecha / Hora</span>
                  <span className="font-mono font-semibold text-primary">
                    {selectedDate} · {selectedTime}
                  </span>
                </div>
              </div>

              <Button
                type="button"
                disabled={submitting}
                onClick={handleConfirmBooking}
                className="w-full h-11 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-semibold uppercase tracking-wider cursor-pointer"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Reservando espacio...
                  </>
                ) : (
                  <>
                    <Calendar className="w-4 h-4 mr-2" aria-hidden="true" />
                    Confirmar cita y generar QR
                  </>
                )}
              </Button>

              <p className="text-[11px] text-muted-foreground flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0" aria-hidden="true" />
                Garantía de 90 días incluida en todas las reparaciones.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Mis Citas Reservadas */}
      <section className="rounded-2xl border border-border bg-card overflow-hidden">
        <div className="px-5 py-4 border-b border-border flex items-center justify-between">
          <h2 className="text-sm font-bold text-foreground">
            Mis citas programadas ({citas.length})
          </h2>
        </div>
        {citas.length === 0 ? (
          <div className="py-10 text-center text-xs text-muted-foreground">
            Aún no tienes citas reservadas.
          </div>
        ) : (
          <div className="divide-y divide-border">
            {citas.map((cita) => (
              <div
                key={cita.id_cita}
                className="p-4 md:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-muted/30 transition-colors"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold text-primary">
                      {cita.codigo}
                    </span>
                    <Badge variant="outline" className="text-[10px] font-mono">
                      {cita.modalidad}
                    </Badge>
                    <span className="text-sm font-semibold text-foreground">
                      {cita.dispositivo}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {cita.falla} · {cita.tallerNombre}
                  </p>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <span className="font-mono text-xs font-semibold text-foreground">
                    {cita.fecha} · {cita.hora}
                  </span>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => downloadIcs(cita)}
                    className="h-10 sm:h-9 px-3 rounded-xl text-xs cursor-pointer"
                  >
                    .ics
                  </Button>
                  <button
                    type="button"
                    onClick={() => setPendingCancelCita(cita)}
                    aria-label={`Cancelar cita ${cita.codigo}`}
                    className="inline-flex items-center justify-center size-10 sm:size-9 rounded-xl text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <ConfirmDialog
        open={!!pendingCancelCita}
        onOpenChange={(open) => !open && setPendingCancelCita(null)}
        title="¿Cancelar esta cita programada?"
        description={
          pendingCancelCita
            ? `Se cancelará la reserva ${pendingCancelCita.codigo} (${pendingCancelCita.dispositivo}) para el ${pendingCancelCita.fecha} a las ${pendingCancelCita.hora} hrs.`
            : "Esta reserva se liberará en la agenda del taller."
        }
        confirmLabel="Sí, cancelar cita"
        cancelLabel="Mantener cita"
        loading={cancelling}
        onConfirm={handleCancelCita}
      />
    </div>
  );
}
