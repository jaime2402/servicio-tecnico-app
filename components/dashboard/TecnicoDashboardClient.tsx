"use client";

import { useState, useMemo, useEffect, useRef, useCallback, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { motion } from "framer-motion";
import { ThinkingOrb } from "thinking-orbs";
import {
  AlertCircle,
  ArrowUpRight,
  Ban,
  CalendarClock,
  Camera,
  Car,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  FileEdit,
  Gamepad2,
  Home,
  KeyRound,
  Laptop,
  Loader2,
  MapPin,
  Monitor,
  Navigation,
  Package,
  Pause,
  Phone,
  Play,
  Printer,
  QrCode,
  Radio,
  Receipt,
  RotateCcw,
  ScanLine,
  Search,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Store,
  Tablet,
  Timer,
  UserPlus,
  Wrench,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { OtpPinInput } from "@/components/ui/otp-pin-input";
import { useToast } from "@/components/ui/ToastProvider";
import ChatDrawerToggle from "@/components/ChatDrawerToggle";
import KpiMetricCard from "@/components/dashboard/KpiMetricCard";
import { buildVerificationPath } from "@/lib/qr-links";
import { isDarkTheme } from "@/lib/themes";
import { cn } from "@/lib/utils";
import type { ChecklistRecepcion } from "@/lib/mock-data";

export interface TecnicoActionResult {
  ok: boolean;
  message: string;
  nuevoEstado?: string;
}

export interface TecnicoOrderItem {
  id_service: number;
  marca: string;
  modelo: string;
  tipoEquipo?: string;
  clienteNombre: string;
  telefonoCliente?: string | null;
  direccion: string;
  coordenadasGps?: string | null;
  problema: string;
  diagnosticoTecnico?: string | null;
  estadoActual: string;
  costoTotal: number;
  codigoQrEquipo?: string;
  tienePin?: boolean;
  pinVerificado?: boolean;
  modalidad?: "TALLER" | "DOMICILIO" | "ENVIO";
  citaFecha?: string | null;
  citaHora?: string | null;
  etaEstimada?: string | null;
  esGarantia?: boolean;
  idServicioOrigen?: number | null;
  evidenciasCount?: number;
  evidenciasClienteCount?: number;
  evidenciasEntregaCount?: number;
  checklistRecepcion?: ChecklistRecepcion | null;
  pagado?: boolean;
}

interface TecnicoDashboardClientProps {
  servicios: TecnicoOrderItem[];
  colaTaller?: TecnicoOrderItem[];
  initialDisponible?: boolean;
  tallerNombre?: string | null;
  tallerHorario?: string | null;
  actualizarEstado: (formData: FormData) => Promise<TecnicoActionResult>;
}

type TechFilter = "ACTIVE" | "QUEUE" | "WAITING" | "DONE" | "ALL";
type ModalityFilter = "ALL" | "DOMICILIO" | "TALLER" | "ENVIO";

const BENCH_TIMERS_KEY = "linkfix_bench_timers_v1";

interface BenchTimerRecord {
  accumulatedSec: number;
  runningSince: number | null;
}

function formatTimerHms(totalSeconds: number) {
  const hrs = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;
  return [hrs, mins, secs].map((n) => String(n).padStart(2, "0")).join(":");
}

const MINI_STAGES = ["Asignado", "Diagnóstico", "Cotizado", "Reparando", "Entrega"];

function getStageIdx(estado: string): number {
  const s = estado.toUpperCase();
  if (s === "CANCELADO") return -1;
  if (s === "FINALIZADO" || s === "COMPLETADO") return 4;
  if (s === "REPARANDO" || s === "COTIZACIÓN ACEPTADA") return 3;
  if (s === "ESPERANDO COTIZACIÓN") return 2;
  if (s === "REALIZANDO COTIZACIÓN") return 1;
  return 0;
}

function getDeviceIcon(tipo?: string) {
  const t = (tipo || "").toLowerCase();
  if (t.includes("smart") || t.includes("tel") || t.includes("cel")) return Smartphone;
  if (t.includes("consola")) return Gamepad2;
  if (t.includes("desk") || t.includes("pc")) return Monitor;
  if (t.includes("tablet")) return Tablet;
  if (t.includes("impres")) return Printer;
  return Laptop;
}

function getModalityInfo(modalidad?: string) {
  switch (modalidad) {
    case "TALLER":
      return {
        label: "En taller",
        icon: Store,
        cls: "border-blue-500/30 bg-blue-500/10 text-blue-700 dark:text-blue-300",
      };
    case "ENVIO":
      return {
        label: "Envío paquetería",
        icon: Package,
        cls: "border-violet-500/30 bg-violet-500/10 text-violet-700 dark:text-violet-300",
      };
    default:
      return {
        label: "A domicilio",
        icon: Home,
        cls: "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
      };
  }
}

function getBadgeStyle(estado: string) {
  switch (estado) {
    case "FINALIZADO":
    case "COMPLETADO":
      return "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400";
    case "COTIZACIÓN ACEPTADA":
      return "border-teal-500/30 bg-teal-500/10 text-teal-700 dark:text-teal-400";
    case "CANCELADO":
      return "border-destructive/30 bg-destructive/10 text-destructive";
    case "ESPERANDO COTIZACIÓN":
      return "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400";
    case "REALIZANDO COTIZACIÓN":
      return "border-violet-500/30 bg-violet-500/10 text-violet-700 dark:text-violet-400";
    default:
      return "border-primary/30 bg-primary/10 text-primary";
  }
}

export default function TecnicoDashboardClient({
  servicios: initialServicios,
  colaTaller: initialColaTaller = [],
  initialDisponible = true,
  tallerNombre = null,
  tallerHorario = null,
  actualizarEstado,
}: TecnicoDashboardClientProps) {
  const router = useRouter();
  const toast = useToast();
  const [servicios, setServicios] = useState<TecnicoOrderItem[]>(initialServicios);
  const [colaTaller, setColaTaller] = useState<TecnicoOrderItem[]>(initialColaTaller);
  const [claimingOrderId, setClaimingOrderId] = useState<number | null>(null);
  const [disponible, setDisponible] = useState(initialDisponible);
  const [togglingShift, setTogglingShift] = useState(false);
  const [filter, setFilter] = useState<TechFilter>("ALL");
  const [modalityFilter, setModalityFilter] = useState<ModalityFilter>("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [qrModalOpen, setQrModalOpen] = useState(false);
  const [qrLookupInput, setQrLookupInput] = useState("");
  const [benchTimers, setBenchTimers] = useState<Record<number, BenchTimerRecord>>({});
  const [timerTick, setTimerTick] = useState(() => Date.now());
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );
  const [pinOrder, setPinOrder] = useState<TecnicoOrderItem | null>(null);
  const [pinInput, setPinInput] = useState("");
  const [pinStatus, setPinStatus] = useState<"idle" | "success" | "error">("idle");
  const [pinErrorMsg, setPinErrorMsg] = useState("");
  const [verifyingPin, setVerifyingPin] = useState(false);
  const [verifiedOrderIds, setVerifiedOrderIds] = useState<number[]>([]);
  const [submittingOrderId, setSubmittingOrderId] = useState<number | null>(null);
  const [confirmFinalizeOrder, setConfirmFinalizeOrder] =
    useState<TecnicoOrderItem | null>(null);
  const { resolvedTheme } = useTheme();

  const statusMapRef = useRef<Map<number, string>>(
    new Map(initialServicios.map((s) => [s.id_service, s.estadoActual]))
  );

  // Sincronizar con props SSR cuando ocurra router.refresh()
  const [prevInitial, setPrevInitial] = useState(initialServicios);
  if (initialServicios !== prevInitial) {
    setPrevInitial(initialServicios);
    setServicios(initialServicios);
  }
  const [prevCola, setPrevCola] = useState(initialColaTaller);
  if (initialColaTaller !== prevCola) {
    setPrevCola(initialColaTaller);
    setColaTaller(initialColaTaller);
  }

  const [tallerRefacciones, setTallerRefacciones] = useState<
    Array<{ id_refaccion: number; sku: string; nombre: string; stock: number; precio_sugerido: number }>
  >([]);

  useEffect(() => {
    fetch("/api/tecnico/refacciones", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data && Array.isArray(data.refacciones)) {
          setTallerRefacciones(data.refacciones);
        }
      })
      .catch(() => {});
  }, []);
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(BENCH_TIMERS_KEY);
      if (raw) {
        setBenchTimers(JSON.parse(raw) as Record<number, BenchTimerRecord>);
      }
    } catch {
      // ignorar
    }
  }, []);

  const hasRunningTimer = useMemo(
    () => Object.values(benchTimers).some((t) => t.runningSince !== null),
    [benchTimers]
  );

  useEffect(() => {
    if (!hasRunningTimer) return;
    const id = window.setInterval(() => setTimerTick(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [hasRunningTimer]);

  const updateBenchTimer = (
    orderId: number,
    mode: "TOGGLE" | "RESET"
  ) => {
    setBenchTimers((prev) => {
      const current = prev[orderId] || { accumulatedSec: 0, runningSince: null };
      const now = Date.now();
      let nextRec: BenchTimerRecord;
      if (mode === "RESET") {
        nextRec = { accumulatedSec: 0, runningSince: null };
      } else if (current.runningSince !== null) {
        const delta = Math.max(0, Math.floor((now - current.runningSince) / 1000));
        nextRec = { accumulatedSec: current.accumulatedSec + delta, runningSince: null };
      } else {
        nextRec = { accumulatedSec: current.accumulatedSec, runningSince: now };
      }
      const nextAll = { ...prev, [orderId]: nextRec };
      try {
        window.localStorage.setItem(BENCH_TIMERS_KEY, JSON.stringify(nextAll));
      } catch {
        // ignorar
      }
      return nextAll;
    });
    setTimerTick(Date.now());
  };

  const getBenchElapsedSeconds = (orderId: number) => {
    const rec = benchTimers[orderId];
    if (!rec) return 0;
    if (rec.runningSince === null) return rec.accumulatedSec;
    return rec.accumulatedSec + Math.max(0, Math.floor((timerTick - rec.runningSince) / 1000));
  };

  // Polling en vivo cada 5s (TEC-QA-05 + cola del taller + control de vinculación)
  const pollOrders = useCallback(async () => {
    try {
      const res = await fetch("/api/tecnico/servicios", { cache: "no-store" });
      if (!res.ok) return;
      const data: {
        disponible: boolean;
        idTaller: number | null;
        servicios: TecnicoOrderItem[];
        colaTaller?: TecnicoOrderItem[];
      } = await res.json();
      if (data.idTaller === null) {
        router.replace("/tecnico/vincular");
        return;
      }
      if (Array.isArray(data.servicios)) {
        for (const srv of data.servicios) {
          const prev = statusMapRef.current.get(srv.id_service);
          if (prev && prev !== srv.estadoActual && srv.estadoActual === "COTIZACIÓN ACEPTADA") {
            toast.success(
              "¡Cotización aprobada en vivo!",
              `${srv.clienteNombre} autorizó la Orden #${srv.id_service} (${srv.marca} ${srv.modelo}).`
            );
          }
          statusMapRef.current.set(srv.id_service, srv.estadoActual);
        }
        setServicios(data.servicios);
        if (Array.isArray(data.colaTaller)) {
          setColaTaller(data.colaTaller);
        }
        if (typeof data.disponible === "boolean") {
          setDisponible(data.disponible);
        }
      }
    } catch {
      // silencioso
    }
  }, [router, toast]);

  const handleClaimOrder = async (order: TecnicoOrderItem) => {
    if (claimingOrderId !== null) return;
    setClaimingOrderId(order.id_service);
    try {
      const res = await fetch("/api/tecnico/servicios", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "TOMAR_ORDEN", id_servicio: order.id_service }),
      });
      const data = await res.json();
      if (res.ok) {
        toast.success("Orden tomada", data.message);
        await pollOrders();
        setFilter("ACTIVE");
        router.refresh();
      } else {
        toast.error("No se pudo tomar", data.error || "Otro técnico ya la asignó.");
        await pollOrders();
      }
    } catch {
      toast.error("Error de red", "No se pudo tomar la orden de la cola.");
    } finally {
      setClaimingOrderId(null);
    }
  };

  const handleQrLookupSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = qrLookupInput.trim().replace(/^#/, "");
    if (!clean) return;
    const matchedOrder = [...servicios, ...colaTaller].find(
      (s) =>
        String(s.id_service) === clean ||
        (s.codigoQrEquipo && s.codigoQrEquipo.toUpperCase() === clean.toUpperCase())
    );
    setQrModalOpen(false);
    setQrLookupInput("");
    if (matchedOrder && servicios.some((s) => s.id_service === matchedOrder.id_service)) {
      router.push(`/tecnico/servicio/${matchedOrder.id_service}`);
    } else {
      router.push(buildVerificationPath(clean));
    }
  };

  useEffect(() => {
    const id = setInterval(() => {
      if (document.visibilityState === "visible") {
        pollOrders();
      }
    }, 5000);
    return () => clearInterval(id);
  }, [pollOrders]);

  const handleToggleDisponible = async () => {
    if (togglingShift) return;
    setTogglingShift(true);
    try {
      const res = await fetch("/api/tecnico/perfil", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "TOGGLE_DISPONIBILIDAD",
          disponible: !disponible,
        }),
      });
      const data = await res.json();
      if (res.ok && typeof data.disponible === "boolean") {
        setDisponible(data.disponible);
        toast.info(
          data.disponible ? "Turno activo · Disponible" : "Turno pausado · En laboratorio",
          data.disponible
            ? "Ahora apareces disponible para nuevas asignaciones de despacho."
            : "Despacho verá que estás ocupado y no recibirás nuevas rutas urgentes."
        );
      }
    } catch {
      toast.error("Error de conexión", "No se pudo actualizar tu estado de turno.");
    } finally {
      setTogglingShift(false);
    }
  };

  const isPinVerified = (s: TecnicoOrderItem) =>
    Boolean(s.pinVerificado) || verifiedOrderIds.includes(s.id_service);

  const handleVerifyPin = async () => {
    if (!pinOrder || pinInput.length < 4 || verifyingPin) return;
    setVerifyingPin(true);
    setPinErrorMsg("");
    try {
      const res = await fetch(`/api/servicios/${pinOrder.id_service}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "VERIFICAR_PIN",
          pin: pinInput,
        }),
      });
      const data = await res.json();
      if (res.ok && data.pin_verificado) {
        setPinStatus("success");
        setVerifiedOrderIds((prev) =>
          prev.includes(pinOrder.id_service) ? prev : [...prev, pinOrder.id_service]
        );
        setServicios((prev) =>
          prev.map((item) =>
            item.id_service === pinOrder.id_service ? { ...item, pinVerificado: true } : item
          )
        );
        toast.success(
          "PIN verificado y guardado",
          `Recepción/entrega validada para la orden #${pinOrder.id_service}.`
        );
        router.refresh();
        window.setTimeout(() => {
          setPinOrder(null);
          setPinInput("");
          setPinStatus("idle");
          setPinErrorMsg("");
        }, 850);
      } else {
        setPinStatus("error");
        setPinErrorMsg(
          data.error || "El PIN ingresado no coincide con el código de esta orden."
        );
        toast.error(
          "PIN incorrecto",
          data.error || "Pide al cliente los 4 dígitos mostrados en su portal."
        );
      }
    } catch {
      setPinStatus("error");
      setPinErrorMsg("No se pudo conectar para validar el PIN. Intenta de nuevo.");
      toast.error("Error de conexión", "No se pudo validar el PIN en este momento.");
    } finally {
      setVerifyingPin(false);
    }
  };

  const executeStatusTransition = async (
    idServicio: number,
    nuevoEstado: string,
    extra?: {
      costo?: string;
      detalles?: string;
      costoRefacciones?: string;
      costoManoObra?: string;
    }
  ) => {
    if (submittingOrderId !== null) return;
    setSubmittingOrderId(idServicio);
    try {
      const fd = new FormData();
      fd.set("id_servicio", String(idServicio));
      fd.set("nuevo_estado", nuevoEstado);
      if (extra?.costo !== undefined) fd.set("costo", extra.costo);
      if (extra?.detalles !== undefined) fd.set("detalles", extra.detalles);
      if (extra?.costoRefacciones !== undefined) {
        fd.set("costo_refacciones", extra.costoRefacciones);
      }
      if (extra?.costoManoObra !== undefined) {
        fd.set("costo_mano_obra", extra.costoManoObra);
      }

      const result = await actualizarEstado(fd);
      if (result.ok) {
        toast.success("Estado actualizado", result.message);
        await pollOrders();
        router.refresh();
      } else {
        toast.error("No se pudo actualizar", result.message);
      }
    } catch {
      toast.error(
        "Error al actualizar la orden",
        "Verifica tu conexión e intenta nuevamente."
      );
    } finally {
      setSubmittingOrderId(null);
      setConfirmFinalizeOrder(null);
    }
  };

  const handleQuoteSubmit = async (
    e: React.FormEvent<HTMLFormElement>,
    idServicio: number
  ) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const detalles = String(formData.get("detalles") || "").trim();
    const refaccionesNum = parseFloat(String(formData.get("costo_refacciones") || "0")) || 0;
    const manoObraNum = parseFloat(String(formData.get("costo_mano_obra") || "0")) || 0;
    const total = Number((refaccionesNum + manoObraNum).toFixed(2));
    if (total <= 0) {
      toast.error(
        "Monto requerido",
        "Ingresa un importe mayor a $0 entre Refacciones y Mano de obra."
      );
      return;
    }
    await executeStatusTransition(idServicio, "ESPERANDO COTIZACIÓN", {
      detalles,
      costo: String(total),
      costoRefacciones: String(refaccionesNum),
      costoManoObra: String(manoObraNum),
    });
  };

  const orbTheme = mounted && isDarkTheme(resolvedTheme) ? "dark" : "light";

  const isClosed = (estado: string) =>
    estado === "FINALIZADO" || estado === "CANCELADO" || estado === "COMPLETADO";

  const activas = servicios.filter((s) => !isClosed(s.estadoActual)).length;
  const esperando = servicios.filter(
    (s) => s.estadoActual === "ESPERANDO COTIZACIÓN"
  ).length;
  const listasParaIniciar = servicios.filter(
    (s) => s.estadoActual === "COTIZACIÓN ACEPTADA"
  ).length;
  const cerradas = servicios.filter((s) => isClosed(s.estadoActual)).length;

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const source = filter === "QUEUE" ? colaTaller : servicios;
    const list = source.filter((s) => {
      if (filter === "ACTIVE" && isClosed(s.estadoActual)) return false;
      if (filter === "WAITING" && s.estadoActual !== "ESPERANDO COTIZACIÓN") return false;
      if (filter === "DONE" && !isClosed(s.estadoActual)) return false;
      if (modalityFilter !== "ALL" && (s.modalidad || "DOMICILIO") !== modalityFilter) {
        return false;
      }
      if (q) {
        const haystack = [
          `#${s.id_service}`,
          String(s.id_service),
          s.marca,
          s.modelo,
          s.clienteNombre,
          s.problema,
          s.codigoQrEquipo || "",
          s.direccion,
        ]
          .join(" ")
          .toLowerCase();
        return haystack.includes(q);
      }
      return true;
    });

    // Prioridad operativa: Cotizaciones aprobadas y garantías arriba
    return [...list].sort((a, b) => {
      const rank = (s: TecnicoOrderItem) => {
        if (s.estadoActual === "COTIZACIÓN ACEPTADA") return 0;
        if (s.esGarantia && !isClosed(s.estadoActual)) return 1;
        if (s.estadoActual === "REPARANDO") return 2;
        if (!isClosed(s.estadoActual)) return 3;
        return 4;
      };
      return rank(a) - rank(b);
    });
  }, [servicios, colaTaller, filter, modalityFilter, searchQuery]);

  const tabs: { id: TechFilter; label: string; count: number }[] = [
    { id: "ALL", label: "Mis órdenes", count: servicios.length },
    { id: "ACTIVE", label: "En curso", count: activas },
    { id: "QUEUE", label: "Cola del taller", count: colaTaller.length },
    { id: "WAITING", label: "Esperando cliente", count: esperando },
    { id: "DONE", label: "Cerradas", count: cerradas },
  ];

  return (
    <div className="space-y-6">
      {/* Header + Buscador QR rápido + Switch de Disponibilidad en Turno */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-primary">
            Terminal de Especialista {tallerNombre ? `· ${tallerNombre}` : ""}
          </p>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-foreground mt-1">
            Ruta de Servicios Asignados
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Gestiona diagnósticos, toma órdenes abiertas de tu sucursal, mide tiempos de banco y entrega con PIN/QR.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button
            type="button"
            variant="outline"
            onClick={() => setQrModalOpen(true)}
            className="h-11 px-3.5 rounded-xl border-border bg-card hover:bg-muted text-xs font-semibold cursor-pointer"
          >
            <ScanLine className="w-4 h-4 mr-1.5 text-primary" aria-hidden="true" />
            Buscar QR / Folio
          </Button>

          <button
            type="button"
            role="switch"
            aria-checked={disponible}
            disabled={togglingShift}
            onClick={handleToggleDisponible}
            className={cn(
              "inline-flex items-center gap-2.5 h-11 px-4 rounded-xl border text-xs font-semibold transition-all cursor-pointer w-fit shrink-0",
              disponible
                ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-500/15"
                : "border-amber-500/35 bg-amber-500/10 text-amber-700 dark:text-amber-400 hover:bg-amber-500/15"
            )}
          >
            <Radio
              className={cn("w-4 h-4", disponible && "animate-pulse")}
              aria-hidden="true"
            />
            <span>{disponible ? "En turno · Disponible" : "Fuera de turno · Ocupado"}</span>
            <span
              aria-hidden="true"
              className={cn(
                "ml-1 inline-flex h-5 w-9 items-center rounded-full p-0.5 transition-colors",
                disponible ? "bg-emerald-600 justify-end" : "bg-muted-foreground/40 justify-start"
              )}
            >
              <span className="size-4 rounded-full bg-white shadow-xs" />
            </span>
          </button>
        </div>
      </div>

      {/* Barra de contexto de sucursal + acceso rápido a Cola Abierta del Taller */}
      {tallerNombre && (
        <div className="rounded-2xl border border-border bg-card p-3.5 sm:p-4 flex flex-col md:flex-row md:items-center justify-between gap-3 shadow-2xs">
          <div className="flex flex-wrap items-center gap-2.5 text-xs">
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/25 px-2.5 py-1 font-semibold text-emerald-700 dark:text-emerald-300">
              <Store className="w-3.5 h-3.5" aria-hidden="true" />
              {tallerNombre}
            </span>
            {tallerHorario && (
              <span className="text-muted-foreground hidden sm:inline">
                {tallerHorario}
              </span>
            )}
            {colaTaller.length > 0 && (
              <button
                type="button"
                onClick={() => setFilter("QUEUE")}
                className="inline-flex items-center gap-1.5 rounded-lg bg-primary/12 border border-primary/30 px-2.5 py-1 font-semibold text-primary hover:bg-primary/20 transition-colors cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                {colaTaller.length}{" "}
                {colaTaller.length === 1
                  ? "orden libre en cola del taller"
                  : "órdenes libres en cola del taller"}
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <Link
              href="/tecnico/agenda"
              className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background hover:bg-muted px-3 py-1.5 font-semibold text-foreground transition-colors"
            >
              <CalendarClock className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
              Agenda del día
            </Link>
            <Link
              href="/tecnico/refacciones"
              className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background hover:bg-muted px-3 py-1.5 font-semibold text-foreground transition-colors"
            >
              <Package className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
              Stock refacciones
            </Link>
          </div>
        </div>
      )}

      {/* KPIs */}
      <section aria-labelledby="tecnico-kpi-heading">
        <h2 id="tecnico-kpi-heading" className="sr-only">
          Resumen operativo del técnico
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <KpiMetricCard
            label="Órdenes activas"
            value={String(activas)}
            delta={listasParaIniciar > 0 ? `${listasParaIniciar} aprobada${listasParaIniciar > 1 ? "s" : ""}` : undefined}
            subtitle="Pendientes de diagnóstico o reparación"
            positive
          />
          <KpiMetricCard
            label="Esperando autorización"
            value={String(esperando)}
            delta={esperando > 0 ? "En revisión" : "Sin espera"}
            positive={esperando === 0}
            subtitle="Cotizaciones enviadas al cliente"
          />
          <KpiMetricCard
            label="Servicios cerrados"
            value={String(cerradas)}
            subtitle="Equipos finalizados y entregados"
            positive
          />
        </div>
      </section>

      {/* Barra de Búsqueda + Filtros de Estado y Modalidad */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Filtrar órdenes asignadas"
          className="flex flex-wrap items-center gap-1.5 rounded-xl bg-muted/70 p-1 w-fit"
        >
          {tabs.map((tab) => {
            const active = filter === tab.id;
            return (
              <button
                key={tab.id}
                id={`tech-tab-${tab.id}`}
                role="tab"
                type="button"
                aria-selected={active}
                aria-controls="tech-orders-panel"
                onClick={() => setFilter(tab.id)}
                className={cn(
                  "relative h-11 sm:h-9 px-3.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer inline-flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50",
                  active
                    ? "text-foreground"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                {active && (
                  <motion.span
                    layoutId="tecnico-orders-filter-pill"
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

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
          <label className="relative flex-1 sm:w-64">
            <span className="sr-only">Buscar órdenes por folio, cliente o dispositivo</span>
            <Search
              className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar #folio, cliente o equipo..."
              className="w-full h-11 sm:h-10 rounded-xl border border-input bg-card pl-9 pr-3 text-xs text-foreground placeholder:text-muted-foreground outline-none focus:border-primary"
            />
          </label>

          <select
            aria-label="Filtrar por modalidad"
            value={modalityFilter}
            onChange={(e) => setModalityFilter(e.target.value as ModalityFilter)}
            className="h-11 sm:h-10 rounded-xl border border-input bg-card px-3 text-xs font-medium text-foreground outline-none focus:border-primary"
          >
            <option value="ALL">Todas las modalidades</option>
            <option value="DOMICILIO">Visita a domicilio</option>
            <option value="TALLER">Entrega en taller</option>
            <option value="ENVIO">Envío paquetería</option>
          </select>
        </div>
      </div>

      {/* Lista de Órdenes */}
      <div
        id="tech-orders-panel"
        role="tabpanel"
        aria-labelledby={`tech-tab-${filter}`}
        className="space-y-4"
      >
        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-border bg-card py-16 text-center px-6 space-y-2">
            <Clock className="w-10 h-10 text-muted-foreground/50 mx-auto" aria-hidden="true" />
            <p className="text-base font-semibold text-foreground">Zona despejada</p>
            <p className="text-xs text-muted-foreground">
              No hay órdenes que coincidan con el filtro o búsqueda actual.
            </p>
            {(filter !== "ALL" || modalityFilter !== "ALL" || searchQuery) && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setFilter("ALL");
                  setModalityFilter("ALL");
                  setSearchQuery("");
                }}
                className="mt-2 h-9 rounded-xl text-xs"
              >
                Limpiar filtros
              </Button>
            )}
          </div>
        ) : (
          filtered.map((servicio) => {
            const cerrado = isClosed(servicio.estadoActual);
            const DeviceIcon = getDeviceIcon(servicio.tipoEquipo);
            const mod = getModalityInfo(servicio.modalidad);
            const ModIcon = mod.icon;
            const stageIdx = getStageIdx(servicio.estadoActual);

            return (
              <article
                key={servicio.id_service}
                className={cn(
                  "rounded-2xl border border-border bg-card shadow-2xs overflow-hidden transition-colors",
                  cerrado ? "opacity-80" : "hover:border-primary/40"
                )}
              >
                <div className="p-5 md:p-6 space-y-4">
                  {/* Encabezado de tarjeta */}
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="flex items-start gap-3.5 min-w-0">
                      <div className="size-11 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0 mt-0.5">
                        <DeviceIcon className="w-5 h-5" aria-hidden="true" />
                      </div>
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-mono text-[11px] font-semibold text-muted-foreground">
                            ORDEN #{servicio.id_service}
                          </span>
                          <span
                            className={cn(
                              "inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-semibold",
                              mod.cls
                            )}
                          >
                            <ModIcon className="w-3 h-3" aria-hidden="true" />
                            {mod.label}
                          </span>
                          {servicio.esGarantia && (
                            <span className="inline-flex items-center gap-1 rounded-md border border-emerald-500/35 bg-emerald-500/12 px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-emerald-700 dark:text-emerald-300">
                              <ShieldAlert className="w-3 h-3" aria-hidden="true" />
                              Garantía $0
                            </span>
                          )}
                          {servicio.codigoQrEquipo && (
                            <Link
                              href={buildVerificationPath(servicio.codigoQrEquipo)}
                              className="inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[30px] rounded-lg border border-primary/25 bg-primary/8 hover:bg-primary/15 px-2.5 py-1 font-mono text-[11px] font-semibold text-primary transition-colors"
                              title="Abrir ficha QR única del equipo"
                            >
                              <QrCode className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                              {servicio.codigoQrEquipo}
                            </Link>
                          )}
                        </div>
                        <h2 className="text-lg font-bold text-foreground leading-tight">
                          <Link
                            href={`/tecnico/servicio/${servicio.id_service}`}
                            className="hover:text-primary transition-colors"
                          >
                            {servicio.marca}{" "}
                            <span className="font-normal text-muted-foreground">
                              {servicio.modelo}
                            </span>
                          </Link>
                        </h2>
                      </div>
                    </div>

                    <div className="flex flex-wrap sm:flex-col items-start sm:items-end gap-1.5 shrink-0">
                      <Badge
                        variant="outline"
                        className={cn(
                          "font-mono text-[10px] font-semibold uppercase tracking-wider px-2.5 py-1 rounded-md w-fit",
                          getBadgeStyle(servicio.estadoActual)
                        )}
                      >
                        {servicio.estadoActual}
                      </Badge>
                      {servicio.costoTotal > 0 && (
                        <span className="font-mono text-xs font-bold text-foreground tabular-nums">
                          ${servicio.costoTotal.toLocaleString("es-MX", { minimumFractionDigits: 2 })} MXN
                          {servicio.pagado && (
                            <span className="ml-1.5 text-[10px] text-emerald-600 dark:text-emerald-400">
                              · Pagado
                            </span>
                          )}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Stepper compacto de 5 etapas */}
                  {servicio.estadoActual !== "CANCELADO" && (
                    <div
                      aria-label="Progreso de reparación"
                      className="grid grid-cols-5 gap-1.5"
                    >
                      {MINI_STAGES.map((label, idx) => {
                        const done = idx < stageIdx || servicio.estadoActual === "FINALIZADO";
                        const current = idx === stageIdx && servicio.estadoActual !== "FINALIZADO";
                        return (
                          <div key={label} className="space-y-1">
                            <div
                              className={cn(
                                "h-1 rounded-full",
                                done
                                  ? "bg-emerald-500"
                                  : current
                                    ? "bg-primary"
                                    : "bg-muted"
                              )}
                            />
                            <span
                              className={cn(
                                "block text-[10px] truncate",
                                current
                                  ? "font-bold text-primary"
                                  : done
                                    ? "text-foreground/80"
                                    : "text-muted-foreground"
                              )}
                            >
                              {label}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Contexto del cliente: dirección/cita + falla + evidencias/checklist */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                    <div className="flex flex-col justify-between gap-3 rounded-xl border border-border bg-muted/40 p-4">
                      <div className="flex items-start gap-3">
                        <MapPin className="w-4 h-4 text-primary shrink-0 mt-0.5" aria-hidden="true" />
                        <div className="min-w-0 space-y-0.5">
                          <p className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                            Cliente y logística
                          </p>
                          <p className="text-sm font-semibold text-foreground">
                            {servicio.clienteNombre}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {servicio.direccion}
                          </p>
                          {servicio.citaFecha && (
                            <p className="inline-flex items-center gap-1 text-xs font-medium text-primary pt-1">
                              <CalendarClock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                              Cita: {servicio.citaFecha}
                              {servicio.citaHora ? ` · ${servicio.citaHora} h` : ""}
                            </p>
                          )}
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-border/70">
                        {servicio.modalidad !== "TALLER" && (
                          <a
                            href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(
                              servicio.coordenadasGps || servicio.direccion
                            )}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[36px] px-3 rounded-lg border border-border bg-card hover:bg-muted text-xs font-semibold text-foreground transition-colors"
                          >
                            <Navigation className="w-3.5 h-3.5 text-primary shrink-0" aria-hidden="true" />
                            Abrir ruta GPS
                          </a>
                        )}
                        {servicio.telefonoCliente && (
                          <a
                            href={`tel:${servicio.telefonoCliente.replace(/\s+/g, "")}`}
                            className="inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[36px] px-3 rounded-lg border border-border bg-card hover:bg-muted text-xs font-semibold text-foreground transition-colors"
                          >
                            <Phone className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden="true" />
                            Llamar ({servicio.telefonoCliente})
                          </a>
                        )}
                        {!cerrado && servicio.tienePin && (
                          isPinVerified(servicio) ? (
                            <span className="inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[36px] px-3 rounded-lg border border-emerald-500/30 bg-emerald-500/10 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                              <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                              PIN verificado
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setPinOrder(servicio);
                                setPinInput("");
                                setPinStatus("idle");
                                setPinErrorMsg("");
                              }}
                              className="inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[36px] px-3 rounded-lg border border-primary/30 bg-primary/8 hover:bg-primary/15 text-xs font-semibold text-primary transition-colors cursor-pointer"
                            >
                              <KeyRound className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                              Validar PIN cliente
                            </button>
                          )
                        )}
                      </div>
                    </div>

                    <div className="flex flex-col justify-between gap-3 rounded-xl border border-amber-500/20 bg-amber-500/5 p-4">
                      <div className="flex items-start gap-3">
                        <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />
                        <div className="min-w-0">
                          <p className="font-mono text-[11px] uppercase tracking-wider text-amber-700 dark:text-amber-400">
                            Falla reportada
                          </p>
                          <p className="text-sm font-medium text-foreground mt-0.5">
                            &ldquo;{servicio.problema}&rdquo;
                          </p>
                        </div>
                      </div>

                      {/* Chips de contexto cliente: fotos + accesorios */}
                      <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-amber-500/15 text-[11px]">
                        <span className="inline-flex items-center gap-1 rounded-md border border-border bg-card px-2 py-0.5 text-muted-foreground">
                          <Camera className="w-3 h-3 text-primary" aria-hidden="true" />
                          {servicio.evidenciasCount || 0}{" "}
                          {(servicio.evidenciasCount || 0) === 1 ? "evidencia" : "evidencias"}
                        </span>
                        {servicio.checklistRecepcion && (
                          <span className="inline-flex items-center gap-1 rounded-md border border-border bg-card px-2 py-0.5 text-muted-foreground">
                            <ClipboardCheck className="w-3 h-3 text-emerald-600" aria-hidden="true" />
                            {[
                              servicio.checklistRecepcion.incluye_cargador && "Cargador",
                              servicio.checklistRecepcion.incluye_funda && "Funda",
                            ]
                              .filter(Boolean)
                              .join(" + ") || "Solo equipo"}
                          </span>
                        )}
                        {servicio.etaEstimada && (
                          <span className="inline-flex items-center gap-1 rounded-md border border-border bg-card px-2 py-0.5 text-muted-foreground truncate max-w-[200px]">
                            <Clock className="w-3 h-3 text-primary shrink-0" aria-hidden="true" />
                            <span className="truncate">{servicio.etaEstimada}</span>
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Zona de Acciones del Flujo */}
                <div className="px-5 py-4 md:px-6 bg-muted/40 border-t border-border flex flex-col md:flex-row gap-2.5 items-stretch md:items-center">
                  {filter === "QUEUE" ? (
                    <div className="flex-1 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <p className="text-xs text-muted-foreground">
                        Orden abierta en <strong className="text-foreground">{tallerNombre}</strong> sin especialista asignado. Tómala para iniciar diagnóstico.
                      </p>
                      <Button
                        type="button"
                        disabled={claimingOrderId !== null}
                        onClick={() => handleClaimOrder(servicio)}
                        className="h-11 px-5 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-semibold uppercase tracking-wider cursor-pointer shrink-0"
                      >
                        {claimingOrderId === servicio.id_service ? (
                          <>
                            <Loader2 className="w-4 h-4 mr-1.5 animate-spin" aria-hidden="true" />
                            Asignando...
                          </>
                        ) : (
                          <>
                            <UserPlus className="w-4 h-4 mr-1.5" aria-hidden="true" />
                            Tomar esta orden
                          </>
                        )}
                      </Button>
                    </div>
                  ) : (
                    <>
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0">
                    <Button
                      asChild
                      variant="outline"
                      className="h-11 sm:h-10 rounded-xl text-xs font-semibold border-primary/30 text-primary hover:bg-primary/10"
                    >
                      <Link href={`/tecnico/servicio/${servicio.id_service}`}>
                        Expediente completo
                        <ArrowUpRight className="w-3.5 h-3.5 ml-1" aria-hidden="true" />
                      </Link>
                    </Button>
                    <ChatDrawerToggle
                      idServicio={servicio.id_service}
                      remitenteTipo="TECNICO"
                      nombreContraparte={servicio.clienteNombre}
                    />
                  </div>

                  <div className="flex-1 flex flex-col gap-3">
                    {(servicio.estadoActual === "TÉCNICO ASIGNADO" ||
                      servicio.estadoActual === "ASIGNADO" ||
                      servicio.estadoActual === "PENDIENTE" ||
                      servicio.estadoActual === "RECIBIDO") && (
                      servicio.modalidad === "TALLER" ? (
                        <Button
                          type="button"
                          disabled={submittingOrderId !== null}
                          onClick={() =>
                            executeStatusTransition(
                              servicio.id_service,
                              "REALIZANDO COTIZACIÓN"
                            )
                          }
                          className="w-full h-11 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground font-semibold text-xs uppercase tracking-wider cursor-pointer"
                        >
                          {submittingOrderId === servicio.id_service ? (
                            <>
                              <Loader2 className="w-4 h-4 mr-2 animate-spin" aria-hidden="true" />
                              Actualizando...
                            </>
                          ) : (
                            <>
                              <FileEdit className="w-4 h-4 mr-2" aria-hidden="true" />
                              Iniciar diagnóstico en taller
                            </>
                          )}
                        </Button>
                      ) : (
                        <Button
                          type="button"
                          disabled={submittingOrderId !== null}
                          onClick={() =>
                            executeStatusTransition(servicio.id_service, "EN CAMINO")
                          }
                          className="w-full h-11 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground font-semibold text-xs uppercase tracking-wider cursor-pointer"
                        >
                          {submittingOrderId === servicio.id_service ? (
                            <>
                              <Loader2 className="w-4 h-4 mr-2 animate-spin" aria-hidden="true" />
                              Actualizando...
                            </>
                          ) : (
                            <>
                              <Car className="w-4 h-4 mr-2" aria-hidden="true" />
                              Marcar en camino
                            </>
                          )}
                        </Button>
                      )
                    )}

                    {servicio.estadoActual === "EN CAMINO" && (
                      <Button
                        type="button"
                        disabled={submittingOrderId !== null}
                        onClick={() =>
                          executeStatusTransition(
                            servicio.id_service,
                            "REALIZANDO COTIZACIÓN"
                          )
                        }
                        className="w-full h-11 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground font-semibold text-xs uppercase tracking-wider cursor-pointer"
                      >
                        {submittingOrderId === servicio.id_service ? (
                          <>
                            <Loader2 className="w-4 h-4 mr-2 animate-spin" aria-hidden="true" />
                            Actualizando...
                          </>
                        ) : (
                          <>
                            <FileEdit className="w-4 h-4 mr-2" aria-hidden="true" />
                            Iniciar diagnóstico y cotización
                          </>
                        )}
                      </Button>
                    )}

                    {servicio.estadoActual === "REALIZANDO COTIZACIÓN" && (
                      <form
                        onSubmit={(e) => handleQuoteSubmit(e, servicio.id_service)}
                        className="rounded-xl border border-border bg-card p-4 space-y-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <Receipt className="w-4 h-4 text-primary" aria-hidden="true" />
                            <h3 className="text-sm font-bold text-foreground">
                              Cotización rápida
                            </h3>
                          </div>
                          <Link
                            href={`/tecnico/servicio/${servicio.id_service}`}
                            className="text-xs font-semibold text-primary hover:underline"
                          >
                            Usar cotizador desglosado y fotos →
                          </Link>
                        </div>

                        <div className="space-y-1.5">
                          <label
                            htmlFor={`diag-${servicio.id_service}`}
                            className="text-xs font-semibold text-muted-foreground"
                          >
                            Diagnóstico y piezas requeridas *
                          </label>
                          <textarea
                            id={`diag-${servicio.id_service}`}
                            name="detalles"
                            required
                            minLength={5}
                            placeholder="Ej. Cambio de módulo LCD y limpieza térmica..."
                            className="w-full p-3 rounded-xl border border-input bg-background text-sm text-foreground outline-none focus:border-primary min-h-[76px] resize-none"
                          />
                        </div>

                        {tallerRefacciones.length > 0 && (
                          <div className="space-y-1.5">
                            <label
                              htmlFor={`inv-${servicio.id_service}`}
                              className="text-xs font-semibold text-muted-foreground"
                            >
                              Pieza del inventario del taller (suma automática a Refacciones)
                            </label>
                            <select
                              id={`inv-${servicio.id_service}`}
                              defaultValue=""
                              onChange={(e) => {
                                const ref = tallerRefacciones.find(
                                  (r) => String(r.id_refaccion) === e.target.value
                                );
                                if (!ref) return;
                                const refInput = document.getElementById(
                                  `ref-${servicio.id_service}`
                                ) as HTMLInputElement | null;
                                if (refInput) {
                                  const prevVal = parseFloat(refInput.value) || 0;
                                  refInput.value = String(
                                    Number((prevVal + Number(ref.precio_sugerido || 0)).toFixed(2))
                                  );
                                }
                                const diagInput = document.getElementById(
                                  `diag-${servicio.id_service}`
                                ) as HTMLTextAreaElement | null;
                                if (diagInput && !diagInput.value.includes(ref.nombre)) {
                                  diagInput.value = diagInput.value.trim()
                                    ? `${diagInput.value.trim()} · Pieza: ${ref.nombre} (${ref.sku})`
                                    : `Reemplazo con ${ref.nombre} (${ref.sku})`;
                                }
                                toast.success(
                                  "Pieza sumada",
                                  `${ref.nombre} (+$${Number(ref.precio_sugerido).toLocaleString("es-MX")} MXN)`
                                );
                              }}
                              className="w-full h-10 px-3 rounded-xl border border-input bg-background text-xs text-foreground outline-none focus:border-primary"
                            >
                              <option value="">Elegir refacción disponible...</option>
                              {tallerRefacciones
                                .filter((r) => r.stock > 0)
                                .map((r) => (
                                  <option key={r.id_refaccion} value={String(r.id_refaccion)}>
                                    {r.nombre} ({r.sku}) · Disp: {r.stock} u. · $
                                    {Number(r.precio_sugerido || 0).toLocaleString("es-MX")} MXN
                                  </option>
                                ))}
                            </select>
                          </div>
                        )}

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                          <div className="space-y-1.5">
                            <label
                              htmlFor={`ref-${servicio.id_service}`}
                              className="text-xs font-semibold text-muted-foreground"
                            >
                              Refacciones (MXN)
                            </label>
                            <input
                              id={`ref-${servicio.id_service}`}
                              type="number"
                              name="costo_refacciones"
                              min="0"
                              max="200000"
                              step="0.01"
                              defaultValue="0"
                              placeholder="0.00"
                              className="w-full h-11 px-3.5 rounded-xl border border-input bg-background text-sm font-semibold tabular-nums text-foreground outline-none focus:border-primary"
                            />
                          </div>
                          <div className="space-y-1.5">
                            <label
                              htmlFor={`mo-${servicio.id_service}`}
                              className="text-xs font-semibold text-muted-foreground"
                            >
                              Mano de obra (MXN)
                            </label>
                            <input
                              id={`mo-${servicio.id_service}`}
                              type="number"
                              name="costo_mano_obra"
                              min="0"
                              max="200000"
                              step="0.01"
                              defaultValue="0"
                              placeholder="0.00"
                              className="w-full h-11 px-3.5 rounded-xl border border-input bg-background text-sm font-semibold tabular-nums text-foreground outline-none focus:border-primary"
                            />
                          </div>
                          <Button
                            type="submit"
                            disabled={submittingOrderId !== null}
                            className="h-11 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-semibold text-xs uppercase tracking-wider cursor-pointer"
                          >
                            {submittingOrderId === servicio.id_service ? (
                              <>
                                <Loader2 className="w-4 h-4 mr-1.5 animate-spin" aria-hidden="true" />
                                Enviando...
                              </>
                            ) : (
                              <>
                                <Clock className="w-4 h-4 mr-1.5" aria-hidden="true" />
                                Enviar al cliente
                              </>
                            )}
                          </Button>
                        </div>
                      </form>
                    )}

                    {servicio.estadoActual === "ESPERANDO COTIZACIÓN" && (
                      <div className="flex flex-col sm:flex-row gap-2">
                        <div
                          role="status"
                          className="flex-1 h-11 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 flex items-center justify-center gap-2.5 text-amber-800 dark:text-amber-300 text-xs font-semibold uppercase tracking-wider"
                        >
                          <ThinkingOrb
                            state="breathing"
                            size={20}
                            theme={orbTheme}
                            aria-hidden="true"
                          />
                          <span>Esperando autorización del cliente...</span>
                        </div>
                        <Button asChild variant="outline" className="h-11 rounded-xl text-xs font-semibold">
                          <Link href={`/tecnico/servicio/${servicio.id_service}`}>
                            Editar presupuesto
                          </Link>
                        </Button>
                      </div>
                    )}

                    {servicio.estadoActual === "COTIZACIÓN ACEPTADA" && (
                      <Button
                        type="button"
                        disabled={submittingOrderId !== null}
                        onClick={() =>
                          executeStatusTransition(servicio.id_service, "REPARANDO")
                        }
                        className="w-full h-11 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground font-semibold text-xs uppercase tracking-wider cursor-pointer"
                      >
                        {submittingOrderId === servicio.id_service ? (
                          <>
                            <Loader2 className="w-4 h-4 mr-2 animate-spin" aria-hidden="true" />
                            Actualizando...
                          </>
                        ) : (
                          <>
                            <Wrench className="w-4 h-4 mr-2" aria-hidden="true" />
                            Cliente autorizó — Iniciar reparación
                          </>
                        )}
                      </Button>
                    )}

                    {servicio.estadoActual === "REPARANDO" && (
                      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                        {/* Cronómetro de banco persistente */}
                        <div className="inline-flex items-center justify-between gap-2 h-11 px-3 rounded-xl border border-border bg-card shrink-0">
                          <span className="inline-flex items-center gap-1.5 font-mono text-xs font-bold tabular-nums text-foreground">
                            <Timer
                              className={cn(
                                "w-3.5 h-3.5 text-primary",
                                benchTimers[servicio.id_service]?.runningSince && "animate-pulse"
                              )}
                              aria-hidden="true"
                            />
                            {formatTimerHms(getBenchElapsedSeconds(servicio.id_service))}
                          </span>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => updateBenchTimer(servicio.id_service, "TOGGLE")}
                              aria-label={
                                benchTimers[servicio.id_service]?.runningSince
                                  ? "Pausar cronómetro de banco"
                                  : "Iniciar cronómetro de banco"
                              }
                              className="size-7 rounded-lg bg-primary/12 text-primary hover:bg-primary/20 inline-flex items-center justify-center cursor-pointer transition-colors"
                            >
                              {benchTimers[servicio.id_service]?.runningSince ? (
                                <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                              ) : (
                                <Play className="w-3.5 h-3.5" aria-hidden="true" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => updateBenchTimer(servicio.id_service, "RESET")}
                              aria-label="Reiniciar cronómetro de banco"
                              className="size-7 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted inline-flex items-center justify-center cursor-pointer transition-colors"
                            >
                              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </div>

                        <Button
                          type="button"
                          disabled={
                            submittingOrderId !== null ||
                            (!servicio.pagado && !servicio.esGarantia)
                          }
                          onClick={() => setConfirmFinalizeOrder(servicio)}
                          className="flex-1 h-11 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-semibold text-xs uppercase tracking-wider cursor-pointer"
                        >
                          {submittingOrderId === servicio.id_service ? (
                            <>
                              <Loader2 className="w-4 h-4 mr-2 animate-spin" aria-hidden="true" />
                              Finalizando...
                            </>
                          ) : !servicio.pagado && !servicio.esGarantia ? (
                            <>
                              <AlertCircle className="w-4 h-4 mr-2" aria-hidden="true" />
                              Pago pendiente para entregar
                            </>
                          ) : (
                            <>
                              <CheckCircle2 className="w-4 h-4 mr-2" aria-hidden="true" />
                              Finalizar servicio
                            </>
                          )}
                        </Button>
                      </div>
                    )}

                    {cerrado && (
                      <div className="w-full h-11 rounded-xl border border-border bg-muted px-4 flex items-center justify-center gap-2 text-muted-foreground text-xs font-semibold uppercase tracking-wider">
                        {servicio.estadoActual === "CANCELADO" ? (
                          <Ban className="w-4 h-4" aria-hidden="true" />
                        ) : (
                          <CheckCircle2 className="w-4 h-4 text-emerald-500" aria-hidden="true" />
                        )}
                        Servicio {servicio.estadoActual}
                      </div>
                    )}
                  </div>
                    </>
                  )}
                </div>
              </article>
            );
          })
        )}
      </div>

      {/* Modal Escáner / Buscador Rápido de QR y Folios */}
      <Dialog open={qrModalOpen} onOpenChange={setQrModalOpen}>
        <DialogContent className="sm:max-w-[420px] rounded-2xl bg-card border-border">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-foreground flex items-center gap-2">
              <QrCode className="w-5 h-5 text-primary" aria-hidden="true" />
              Buscar equipo por QR o #folio
            </DialogTitle>
            <DialogDescription>
              Escanea o ingresa un código QR LinkFix (`LFX-EQ-...`, `LFX-ORD-...`) o el número de orden para abrir su ficha al instante.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleQrLookupSubmit} className="space-y-3.5 pt-1">
            <input
              type="text"
              autoFocus
              value={qrLookupInput}
              onChange={(e) => setQrLookupInput(e.target.value)}
              placeholder="Ej. 101 o LFX-EQ-0001-..."
              className="w-full h-11 rounded-xl border border-input bg-background px-3.5 font-mono text-sm text-foreground outline-none focus:border-primary"
            />
            {servicios.length > 0 && (
              <div className="space-y-1.5">
                <p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                  Accesos rápidos asignados
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {servicios.slice(0, 4).map((s) => (
                    <button
                      key={s.id_service}
                      type="button"
                      onClick={() => {
                        setQrModalOpen(false);
                        router.push(`/tecnico/servicio/${s.id_service}`);
                      }}
                      className="rounded-lg border border-border bg-muted/45 hover:border-primary/50 px-2.5 py-1 font-mono text-[11px] font-semibold text-foreground cursor-pointer transition-colors"
                    >
                      #{s.id_service} · {s.marca}
                    </button>
                  ))}
                </div>
              </div>
            )}
            <Button
              type="submit"
              disabled={!qrLookupInput.trim()}
              className="w-full h-11 rounded-xl bg-primary text-primary-foreground text-xs font-semibold cursor-pointer"
            >
              Abrir expediente / verificación
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal Validación de PIN de 4 dígitos */}
      <Dialog
        open={!!pinOrder}
        onOpenChange={(o) => {
          if (!o) {
            setPinOrder(null);
            setPinInput("");
            setPinStatus("idle");
            setPinErrorMsg("");
          }
        }}
      >
        <DialogContent className="sm:max-w-[380px] rounded-2xl bg-card border-border">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold text-foreground flex items-center gap-2">
              <KeyRound className="w-5 h-5 text-primary" aria-hidden="true" />
              Validar PIN · Orden #{pinOrder?.id_service}
            </DialogTitle>
            <DialogDescription>
              Solicita al cliente {pinOrder?.clienteNombre} los 4 dígitos de seguridad visibles en su portal LinkFix.
            </DialogDescription>
          </DialogHeader>
          {pinOrder && (
            <div className="space-y-4 pt-2">
              <OtpPinInput
                idPrefix="tech-pin"
                length={4}
                value={pinInput}
                onChange={(val) => {
                  setPinInput(val);
                  if (pinStatus !== "idle") setPinStatus("idle");
                }}
                status={pinStatus}
                ariaLabel="PIN de seguridad de 4 dígitos del cliente"
              />

              {pinStatus === "error" && (
                <p role="alert" className="text-center text-xs font-semibold text-destructive">
                  {pinErrorMsg || "El PIN ingresado no coincide con el código de esta orden."}
                </p>
              )}

              <Button
                type="button"
                disabled={pinInput.length < 4 || pinStatus === "success" || verifyingPin}
                onClick={handleVerifyPin}
                className="w-full h-11 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-semibold uppercase tracking-wider cursor-pointer"
              >
                {verifyingPin ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" aria-hidden="true" />
                    Verificando PIN...
                  </>
                ) : pinStatus === "success" ? (
                  "PIN Verificado ✓"
                ) : (
                  "Confirmar recepción / entrega"
                )}
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Confirmación obligatoria antes del cierre irreversible */}
      <ConfirmDialog
        open={!!confirmFinalizeOrder}
        onOpenChange={(open) => {
          if (!open && submittingOrderId === null) {
            setConfirmFinalizeOrder(null);
          }
        }}
        title={
          confirmFinalizeOrder
            ? `¿Finalizar la Orden #${confirmFinalizeOrder.id_service}?`
            : "¿Finalizar servicio?"
        }
        description={
          confirmFinalizeOrder
            ? !isPinVerified(confirmFinalizeOrder)
              ? `Aún no has validado el PIN de seguridad del cliente para ${confirmFinalizeOrder.marca} ${confirmFinalizeOrder.modelo}. Para subir fotos QA antes de cerrar, abre el Expediente completo.`
              : `Confirmas que ${confirmFinalizeOrder.marca} ${confirmFinalizeOrder.modelo} completó las pruebas QA y fue entregado a ${confirmFinalizeOrder.clienteNombre}. Esta acción cerrará la orden definitivamente.`
            : ""
        }
        confirmLabel="Sí, finalizar servicio"
        cancelLabel="Seguir reparando"
        variant="default"
        loading={
          confirmFinalizeOrder !== null &&
          submittingOrderId === confirmFinalizeOrder.id_service
        }
        onConfirm={() => {
          if (confirmFinalizeOrder) {
            executeStatusTransition(confirmFinalizeOrder.id_service, "FINALIZADO");
          }
        }}
      />
    </div>
  );
}
