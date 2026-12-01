"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { isDarkTheme } from "@/lib/themes";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { ThinkingOrb } from "thinking-orbs";
import {
  AlertCircle,
  ArrowLeft,
  Ban,
  CalendarPlus,
  Camera,
  Car,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  CreditCard,
  FileText,
  KeyRound,
  Laptop,
  Loader2,
  MapPin,
  MessageSquare,
  Pencil,
  Share2,
  ShieldCheck,
  Sparkles,
  Star,
  Store,
  Timer,
  Wrench,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import { useToast } from "@/components/ui/ToastProvider";
import ChatDrawerToggle from "@/components/ChatDrawerToggle";
import QuoteApprovalCard from "@/components/cliente/QuoteApprovalCard";
import OrderQrPass from "@/components/cliente/OrderQrPass";
import { BeforeAfterCard } from "@/components/ui/before-after-card";
import {
  OrderHistoryTimeline,
  OrderProgressStepper,
  resolveStepIndex,
} from "@/components/cliente/OrderStatusTimeline";
import { buildVerificationUrl } from "@/lib/qr-links";
import type { SerializedOrderLivePayload } from "@/lib/order-serializer";
import { cn } from "@/lib/utils";

export type OrderLiveSnapshot = SerializedOrderLivePayload;

function getHeaderBadgeStyle(estado: string): string {
  const st = (estado || "").trim().toUpperCase();
  if (st === "FINALIZADO" || st === "COMPLETADO") {
    return "bg-emerald-600 text-white border-emerald-600";
  }
  if (st === "CANCELADO") {
    return "bg-destructive text-destructive-foreground border-destructive";
  }
  if (st === "ESPERANDO COTIZACIÓN") {
    return "bg-amber-500 text-white border-amber-500";
  }
  if (st === "COTIZACIÓN ACEPTADA") {
    return "bg-teal-600 text-white border-teal-600";
  }
  return "bg-primary text-primary-foreground border-primary";
}

function downloadOrderIcs(order: OrderLiveSnapshot) {
  if (!order.citaFecha || !order.citaHora) return;
  const dtStart = `${order.citaFecha.replace(/-/g, "")}T${order.citaHora.replace(":", "")}00`;
  const [hStr, mStr] = order.citaHora.split(":");
  const endHour = String((parseInt(hStr || "11", 10) + 1) % 24).padStart(2, "0");
  const dtEnd = `${order.citaFecha.replace(/-/g, "")}T${endHour}${mStr || "00"}00`;

  const ics = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//LinkFix//OrdenCita//ES",
    "BEGIN:VEVENT",
    `UID:linkfix-order-${order.id_service}@linkfix.mx`,
    `DTSTART:${dtStart}`,
    `DTEND:${dtEnd}`,
    `SUMMARY:LinkFix Orden #${order.id_service} - ${order.marca} ${order.modelo}`,
    `DESCRIPTION:Modalidad: ${order.modalidad} | PIN de seguridad: ${order.pinSeguridad} | Sucursal: ${order.tallerNombre}`,
    `LOCATION:${order.direccionTexto}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");

  const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `linkfix-orden-${order.id_service}.ics`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export default function OrderLiveDetailClient({
  initialOrder,
}: {
  initialOrder: OrderLiveSnapshot;
}) {
  const router = useRouter();
  const toast = useToast();
  const prefersReduced = useReducedMotion();
  const { resolvedTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  const [order, setOrder] = useState<OrderLiveSnapshot>(initialOrder);
  const [selectedStepIdx, setSelectedStepIdx] = useState<number>(() =>
    Math.max(0, resolveStepIndex(initialOrder.estadoActual))
  );
  const [estrellas, setEstrellas] = useState("");
  const [hoveredStar, setHoveredStar] = useState<number>(0);
  const [comentario, setComentario] = useState("");
  const [savingReview, setSavingReview] = useState(false);

  // Pago integrado en la orden
  const [payOpen, setPayOpen] = useState(false);
  const [payMethod, setPayMethod] = useState<"Tarjeta" | "Transferencia" | "Efectivo">("Tarjeta");
  const [paying, setPaying] = useState(false);

  // Factura CFDI
  const [requestingCfdi, setRequestingCfdi] = useState(false);

  // Edición de dirección y cancelación temprana
  const [editAddrOpen, setEditAddrOpen] = useState(false);
  const [newAddress, setNewAddress] = useState(initialOrder.direccionTexto);
  const [newRef, setNewRef] = useState("");
  const [savingAddr, setSavingAddr] = useState(false);
  const [confirmEarlyCancel, setConfirmEarlyCancel] = useState(false);
  const [cancellingEarly, setCancellingEarly] = useState(false);

  // Compartir link público
  const [sharedCopied, setSharedCopied] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    const idx = resolveStepIndex(order.estadoActual);
    if (idx >= 0) setSelectedStepIdx(idx);
  }, [order.estadoActual]);

  const fetchLatestOrder = useCallback(async () => {
    try {
      const res = await fetch(`/api/servicios/${initialOrder.id_service}`, {
        cache: "no-store",
      });
      if (!res.ok) return;
      const fresh: OrderLiveSnapshot = await res.json();
      setOrder((prev) => {
        const changed =
          prev.estadoActual !== fresh.estadoActual ||
          prev.historial.length !== fresh.historial.length ||
          prev.mensajesCount !== fresh.mensajesCount ||
          prev.costoTotal !== fresh.costoTotal ||
          prev.pagado !== fresh.pagado ||
          prev.facturaSolicitada !== fresh.facturaSolicitada ||
          prev.direccionTexto !== fresh.direccionTexto ||
          Boolean(prev.resena) !== Boolean(fresh.resena) ||
          prev.resena?.respuestaTecnico !== fresh.resena?.respuestaTecnico;
        return changed ? fresh : prev;
      });
    } catch {
      // silencioso ante fallos transitorios
    }
  }, [initialOrder.id_service]);

  useEffect(() => {
    const interval = setInterval(() => {
      if (document.visibilityState === "visible") {
        fetchLatestOrder();
      }
    }, 3500);
    return () => clearInterval(interval);
  }, [fetchLatestOrder]);

  const handleShareStatus = async () => {
    const token = order.codigoQrOrden || String(order.id_service);
    const url = buildVerificationUrl(token, window.location.origin);
    try {
      await navigator.clipboard.writeText(url);
      setSharedCopied(true);
      toast.success(
        "Enlace público copiado",
        "Compártelo por WhatsApp para que cualquiera consulte el estado sin iniciar sesión."
      );
      window.setTimeout(() => setSharedCopied(false), 2400);
    } catch {
      toast.info("Enlace de verificación", url);
    }
  };

  const handleRespondQuote = async (
    decision: "COTIZACIÓN ACEPTADA" | "CANCELADO"
  ) => {
    try {
      const res = await fetch(`/api/servicios/${order.id_service}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nuevoEstado: decision }),
      });
      if (res.ok) {
        const updated: OrderLiveSnapshot = await res.json();
        setOrder(updated);
        window.dispatchEvent(new CustomEvent("linkfix:status-updated"));
        router.refresh();
        if (decision === "COTIZACIÓN ACEPTADA") {
          toast.success(
            "Cotización aprobada",
            "Notificamos al taller para iniciar la reparación."
          );
        } else {
          toast.info("Orden cancelada", "Rechazaste el presupuesto sin costo de reparación.");
        }
      } else {
        const err = await res.json().catch(() => ({}));
        toast.error("No se pudo actualizar la orden", err.error || "Intenta de nuevo.");
      }
    } catch {
      toast.error("Error de conexión", "No pudimos comunicarnos con el servidor.");
    }
  };

  const handleInlinePayment = async () => {
    setPaying(true);
    try {
      const res = await fetch(`/api/servicios/${order.id_service}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "PAGAR", metodo_pago: payMethod }),
      });
      if (res.ok) {
        const updated: OrderLiveSnapshot = await res.json();
        setOrder(updated);
        setPayOpen(false);
        window.dispatchEvent(new CustomEvent("linkfix:status-updated"));
        router.refresh();
        toast.success(
          "Pago confirmado",
          `Orden #${order.id_service} liquidada vía ${payMethod}.`
        );
      } else {
        const err = await res.json().catch(() => ({}));
        toast.error("Error en pago", err.error || "No se pudo registrar el pago.");
      }
    } catch {
      toast.error("Error de conexión", "Intenta confirmar el pago nuevamente.");
    } finally {
      setPaying(false);
    }
  };

  const handleRequestCfdi = async () => {
    if (!order.datosFiscalesCliente) {
      toast.info(
        "Configura tus datos fiscales",
        "Agrega tu RFC y régimen fiscal en Mi Cuenta para timbrar facturas CFDI."
      );
      router.push("/cliente/perfil?tab=fiscal");
      return;
    }
    setRequestingCfdi(true);
    try {
      const res = await fetch(`/api/servicios/${order.id_service}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "SOLICITAR_FACTURA" }),
      });
      if (res.ok) {
        const updated: OrderLiveSnapshot = await res.json();
        setOrder(updated);
        router.refresh();
        toast.success(
          "Factura CFDI timbrada",
          `Folio ${updated.facturaFolio} listo para descarga en Pagos y Facturas.`
        );
      } else {
        const err = await res.json().catch(() => ({}));
        toast.error("No se pudo facturar", err.error || "Revisa tus datos fiscales.");
      }
    } catch {
      toast.error("Error de conexión", "No pudimos generar tu factura CFDI.");
    } finally {
      setRequestingCfdi(false);
    }
  };

  const handleSaveAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newAddress.trim().length < 5) return;
    setSavingAddr(true);
    try {
      const res = await fetch(`/api/servicios/${order.id_service}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "ACTUALIZAR_DIRECCION",
          direccion_texto: newAddress.trim(),
          referencia: newRef.trim() || undefined,
        }),
      });
      if (res.ok) {
        const updated: OrderLiveSnapshot = await res.json();
        setOrder(updated);
        setEditAddrOpen(false);
        router.refresh();
        toast.success("Dirección actualizada", "El taller y técnico ya ven la nueva ubicación.");
      } else {
        const err = await res.json().catch(() => ({}));
        toast.error("No se pudo actualizar", err.error || "Verifica el estado de la orden.");
      }
    } catch {
      toast.error("Error de conexión", "Intenta de nuevo en unos segundos.");
    } finally {
      setSavingAddr(false);
    }
  };

  const handleEarlyCancel = async () => {
    setCancellingEarly(true);
    try {
      const res = await fetch(`/api/servicios/${order.id_service}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nuevoEstado: "CANCELADO",
          nota: "Orden cancelada oportunamente por el cliente antes de diagnóstico.",
        }),
      });
      if (res.ok) {
        const updated: OrderLiveSnapshot = await res.json();
        setOrder(updated);
        setConfirmEarlyCancel(false);
        window.dispatchEvent(new CustomEvent("linkfix:status-updated"));
        router.refresh();
        toast.info("Orden cancelada", `Cancelaste la solicitud #${order.id_service} sin costo.`);
      } else {
        toast.error("No se pudo cancelar", "Intenta de nuevo más tarde.");
      }
    } catch {
      toast.error("Error de conexión", "No pudimos procesar la cancelación.");
    } finally {
      setCancellingEarly(false);
    }
  };

  const handleSaveReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!estrellas || !comentario.trim()) return;
    setSavingReview(true);
    try {
      const res = await fetch(`/api/servicios/${order.id_service}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "RESENA",
          estrellas: parseInt(estrellas, 10),
          comentario: comentario.trim(),
        }),
      });
      if (res.ok) {
        const updated: OrderLiveSnapshot = await res.json();
        setOrder(updated);
        window.dispatchEvent(new CustomEvent("linkfix:status-updated"));
        router.refresh();
        toast.success("Reseña publicada", "Gracias por evaluar el servicio técnico.");
      } else {
        const err = await res.json().catch(() => ({}));
        toast.error("No se pudo guardar tu reseña", err.error || "Verifica los campos.");
      }
    } catch {
      toast.error("Error de conexión", "No pudimos publicar tu calificación.");
    } finally {
      setSavingReview(false);
    }
  };

  const orbTheme = mounted && isDarkTheme(resolvedTheme) ? "dark" : "light";
  const estadoNorm = (order.estadoActual || "").trim().toUpperCase();
  const latestHistory = order.historial[0];

  const [repairNowMs, setRepairNowMs] = useState(() => Date.now());
  const reparandoEntry = order.historial.find(
    (h) => h.estado.trim().toUpperCase() === "REPARANDO"
  );
  const finalizadoEntry = order.historial.find((h) => {
    const st = h.estado.trim().toUpperCase();
    return st === "FINALIZADO" || st === "COMPLETADO";
  });
  const isRepairTicking = estadoNorm === "REPARANDO" && Boolean(reparandoEntry?.fechaIso);

  useEffect(() => {
    if (!isRepairTicking) return;
    const id = window.setInterval(() => setRepairNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [isRepairTicking]);

  const repairElapsedSeconds = (() => {
    if (!reparandoEntry?.fechaIso) return null;
    const startMs = Date.parse(reparandoEntry.fechaIso);
    if (isNaN(startMs)) return null;
    if (estadoNorm === "REPARANDO") {
      return Math.max(0, Math.floor((repairNowMs - startMs) / 1000));
    }
    if ((estadoNorm === "FINALIZADO" || estadoNorm === "COMPLETADO") && finalizadoEntry?.fechaIso) {
      const endMs = Date.parse(finalizadoEntry.fechaIso);
      if (!isNaN(endMs)) return Math.max(0, Math.floor((endMs - startMs) / 1000));
    }
    return null;
  })();

  const formatRepairHms = (totalSec: number) => {
    const h = Math.floor(totalSec / 3600);
    const m = Math.floor((totalSec % 3600) / 60);
    const s = totalSec % 60;
    return [h, m, s].map((n) => String(n).padStart(2, "0")).join(":");
  };
  const isEarlyEditable = ["RECIBIDO", "PENDIENTE", "TÉCNICO ASIGNADO", "ASIGNADO"].includes(
    estadoNorm
  );
  const canPayInline =
    order.costoTotal > 0 && !order.pagado && estadoNorm !== "CANCELADO";

  return (
    <div className="w-full space-y-6 pb-10">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button
          asChild
          variant="ghost"
          size="sm"
          className="text-muted-foreground hover:text-foreground px-0 hover:bg-transparent"
        >
          <Link href="/cliente">
            <ArrowLeft className="w-4 h-4 mr-1.5" aria-hidden="true" />
            Volver a Mis Órdenes
          </Link>
        </Button>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleShareStatus}
            className="h-9 rounded-xl text-xs font-semibold cursor-pointer"
          >
            {sharedCopied ? (
              <Check className="w-3.5 h-3.5 mr-1.5 text-emerald-500" aria-hidden="true" />
            ) : (
              <Share2 className="w-3.5 h-3.5 mr-1.5 text-primary" aria-hidden="true" />
            )}
            {sharedCopied ? "Enlace copiado" : "Compartir estado"}
          </Button>

          <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-muted-foreground px-2">
            <Store className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
            {order.tallerNombre}
          </span>
        </div>
      </div>

      {/* Cabecera de la Orden + Stepper */}
      <div className="rounded-2xl border border-border bg-card p-5 sm:p-6 md:p-8 shadow-2xs space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-border">
          <div className="flex items-center gap-4">
            <div className="size-13 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
              <Laptop className="w-6 h-6" aria-hidden="true" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <p className="font-mono text-xs font-semibold text-muted-foreground">
                  ORDEN #{order.id_service}
                </p>
                {order.esGarantia && (
                  <Badge className="bg-emerald-600 text-white font-mono text-[10px]">
                    GARANTÍA $0 MXN
                    {order.idServicioOrigen ? ` · ORIGEN #${order.idServicioOrigen}` : ""}
                  </Badge>
                )}
              </div>
              <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-foreground">
                {order.marca}{" "}
                <span className="font-normal text-muted-foreground">{order.modelo}</span>
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {repairElapsedSeconds !== null && (
              <div
                className={cn(
                  "inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border font-mono text-xs font-bold tabular-nums",
                  isRepairTicking
                    ? "border-primary/35 bg-primary/10 text-primary"
                    : "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                )}
              >
                <Timer
                  className={cn("w-3.5 h-3.5", isRepairTicking && "animate-pulse")}
                  aria-hidden="true"
                />
                <span>{formatRepairHms(repairElapsedSeconds)}</span>
                <span className="text-[10px] font-semibold uppercase tracking-wider opacity-85">
                  {isRepairTicking ? "En reparación" : "Duración reparación"}
                </span>
              </div>
            )}

            <AnimatePresence mode="wait">
              <motion.div
                key={order.estadoActual}
                initial={prefersReduced ? false : { opacity: 0, scale: 0.92, y: -4 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={prefersReduced ? undefined : { opacity: 0, scale: 0.95 }}
                transition={{ duration: 0.2 }}
              >
                <Badge
                  className={cn(
                    "px-3.5 py-1.5 rounded-lg font-mono text-xs font-semibold uppercase tracking-wider w-fit transition-colors",
                    getHeaderBadgeStyle(order.estadoActual)
                  )}
                >
                  {order.estadoActual}
                </Badge>
              </motion.div>
            </AnimatePresence>
          </div>
        </div>

        <OrderProgressStepper
          estadoActual={order.estadoActual}
          ultimaActualizacionIso={latestHistory?.fechaIso}
          entries={order.historial}
          selectedStepIdx={selectedStepIdx}
          onSelectStepIdx={setSelectedStepIdx}
        />

        {/* Franja de Logística, Cita .ics y PIN de Seguridad (estilo Uber / Asurion Track My Tech) */}
        {estadoNorm !== "CANCELADO" && (
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 pt-2 border-t border-border">
            <div className="md:col-span-7 rounded-xl border border-border bg-muted/35 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-2.5 min-w-0">
                <MapPin className="w-4 h-4 text-primary shrink-0 mt-0.5" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Modalidad: {order.modalidad}
                    {order.etaEstimada ? ` · ${order.etaEstimada}` : ""}
                  </p>
                  <p className="text-xs font-semibold text-foreground mt-0.5 truncate">
                    {order.direccionTexto}
                  </p>
                  {order.citaFecha && order.citaHora && (
                    <p className="font-mono text-[11px] text-primary mt-0.5">
                      Cita agendada: {order.citaFecha} a las {order.citaHora} h
                    </p>
                  )}
                </div>
              </div>
              {order.citaFecha && order.citaHora && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => downloadOrderIcs(order)}
                  className="h-9 rounded-xl text-xs font-semibold shrink-0 cursor-pointer"
                >
                  <CalendarPlus className="w-3.5 h-3.5 mr-1.5 text-primary" aria-hidden="true" />
                  Calendario .ics
                </Button>
              )}
            </div>

            <div className="md:col-span-5 rounded-xl border border-primary/25 bg-primary/6 p-3.5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="size-9 rounded-lg bg-primary/12 text-primary flex items-center justify-center shrink-0">
                  <KeyRound className="w-4 h-4" aria-hidden="true" />
                </div>
                <div>
                  <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-primary">
                    PIN de entrega / recepción
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    Compártelo solo al entregar o recoger
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1" aria-label={`PIN de seguridad ${order.pinSeguridad}`}>
                {order.pinSeguridad.split("").map((digit, i) => (
                  <span
                    key={i}
                    className="size-8 rounded-lg border border-primary/30 bg-card font-mono text-sm font-bold text-foreground flex items-center justify-center tabular-nums shadow-2xs"
                  >
                    {digit}
                  </span>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Tarjeta dinámica de acción principal */}
      <AnimatePresence mode="wait">
        {estadoNorm === "ESPERANDO COTIZACIÓN" ? (
          <motion.div
            key="card-quote"
            initial={prefersReduced ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReduced ? undefined : { opacity: 0, y: -6 }}
          >
            <QuoteApprovalCard
              diagnostico={
                order.diagnosticoTecnico || "Diagnóstico técnico registrado."
              }
              costoTotal={order.costoTotal}
              desglose={order.cotizacionDesglose}
              evidencias={order.evidencias}
              etaEstimada={order.etaEstimada}
              garantiaDias={order.garantiaDias}
              onRespondQuote={handleRespondQuote}
            />
          </motion.div>
        ) : estadoNorm === "COTIZACIÓN ACEPTADA" || estadoNorm === "REPARANDO" ? (
          <motion.div
            key={`card-progress-${estadoNorm}`}
            initial={prefersReduced ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReduced ? undefined : { opacity: 0, y: -6 }}
            className="rounded-2xl border border-primary/30 bg-card p-6 md:p-7 shadow-2xs space-y-4"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div className="size-11 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                  {estadoNorm === "REPARANDO" && mounted ? (
                    <ThinkingOrb
                      state="working"
                      size={20}
                      theme={orbTheme}
                      aria-hidden="true"
                    />
                  ) : (
                    <Wrench className="w-5 h-5" aria-hidden="true" />
                  )}
                </div>
                <div>
                  <p className="font-mono text-[11px] font-semibold uppercase tracking-widest text-primary">
                    {estadoNorm === "COTIZACIÓN ACEPTADA"
                      ? "Presupuesto autorizado"
                      : "Intervención técnica en curso"}
                  </p>
                  <h3 className="text-lg font-bold text-foreground">
                    {estadoNorm === "COTIZACIÓN ACEPTADA"
                      ? "Orden confirmada — iniciando preparación en laboratorio"
                      : "Tu equipo está siendo reparado y calibrado"}
                  </h3>
                </div>
              </div>

              {order.costoTotal > 0 && (
                <div className="flex flex-wrap items-center gap-3">
                  <div className="sm:text-right">
                    <span className="block font-mono text-[10px] uppercase text-muted-foreground">
                      {order.pagado ? `Pagado (${order.metodoPago})` : "Importe aprobado"}
                    </span>
                    <span className="font-mono text-xl font-bold tabular-nums text-foreground">
                      $
                      {order.costoTotal.toLocaleString("es-MX", {
                        minimumFractionDigits: 2,
                      })}
                    </span>
                  </div>
                  {canPayInline ? (
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => router.push(`/cliente/transacciones?pagar=${order.id_service}`)}
                      className="h-10 px-4 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-semibold cursor-pointer"
                    >
                      <CreditCard className="w-3.5 h-3.5 mr-1.5" aria-hidden="true" />
                      Pagar ahora
                    </Button>
                  ) : (
                    <Badge className="bg-emerald-600 text-white font-mono text-[10px]">
                      LIQUIDADO
                    </Badge>
                  )}
                </div>
              )}
            </div>

            {order.diagnosticoTecnico && (
              <div className="rounded-xl border border-border bg-muted/45 p-4 text-xs space-y-1">
                <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-muted-foreground block">
                  Trabajo técnico autorizado
                </span>
                <p className="text-sm font-medium text-foreground">
                  {order.diagnosticoTecnico}
                </p>
              </div>
            )}
          </motion.div>
        ) : estadoNorm === "FINALIZADO" || estadoNorm === "COMPLETADO" ? (
          <motion.div
            key="card-finished"
            initial={prefersReduced ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReduced ? undefined : { opacity: 0, y: -6 }}
            className="rounded-2xl border border-emerald-500/35 bg-card p-6 md:p-8 shadow-2xs space-y-5"
          >
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-border">
              <div className="flex items-center gap-3">
                <div className="size-10 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
                </div>
                <div>
                  <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                    Servicio Concluido ·{" "}
                    {order.garantiaDiasRestantes > 0
                      ? `Garantía activa (${order.garantiaDiasRestantes} días restantes)`
                      : "Garantía concluida"}
                  </p>
                  <p className="text-sm font-bold text-foreground">
                    {latestHistory?.detalle ||
                      "Tu dispositivo superó las pruebas de calidad y está listo para entrega."}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {canPayInline && (
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => router.push(`/cliente/transacciones?pagar=${order.id_service}`)}
                    className="h-10 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                  >
                    <CreditCard className="w-3.5 h-3.5 mr-1.5" aria-hidden="true" />
                    Pagar ahora (${order.costoTotal.toLocaleString("es-MX")})
                  </Button>
                )}

                {order.pagado && order.costoTotal > 0 && (
                  order.facturaSolicitada ? (
                    <Badge
                      variant="outline"
                      className="h-9 px-3 rounded-xl font-mono text-[11px] border-primary/30 bg-primary/8 text-primary"
                    >
                      <FileText className="w-3.5 h-3.5 mr-1.5" aria-hidden="true" />
                      CFDI: {order.facturaFolio}
                    </Badge>
                  ) : (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={requestingCfdi}
                      onClick={handleRequestCfdi}
                      className="h-10 px-3.5 rounded-xl text-xs font-semibold cursor-pointer"
                    >
                      {requestingCfdi ? (
                        <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                      ) : (
                        <FileText className="w-3.5 h-3.5 mr-1.5 text-primary" aria-hidden="true" />
                      )}
                      Solicitar Factura CFDI
                    </Button>
                  )
                )}

                {order.garantiaDiasRestantes > 0 && (
                  <Button
                    asChild
                    variant="outline"
                    size="sm"
                    className="h-10 px-3.5 rounded-xl border-emerald-500/40 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-500/10 text-xs font-semibold"
                  >
                    <Link
                      href={`/nuevo-servicio?garantia=1&origen_id=${order.id_service}&equipo_id=${order.id_equipo}&marca=${encodeURIComponent(
                        order.marca
                      )}&modelo=${encodeURIComponent(order.modelo)}&tipo=${order.id_tipo}`}
                    >
                      <ShieldCheck className="w-3.5 h-3.5 mr-1.5" aria-hidden="true" />
                      Aplicar garantía ($0)
                    </Link>
                  </Button>
                )}
              </div>
            </div>

            {order.resena ? (
              <div className="text-center space-y-3 pt-1">
                <p className="font-mono text-xs font-semibold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                  Tu calificación registrada
                </p>
                <div className="flex justify-center gap-1">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star
                      key={i}
                      className={cn(
                        "w-6 h-6",
                        i < (order.resena?.estrellas || 0)
                          ? "fill-amber-400 text-amber-400"
                          : "text-muted"
                      )}
                    />
                  ))}
                </div>
                <p className="text-sm italic text-foreground max-w-lg mx-auto">
                  &ldquo;{order.resena.comentario}&rdquo;
                </p>
                {order.resena.respuestaTecnico && (
                  <div className="max-w-lg mx-auto rounded-xl border border-primary/25 bg-primary/[0.05] px-4 py-3 text-left space-y-1">
                    <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-primary">
                      Respuesta de {order.tecnico?.nom_1 || "tu técnico"}
                    </p>
                    <p className="text-xs text-foreground leading-relaxed">
                      {order.resena.respuestaTecnico}
                    </p>
                  </div>
                )}
              </div>
            ) : (
              <form onSubmit={handleSaveReview} className="space-y-4">
                <div>
                  <h3 className="text-base font-bold text-foreground">
                    Califica la atención de {order.tecnico?.nom_1 || "nuestro equipo"}
                  </h3>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Tu reseña se vincula directamente al expediente certificado del taller.
                  </p>
                </div>
                <div className="space-y-4">
                  <div className="space-y-2">
                    <span
                      id="review-rating-label"
                      className="block text-xs font-semibold text-foreground"
                    >
                      Calificación del servicio *
                    </span>
                    <div
                      role="radiogroup"
                      aria-labelledby="review-rating-label"
                      className="flex flex-wrap items-center gap-1.5"
                    >
                      {[
                        { val: 1, label: "1 estrella — Deficiente" },
                        { val: 2, label: "2 estrellas — Malo" },
                        { val: 3, label: "3 estrellas — Regular" },
                        { val: 4, label: "4 estrellas — Muy bueno" },
                        { val: 5, label: "5 estrellas — Excelente" },
                      ].map((opt) => {
                        const selectedVal = parseInt(estrellas, 10) || 0;
                        const active = opt.val <= (hoveredStar || selectedVal);
                        return (
                          <button
                            key={opt.val}
                            type="button"
                            role="radio"
                            aria-checked={selectedVal === opt.val}
                            aria-label={opt.label}
                            onMouseEnter={() => setHoveredStar(opt.val)}
                            onMouseLeave={() => setHoveredStar(0)}
                            onClick={() => setEstrellas(String(opt.val))}
                            className="inline-flex items-center justify-center size-11 rounded-xl border border-border bg-background hover:border-amber-400/60 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                          >
                            <Star
                              className={cn(
                                "w-5 h-5 transition-colors",
                                active
                                  ? "fill-amber-400 text-amber-400"
                                  : "text-muted-foreground/40"
                              )}
                              aria-hidden="true"
                            />
                          </button>
                        );
                      })}
                      <span className="text-xs font-medium text-muted-foreground ml-1">
                        {estrellas
                          ? `${estrellas} / 5 estrellas`
                          : "Elige de 1 a 5 estrellas"}
                      </span>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="review-comment"
                      className="block text-xs font-semibold text-foreground"
                    >
                      Comentario sobre la reparación *
                    </label>
                    <input
                      id="review-comment"
                      value={comentario}
                      onChange={(e) => setComentario(e.target.value)}
                      required
                      placeholder="Cuéntanos cómo quedó tu equipo y la atención recibida..."
                      className="w-full h-11 rounded-xl border border-input bg-background px-4 text-sm text-foreground outline-none focus:border-primary focus:ring-3 focus:ring-primary/15"
                    />
                  </div>
                </div>
                <Button
                  type="submit"
                  disabled={savingReview || !estrellas || !comentario.trim()}
                  className="h-10 px-6 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-semibold uppercase tracking-wider cursor-pointer"
                >
                  {savingReview ? "Guardando..." : "Publicar reseña"}
                </Button>
              </form>
            )}
          </motion.div>
        ) : estadoNorm === "CANCELADO" ? (
          <motion.div
            key="card-cancelled"
            initial={prefersReduced ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-2xl border border-destructive/30 bg-card p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          >
            <div className="flex items-start gap-3">
              <div className="size-10 rounded-xl bg-destructive/10 text-destructive flex items-center justify-center shrink-0">
                <Ban className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-foreground">
                  Solicitud cerrada por cancelación
                </h3>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {latestHistory?.detalle ||
                    "Cancelaste esta orden sin costo de reparación. Puedes solicitar una nueva valoración cuando gustes."}
                </p>
              </div>
            </div>
            <Button
              asChild
              variant="outline"
              size="sm"
              className="rounded-xl h-9 text-xs font-semibold shrink-0"
            >
              <Link href="/nuevo-servicio">Solicitar nueva reparación</Link>
            </Button>
          </motion.div>
        ) : (
          <motion.div
            key={`card-early-${estadoNorm}`}
            initial={prefersReduced ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className={cn(
              "rounded-2xl border bg-card p-5 flex flex-col md:flex-row md:items-center justify-between gap-4",
              estadoNorm === "EN CAMINO" ? "border-primary/40 bg-primary/5" : "border-border"
            )}
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="size-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                {estadoNorm === "EN CAMINO" ? (
                  <Car className="w-5 h-5" aria-hidden="true" />
                ) : (
                  <Sparkles className="w-5 h-5" aria-hidden="true" />
                )}
              </div>
              <div className="min-w-0">
                <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-primary flex items-center gap-2">
                  {estadoNorm === "EN CAMINO" && (
                    <span className="size-2 rounded-full bg-emerald-500 animate-pulse" />
                  )}
                  {estadoNorm === "EN CAMINO"
                    ? "Especialista en ruta hacia tu ubicación"
                    : `Estado actual · ${order.estadoActual}`}
                </p>
                <p className="text-sm font-medium text-foreground mt-0.5">
                  {estadoNorm === "EN CAMINO"
                    ? `${order.tecnico?.nombreCompleto || "Tu especialista"} va en camino. Ten a la mano tu PIN ${order.pinSeguridad}.`
                    : latestHistory?.detalle ||
                      "Tu orden avanza conforme al protocolo técnico LinkFix."}
                </p>
              </div>
            </div>

            {isEarlyEditable && (
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setNewAddress(order.direccionTexto);
                    setEditAddrOpen(true);
                  }}
                  className="h-9 rounded-xl text-xs font-semibold cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5 mr-1.5 text-primary" aria-hidden="true" />
                  Editar dirección
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setConfirmEarlyCancel(true)}
                  className="h-9 rounded-xl border-destructive/35 text-destructive hover:bg-destructive/10 text-xs font-semibold cursor-pointer"
                >
                  <Ban className="w-3.5 h-3.5 mr-1.5" aria-hidden="true" />
                  Cancelar orden
                </Button>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Grid inferior */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 space-y-4">
          {/* Falla + Checklist de Recepción */}
          <div className="rounded-2xl border border-border bg-card p-5 space-y-4">
            <div className="space-y-1.5">
              <h2 className="text-xs font-mono font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-amber-500" aria-hidden="true" />
                Falla reportada
              </h2>
              <p className="text-sm font-medium text-foreground">
                &ldquo;{order.problemaReportado}&rdquo;
              </p>
            </div>

            {order.checklistRecepcion && (
              <div className="pt-3.5 border-t border-border space-y-2">
                <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                  <ClipboardCheck className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
                  Acta y checklist de recepción
                </p>
                <p className="text-xs text-foreground">
                  <span className="text-muted-foreground">Estado físico:</span>{" "}
                  {order.checklistRecepcion.estado_fisico}
                </p>
                <div className="flex flex-wrap gap-1.5 pt-0.5">
                  <Badge variant="outline" className="text-[11px] font-medium">
                    {order.checklistRecepcion.incluye_cargador
                      ? "✓ Con cargador"
                      : "Sin cargador"}
                  </Badge>
                  <Badge variant="outline" className="text-[11px] font-medium">
                    {order.checklistRecepcion.incluye_funda ? "✓ Con funda" : "Sin funda"}
                  </Badge>
                  <Badge
                    variant="outline"
                    className={cn(
                      "text-[11px] font-medium",
                      order.checklistRecepcion.respaldo_confirmado
                        ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                        : ""
                    )}
                  >
                    {order.checklistRecepcion.respaldo_confirmado
                      ? "✓ Respaldo confirmado"
                      : "Sin respaldo declarado"}
                  </Badge>
                </div>
              </div>
            )}
          </div>

          {/* Galería de Evidencias + Comparador Antes/Después (21st.dev BeforeAfterCard) */}
          {order.evidencias.length > 0 && estadoNorm !== "ESPERANDO COTIZACIÓN" && (() => {
            const beforeImg = order.evidencias.find(
              (e) => e.etapa === "DIAGNOSTICO" || e.etapa === "CLIENTE"
            );
            const afterImg = order.evidencias.find((e) => e.etapa === "DESPUES");
            return (
              <div className="rounded-2xl border border-border bg-card p-5 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-xs font-mono font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-2">
                    <Camera className="w-4 h-4 text-primary" aria-hidden="true" />
                    Evidencia fotográfica del expediente ({order.evidencias.length})
                  </h2>
                  {beforeImg && afterImg && (
                    <Badge
                      variant="outline"
                      className="font-mono text-[10px] border-primary/30 bg-primary/8 text-primary"
                    >
                      Desliza Antes / Después
                    </Badge>
                  )}
                </div>

                {beforeImg && afterImg ? (
                  <BeforeAfterCard
                    beforeSrc={beforeImg.url}
                    afterSrc={afterImg.url}
                    beforeAlt={beforeImg.caption}
                    afterAlt={afterImg.caption}
                    beforeLabel="Diagnóstico"
                    afterLabel="Entrega QA"
                    caption={`${beforeImg.caption}  ↔  ${afterImg.caption}`}
                    defaultPosition={52}
                  />
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {order.evidencias.map((ev, i) => (
                      <figure
                        key={i}
                        className="rounded-xl border border-border overflow-hidden bg-muted/30"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={ev.url}
                          alt={ev.caption}
                          className="w-full h-36 object-cover"
                        />
                        <figcaption className="px-3 py-2 text-xs text-muted-foreground flex items-center justify-between gap-2">
                          <span className="truncate">{ev.caption}</span>
                          <span className="font-mono text-[10px] uppercase text-primary shrink-0">
                            {ev.etapa === "DESPUES"
                              ? "Entrega QA"
                              : ev.etapa === "DIAGNOSTICO"
                                ? "Diagnóstico"
                                : "Cliente"}
                          </span>
                        </figcaption>
                      </figure>
                    ))}
                  </div>
                )}
              </div>
            );
          })()}

          <OrderQrPass
            idServicio={order.id_service}
            idEquipo={order.id_equipo}
            equipo={`${order.marca} ${order.modelo}`}
            estado={order.estadoActual}
            codigoQrOrden={order.codigoQrOrden}
            codigoQrEquipo={order.codigoQrEquipo}
            numeroSerie={order.numeroSerie}
          />

          {order.tecnico ? (
            <div className="rounded-2xl border border-border bg-card p-5 space-y-4">
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="size-10 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                    <ShieldCheck className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-foreground">
                      {order.tecnico.nombreCompleto}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Especialista certificado LinkFix
                    </p>
                  </div>
                </div>

                <Button
                  asChild
                  variant="outline"
                  size="sm"
                  className="rounded-xl text-xs font-semibold"
                >
                  <Link href={`/cliente/tecnico/${order.tecnico.id_tecnico}`}>
                    Ver perfil
                  </Link>
                </Button>
              </div>

              {order.ultimoMensaje && (
                <motion.div
                  key={order.ultimoMensaje.id_mensaje}
                  initial={prefersReduced ? false : { opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="rounded-xl border border-border bg-muted/40 px-3.5 py-2.5 space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-primary">
                      {order.ultimoMensaje.remitente_tipo === "SISTEMA"
                        ? "Aviso automático de orden"
                        : order.ultimoMensaje.remitente_tipo === "TECNICO"
                          ? `Mensaje de ${order.tecnico.nom_1}`
                          : "Tu último mensaje"}
                    </span>
                    <span
                      suppressHydrationWarning
                      className="font-mono text-[10px] text-muted-foreground tabular-nums"
                    >
                      {new Date(order.ultimoMensaje.fechaIso).toLocaleTimeString("es-MX", {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                  </div>
                  <p className="text-xs text-foreground line-clamp-2">
                    {order.ultimoMensaje.mensaje}
                  </p>
                </motion.div>
              )}

              <div className="pt-3 border-t border-border flex items-center justify-between gap-3">
                <span className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
                  <MessageSquare className="w-4 h-4 text-primary" aria-hidden="true" />
                  Chat privado (con fotos)
                  <span className="rounded-md bg-primary/10 px-1.5 py-0.5 font-mono text-[10px] font-bold text-primary tabular-nums">
                    {order.mensajesCount}
                  </span>
                </span>
                <ChatDrawerToggle
                  idServicio={order.id_service}
                  remitenteTipo="CLIENTE"
                  nombreContraparte={order.tecnico.nombreCompleto}
                />
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-border bg-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-muted-foreground">
              <div className="flex items-center gap-3">
                <Clock className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
                <span>
                  Especialista por asignar en sucursal. Ya puedes dejar mensajes o fotos en el hilo de tu orden.
                </span>
              </div>
              <ChatDrawerToggle
                idServicio={order.id_service}
                remitenteTipo="CLIENTE"
                nombreContraparte={order.tallerNombre}
              />
            </div>
          )}
        </div>

        {/* Línea de Tiempo inferior derecha */}
        <div className="lg:col-span-5 rounded-2xl border border-border bg-card p-6 space-y-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xs font-mono font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-2">
              <Clock className="w-4 h-4 text-primary" aria-hidden="true" />
              Historial de estados
            </h2>
            <span className="rounded-md bg-muted px-2 py-0.5 font-mono text-[10px] font-semibold text-muted-foreground tabular-nums">
              {order.historial.length}{" "}
              {order.historial.length === 1 ? "evento" : "eventos"}
            </span>
          </div>

          <OrderHistoryTimeline
            entries={order.historial}
            selectedStepIdx={selectedStepIdx}
            onSelectStepIdx={setSelectedStepIdx}
          />
        </div>
      </div>

      {/* Modal Pago Integrado dentro de la Orden */}
      <Dialog open={payOpen} onOpenChange={setPayOpen}>
        <DialogContent className="sm:max-w-[400px] rounded-2xl bg-card border-border">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold text-foreground">
              Liquidar Orden #{order.id_service}
            </DialogTitle>
            <DialogDescription>
              Confirma tu método de pago sin salir del expediente de tu equipo.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 pt-1">
            <div className="rounded-xl border border-border bg-muted/40 p-4 flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-foreground">
                  {order.marca} {order.modelo}
                </p>
                <p className="text-[11px] text-muted-foreground">{order.tallerNombre}</p>
              </div>
              <p className="font-mono text-lg font-bold text-foreground">
                ${order.costoTotal.toLocaleString("es-MX", { minimumFractionDigits: 2 })}
              </p>
            </div>

            <div className="space-y-2">
              <p id="inline-pay-method" className="text-xs font-semibold text-foreground">
                Método de pago
              </p>
              <div
                role="radiogroup"
                aria-labelledby="inline-pay-method"
                className="grid grid-cols-3 gap-2"
              >
                {(["Tarjeta", "Transferencia", "Efectivo"] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    role="radio"
                    aria-checked={payMethod === m}
                    onClick={() => setPayMethod(m)}
                    className={cn(
                      "h-10 rounded-xl border text-xs font-semibold transition-colors cursor-pointer",
                      payMethod === m
                        ? "border-primary bg-primary/10 text-primary"
                        : "border-border bg-background text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>

            <Button
              type="button"
              disabled={paying}
              onClick={handleInlinePayment}
              className="w-full h-11 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold uppercase tracking-wider cursor-pointer"
            >
              {paying ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Procesando pago...
                </>
              ) : (
                <>Confirmar pago · ${order.costoTotal.toLocaleString("es-MX")} MXN</>
              )}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Modal Editar Dirección Temprana */}
      <Dialog open={editAddrOpen} onOpenChange={setEditAddrOpen}>
        <DialogContent className="sm:max-w-[420px] rounded-2xl bg-card border-border">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold text-foreground">
              Actualizar ubicación de la Orden #{order.id_service}
            </DialogTitle>
            <DialogDescription>
              Disponible mientras el especialista no haya iniciado traslado o diagnóstico.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveAddress} className="space-y-4 pt-1">
            <div className="space-y-1.5">
              <label htmlFor="edit-order-dir" className="text-xs font-semibold text-foreground">
                Nueva dirección *
              </label>
              <input
                id="edit-order-dir"
                required
                minLength={5}
                value={newAddress}
                onChange={(e) => setNewAddress(e.target.value)}
                className="w-full h-10 rounded-xl border border-input bg-background px-3.5 text-sm text-foreground outline-none focus:border-primary"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="edit-order-ref" className="text-xs font-semibold text-foreground">
                Referencia adicional (opcional)
              </label>
              <input
                id="edit-order-ref"
                value={newRef}
                onChange={(e) => setNewRef(e.target.value)}
                placeholder="Ej. Portón gris, tocar timbre 2..."
                className="w-full h-10 rounded-xl border border-input bg-background px-3.5 text-sm text-foreground outline-none focus:border-primary"
              />
            </div>
            <Button
              type="submit"
              disabled={savingAddr || newAddress.trim().length < 5}
              className="w-full h-10 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-semibold cursor-pointer"
            >
              {savingAddr ? "Guardando..." : "Guardar nueva ubicación"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={confirmEarlyCancel}
        onOpenChange={setConfirmEarlyCancel}
        title={`¿Cancelar la orden #${order.id_service}?`}
        description="Como el servicio aún no entra en diagnóstico o reparación, puedes cancelar sin ningún cargo."
        confirmLabel="Sí, cancelar sin costo"
        cancelLabel="Conservar orden"
        loading={cancellingEarly}
        onConfirm={handleEarlyCancel}
      />
    </div>
  );
}
