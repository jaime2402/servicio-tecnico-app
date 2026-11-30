"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import { useTheme } from "next-themes";
import { isDarkTheme } from "@/lib/themes";
import { motion, useReducedMotion } from "framer-motion";
import { ThinkingOrb } from "thinking-orbs";
import { Button } from "@/components/ui/button";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import { useToast } from "@/components/ui/ToastProvider";
import {
  Send,
  ShieldCheck,
  MessageSquare,
  Loader2,
  Sparkles,
  Check,
  CheckCircle2,
  Trash2,
  Lock,
  Receipt,
  Ban,
  Wrench,
  ImagePlus,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface Mensaje {
  id_mensaje: number;
  id_servicio: number;
  remitente_tipo: string;
  mensaje: string;
  imagen_url?: string | null;
  fecha_envio: Date | null | string;
}

export interface ChatOrderInlineContext {
  marca: string;
  modelo: string;
  estadoActual: string;
  costoTotal: number;
  diagnosticoTecnico?: string | null;
}

interface ChatServicioProps {
  idServicio: number;
  remitenteTipo: "CLIENTE" | "TECNICO" | "ADMIN";
  nombreContraparte: string;
  variant?: "card" | "embedded";
  hideHeader?: boolean;
  orderContext?: ChatOrderInlineContext | null;
  onOrderUpdated?: () => void;
}

function getInitials(name: string): string {
  const parts = name
    .replace(/\(.*?\)/g, "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "LF";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

function parseSystemMessage(raw: string): { badge: string | null; body: string } {
  const match = raw.match(/^\[([^\]]+)\]\s*([\s\S]*)$/);
  if (!match) return { badge: null, body: raw };
  return { badge: match[1].trim(), body: match[2].trim() || raw };
}

function adaptSystemTextForRole(
  body: string,
  role: "CLIENTE" | "TECNICO" | "ADMIN"
): string {
  if (role === "CLIENTE") return body;
  return body
    .replace(/^Autorizaste el presupuesto/i, "El cliente autorizó el presupuesto")
    .replace(/pendiente de tu autorización/gi, "pendiente de autorización del cliente")
    .replace(/diagnosticar tu equipo/gi, "diagnosticar el equipo")
    .replace(/en camino a tu ubicación/gi, "en camino a la ubicación del cliente");
}

function getSystemBadgeStyle(badge: string | null): string {
  const b = (badge || "").toUpperCase();
  if (b.includes("FINALIZADO") || b.includes("COMPLETADO") || b.includes("ACEPTADA")) {
    return "border-emerald-500/30 bg-emerald-500/12 text-emerald-700 dark:text-emerald-400";
  }
  if (b.includes("COTIZACIÓN")) {
    return "border-amber-500/30 bg-amber-500/12 text-amber-700 dark:text-amber-400";
  }
  if (b.includes("CANCELADO")) {
    return "border-destructive/30 bg-destructive/12 text-destructive";
  }
  return "border-primary/25 bg-primary/10 text-primary";
}

export default function ChatServicio({
  idServicio,
  remitenteTipo,
  nombreContraparte,
  variant = "card",
  hideHeader = false,
  orderContext = null,
  onOrderUpdated,
}: ChatServicioProps) {
  const { resolvedTheme } = useTheme();
  const toast = useToast();
  const prefersReduced = useReducedMotion();
  const [mensajes, setMensajes] = useState<Mensaje[]>([]);
  const [nuevoMensaje, setNuevoMensaje] = useState("");
  const [pendingImage, setPendingImage] = useState<string | null>(null);
  const [cargando, setCargando] = useState(true);
  const [enviando, setEnviando] = useState(false);
  const [limpiando, setLimpiando] = useState(false);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [confirmRejectOpen, setConfirmRejectOpen] = useState(false);
  const [approvingInline, setApprovingInline] = useState<string | null>(null);
  const [showQuickReplies, setShowQuickReplies] = useState(true);

  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const prevCountRef = useRef<number>(0);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const orbTheme = isDarkTheme(resolvedTheme) ? "dark" : "light";

  const scrollToBottom = useCallback((smooth = true) => {
    const el = messagesContainerRef.current;
    if (!el) return;
    el.scrollTo({
      top: el.scrollHeight,
      behavior: smooth ? "smooth" : "auto",
    });
  }, []);

  const cargarMensajes = useCallback(
    async (silencioso = false) => {
      if (!silencioso) setCargando(true);
      try {
        const res = await fetch(`/api/chat?id_servicio=${idServicio}`, {
          cache: "no-store",
          headers: { "Cache-Control": "no-cache" },
        });
        const data = await res.json();
        if (data.success && Array.isArray(data.mensajes)) {
          setMensajes(data.mensajes);
        }
      } catch (e) {
        console.error("Error al cargar mensajes:", e);
      }
      if (!silencioso) setCargando(false);
    },
    [idServicio]
  );

  useEffect(() => {
    prevCountRef.current = 0;
    cargarMensajes(false);
    const interval = setInterval(() => {
      if (document.visibilityState === "visible") {
        cargarMensajes(true);
      }
    }, 3000);
    return () => clearInterval(interval);
  }, [cargarMensajes]);

  useEffect(() => {
    if (mensajes.length !== prevCountRef.current) {
      const isInitial = prevCountRef.current === 0;
      prevCountRef.current = mensajes.length;
      requestAnimationFrame(() => scrollToBottom(!isInitial));
    }
  }, [mensajes, scrollToBottom]);

  const handleLimpiarChat = async () => {
    setLimpiando(true);
    try {
      const res = await fetch(`/api/chat?id_servicio=${idServicio}`, { method: "DELETE" });
      const data = await res.json();
      if (data.success) {
        setMensajes([]);
        prevCountRef.current = 0;
        setConfirmClearOpen(false);
        onOrderUpdated?.();
        toast.info("Historial limpiado", `Se vaciaron los mensajes de la orden #${idServicio}.`);
      } else {
        toast.error("No se pudo limpiar el chat", "Intenta de nuevo más tarde.");
      }
    } catch {
      toast.error("Error de conexión", "No se pudo vaciar el historial.");
    } finally {
      setLimpiando(false);
    }
  };

  const sugerencias =
    remitenteTipo === "TECNICO"
      ? [
          "¿Me autoriza el cambio de refacción?",
          "Diagnóstico listo, revisa el presupuesto.",
          "Equipo reparado y listo para entrega.",
          "En pruebas finales de estabilidad.",
        ]
      : remitenteTipo === "ADMIN"
        ? [
            "Seguimiento LinkFix: ¿cómo va tu atención?",
            "Tu orden fue priorizada en laboratorio.",
          ]
        : [
            "Sí, adelante con la reparación.",
            "¿A qué hora estimada queda listo?",
            "Perfecto, gracias por el aviso.",
            "Paso hoy a recoger con mi código QR.",
          ];

  const handlePickPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Formato inválido", "Adjunta una imagen JPG, PNG o WebP.");
      e.target.value = "";
      return;
    }
    if (file.size > 5_000_000) {
      toast.error("Imagen demasiado grande", "El tamaño máximo permitido es 5 MB.");
      e.target.value = "";
      return;
    }

    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/upload?bucket=mensajes", {
        method: "POST",
        body: fd,
      });
      if (res.ok) {
        const data = await res.json();
        if (data.url) {
          setPendingImage(data.url);
          e.target.value = "";
          return;
        }
      }
    } catch {
      // fallback
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") setPendingImage(reader.result);
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const handleEnviar = async (e?: React.FormEvent, mensajeTexto?: string) => {
    if (e) e.preventDefault();
    const texto = (mensajeTexto ?? nuevoMensaje).trim();
    const imgToSend = mensajeTexto ? null : pendingImage;
    if ((!texto && !imgToSend) || enviando) return;

    setEnviando(true);
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id_servicio: idServicio,
          remitente_tipo: remitenteTipo,
          mensaje: texto,
          imagen_url: imgToSend,
        }),
      });
      const data = await res.json();
      if (data.success) {
        if (!mensajeTexto) {
          setNuevoMensaje("");
          setPendingImage(null);
          if (textareaRef.current) {
            textareaRef.current.style.height = "auto";
          }
        }
        await cargarMensajes(true);
        onOrderUpdated?.();
      } else {
        toast.error("No se pudo enviar el mensaje", data.error || "Intenta de nuevo.");
      }
    } catch {
      toast.error("Error de conexión", "Verifica tu red e intenta enviar nuevamente.");
    }
    setEnviando(false);
  };

  const handleInlineQuoteDecision = async (
    decision: "COTIZACIÓN ACEPTADA" | "CANCELADO"
  ) => {
    setApprovingInline(decision);
    try {
      const res = await fetch(`/api/servicios/${idServicio}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nuevoEstado: decision }),
      });
      if (res.ok) {
        setConfirmRejectOpen(false);
        await cargarMensajes(true);
        window.dispatchEvent(new CustomEvent("linkfix:status-updated"));
        onOrderUpdated?.();
        if (decision === "COTIZACIÓN ACEPTADA") {
          toast.success("Presupuesto aprobado", "El técnico fue notificado en tiempo real.");
        } else {
          toast.info("Presupuesto rechazado", "La orden quedó cancelada sin costo.");
        }
      } else {
        toast.error("No se pudo registrar tu decisión", "Intenta nuevamente.");
      }
    } catch {
      toast.error("Error de conexión", "No pudimos actualizar la orden.");
    } finally {
      setApprovingInline(null);
    }
  };

  const formatearHora = (fechaStr: Date | null | string) => {
    if (!fechaStr) return "";
    const date = new Date(fechaStr);
    return date.toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit" });
  };

  const formatearDia = (fechaStr: Date | null | string) => {
    if (!fechaStr) return "";
    const d = new Date(fechaStr);
    const hoy = new Date();
    if (d.toDateString() === hoy.toDateString()) return "Hoy";
    return d.toLocaleDateString("es-MX", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  };

  const showInlineQuoteCard =
    remitenteTipo === "CLIENTE" &&
    orderContext &&
    orderContext.estadoActual.trim().toUpperCase() === "ESPERANDO COTIZACIÓN";

  const counterpartyInitials = getInitials(nombreContraparte);

  return (
    <div
      className={cn(
        "w-full flex-1 min-h-0 flex flex-col overflow-hidden overscroll-contain bg-card",
        variant === "card" && "border border-border rounded-2xl shadow-2xs"
      )}
    >
      {/* Cabecera propia cuando se usa como tarjeta independiente */}
      {!hideHeader && (
        <div className="px-4 sm:px-5 py-3.5 bg-card border-b border-border flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="relative shrink-0">
              <div className="size-9 rounded-xl bg-primary/12 text-primary font-bold text-xs flex items-center justify-center border border-primary/20">
                {counterpartyInitials}
              </div>
              <span className="absolute -bottom-0.5 -right-0.5 size-2.5 rounded-full bg-emerald-500 ring-2 ring-card" />
            </div>
            <div className="min-w-0">
              <h4 className="text-sm font-bold text-foreground truncate">
                {nombreContraparte}
              </h4>
              <p className="font-mono text-[10px] text-muted-foreground uppercase tracking-wider truncate">
                Orden #{idServicio}
                {orderContext ? ` · ${orderContext.marca} ${orderContext.modelo}` : ""}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <span className="hidden sm:inline-flex items-center gap-1 rounded-full border border-emerald-500/25 bg-emerald-500/8 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-400">
              <ShieldCheck className="w-3 h-3" />
              Canal verificado
            </span>
            {remitenteTipo === "ADMIN" && (
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={() => setConfirmClearOpen(true)}
                disabled={limpiando || mensajes.length === 0}
                className="rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                title="Limpiar historial"
                aria-label="Limpiar historial del chat"
              >
                {limpiando ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                )}
              </Button>
            )}
          </div>
        </div>
      )}

      {/* Lienzo de conversación con textura sutil de superficie */}
      <div
        ref={messagesContainerRef}
        className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 sm:px-6 py-5 space-y-3.5 bg-muted/25 dark:bg-background/45"
      >
        {/* Sello editorial de seguridad del hilo */}
        <div className="flex justify-center pb-1">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-border/80 bg-card/90 backdrop-blur-xs px-3.5 py-1 text-[11px] font-medium text-muted-foreground shadow-2xs">
            <Lock className="w-3 h-3 text-primary shrink-0" aria-hidden="true" />
            <span>
              Mensajería directa vinculada al expediente de la{" "}
              <strong className="font-semibold text-foreground">Orden #{idServicio}</strong>
            </span>
          </div>
        </div>

        {cargando && mensajes.length === 0 ? (
          <div className="h-56 flex flex-col items-center justify-center text-muted-foreground gap-3">
            <ThinkingOrb state="connecting" size={20} theme={orbTheme} aria-hidden="true" />
            <span className="font-mono text-[11px] uppercase tracking-wider">
              Sincronizando conversación...
            </span>
          </div>
        ) : mensajes.length === 0 ? (
          <div className="h-56 flex flex-col items-center justify-center text-center px-4 space-y-2.5">
            <div className="size-12 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary shadow-2xs">
              <MessageSquare className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <p className="text-sm font-bold text-foreground">Sin mensajes todavía</p>
              <p className="text-xs text-muted-foreground max-w-xs leading-relaxed">
                Escribe abajo o usa una respuesta rápida para coordinar diagnóstico, piezas o entrega.
              </p>
            </div>
          </div>
        ) : (
          mensajes.map((msg, idx) => {
            const prevMsg = idx > 0 ? mensajes[idx - 1] : null;
            const nextMsg = idx < mensajes.length - 1 ? mensajes[idx + 1] : null;
            const currentDay = formatearDia(msg.fecha_envio);
            const prevDay = prevMsg ? formatearDia(prevMsg.fecha_envio) : null;
            const nextDay = nextMsg ? formatearDia(nextMsg.fecha_envio) : null;
            const showDateSep = Boolean(currentDay && currentDay !== prevDay);

            if (msg.remitente_tipo === "SISTEMA") {
              const parsed = parseSystemMessage(msg.mensaje);
              return (
                <React.Fragment key={msg.id_mensaje}>
                  {showDateSep && (
                    <div className="flex items-center gap-3 py-2">
                      <div className="h-px flex-1 bg-border/70" />
                      <span
                        suppressHydrationWarning
                        className="font-mono text-[10px] font-semibold uppercase tracking-wider text-muted-foreground"
                      >
                        {currentDay}
                      </span>
                      <div className="h-px flex-1 bg-border/70" />
                    </div>
                  )}
                  <motion.div
                    initial={prefersReduced ? false : { opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.2 }}
                    className="mx-auto max-w-xl rounded-2xl border border-border bg-card/95 px-4 py-3 shadow-2xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                      <div className="inline-flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-primary shrink-0" aria-hidden="true" />
                        {parsed.badge ? (
                          <span
                            className={cn(
                              "rounded-md border px-2 py-0.5 font-mono text-[11px] font-bold uppercase tracking-wider",
                              getSystemBadgeStyle(parsed.badge)
                            )}
                          >
                            {parsed.badge}
                          </span>
                        ) : (
                          <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-primary">
                            Evento de orden
                          </span>
                        )}
                      </div>
                      <span
                        suppressHydrationWarning
                        className="font-mono text-[10px] text-muted-foreground tabular-nums"
                      >
                        {formatearHora(msg.fecha_envio)}
                      </span>
                    </div>
                    <p className="text-xs text-foreground/90 leading-relaxed">
                      {adaptSystemTextForRole(parsed.body, remitenteTipo)}
                    </p>
                  </motion.div>
                </React.Fragment>
              );
            }

            const esMio = msg.remitente_tipo === remitenteTipo;
            const sameAsPrev =
              !showDateSep &&
              prevMsg !== null &&
              prevMsg.remitente_tipo === msg.remitente_tipo;
            const sameAsNext =
              nextMsg !== null &&
              nextDay === currentDay &&
              nextMsg.remitente_tipo === msg.remitente_tipo;

            const senderBadgeLabel =
              msg.remitente_tipo === "TECNICO"
                ? "Especialista"
                : msg.remitente_tipo === "ADMIN"
                  ? "Soporte Central"
                  : "Cliente";

            return (
              <React.Fragment key={msg.id_mensaje}>
                {showDateSep && (
                  <div className="flex items-center gap-3 py-2">
                    <div className="h-px flex-1 bg-border/70" />
                    <span
                      suppressHydrationWarning
                      className="font-mono text-[10px] font-semibold uppercase tracking-wider text-muted-foreground"
                    >
                      {currentDay}
                    </span>
                    <div className="h-px flex-1 bg-border/70" />
                  </div>
                )}

                <motion.div
                  initial={prefersReduced ? false : { opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.18 }}
                  className={cn(
                    "flex items-end gap-2.5 max-w-[88%] sm:max-w-[75%]",
                    esMio ? "ml-auto flex-row-reverse" : "mr-auto",
                    sameAsPrev && "!mt-1"
                  )}
                >
                  {/* Avatar alineado al pie del bloque de mensajes (estilo Intercom / iMessage) */}
                  {!esMio && (
                    <div
                      className={cn(
                        "size-8 rounded-xl flex items-center justify-center shrink-0 text-[11px] font-bold border",
                        sameAsNext
                          ? "invisible"
                          : msg.remitente_tipo === "TECNICO"
                            ? "bg-primary/12 text-primary border-primary/25"
                            : "bg-card text-foreground border-border shadow-2xs"
                      )}
                    >
                      {msg.remitente_tipo === "TECNICO" ? (
                        <Wrench className="w-3.5 h-3.5" />
                      ) : (
                        counterpartyInitials
                      )}
                    </div>
                  )}

                  <div
                    className={cn(
                      "flex flex-col min-w-0",
                      esMio ? "items-end" : "items-start"
                    )}
                  >
                    {!esMio && !sameAsPrev && (
                      <span className="text-[11px] font-semibold text-muted-foreground mb-1 px-1">
                        {nombreContraparte.split("↔")[0].trim()} ·{" "}
                        <span className="font-mono text-[10px] text-primary">
                          {senderBadgeLabel}
                        </span>
                      </span>
                    )}

                    <div
                      className={cn(
                        "px-4 py-2.5 text-[13.5px] leading-relaxed break-words space-y-2",
                        esMio
                          ? cn(
                              "bg-primary text-primary-foreground shadow-xs rounded-2xl",
                              !sameAsNext && "rounded-br-md"
                            )
                          : cn(
                              "bg-card text-foreground border border-border/90 shadow-2xs rounded-2xl",
                              !sameAsNext && "rounded-bl-md"
                            )
                      )}
                    >
                      {msg.imagen_url && (
                        <img
                          src={msg.imagen_url}
                          alt="Evidencia adjunta en el chat"
                          className="rounded-xl max-h-56 w-auto object-cover border border-white/15"
                        />
                      )}
                      <p className="whitespace-pre-wrap">{msg.mensaje}</p>
                    </div>

                    {!sameAsNext && (
                      <div
                        className={cn(
                          "flex items-center gap-1 text-[10px] text-muted-foreground tabular-nums mt-1 px-1",
                          esMio ? "justify-end" : "justify-start"
                        )}
                      >
                        <span suppressHydrationWarning>
                          {formatearHora(msg.fecha_envio)}
                        </span>
                        {esMio && (
                          <Check
                            className="w-3.5 h-3.5 text-muted-foreground ml-0.5"
                            aria-label="Enviado"
                          />
                        )}
                      </div>
                    )}
                  </div>
                </motion.div>
              </React.Fragment>
            );
          })
        )}

        {/* Tarjeta interactiva integrada estilo Tesla Service cuando hay presupuesto pendiente */}
        {showInlineQuoteCard && (
          <motion.div
            initial={prefersReduced ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="mx-auto max-w-xl rounded-2xl border border-amber-500/35 bg-card p-4 sm:p-5 shadow-sm space-y-3.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-border">
              <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                <Receipt className="w-3.5 h-3.5" aria-hidden="true" />
                Presupuesto listo para tu autorización
              </span>
              <span className="font-mono text-base font-bold text-foreground tabular-nums">
                ${orderContext.costoTotal.toLocaleString("es-MX", { minimumFractionDigits: 2 })} MXN
              </span>
            </div>
            {orderContext.diagnosticoTecnico && (
              <p className="text-xs text-muted-foreground leading-relaxed">
                &ldquo;{orderContext.diagnosticoTecnico}&rdquo;
              </p>
            )}
            <div className="grid grid-cols-2 gap-2.5">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={!!approvingInline}
                onClick={() => setConfirmRejectOpen(true)}
                className="h-9 rounded-xl border-destructive/35 text-destructive hover:bg-destructive/10 text-xs font-semibold cursor-pointer"
              >
                {approvingInline === "CANCELADO" ? (
                  <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Ban className="w-3.5 h-3.5 mr-1.5" aria-hidden="true" />
                )}
                Rechazar
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={!!approvingInline}
                onClick={() => handleInlineQuoteDecision("COTIZACIÓN ACEPTADA")}
                className="h-9 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
              >
                {approvingInline === "COTIZACIÓN ACEPTADA" ? (
                  <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                ) : (
                  <CheckCircle2 className="w-3.5 h-3.5 mr-1.5" />
                )}
                Aprobar ahora
              </Button>
            </div>
          </motion.div>
        )}
      </div>

      {/* Dock inferior unificado (Sugerencias flotantes + Compositor estilo Linear / Intercom) */}
      <div className="px-3.5 sm:px-5 pt-2.5 pb-3.5 bg-card border-t border-border/80 space-y-2.5 shrink-0">
        {showQuickReplies && (
          <div
            className="hide-scrollbar flex items-center gap-2 overflow-x-auto overscroll-x-contain pb-0.5 pr-6"
            style={{
              maskImage: "linear-gradient(to right, black 92%, transparent 100%)",
              WebkitMaskImage: "linear-gradient(to right, black 92%, transparent 100%)",
            }}
          >
            <button
              type="button"
              onClick={() => setShowQuickReplies(false)}
              title="Ocultar respuestas rápidas"
              className="inline-flex items-center gap-1 h-11 sm:h-8 rounded-full bg-primary/10 hover:bg-primary/15 px-3 font-mono text-[11px] font-semibold uppercase text-primary shrink-0 transition-colors cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              Sugerencias
            </button>
            {sugerencias.map((sug, i) => (
              <button
                key={i}
                type="button"
                onClick={() => {
                  setNuevoMensaje(sug);
                  textareaRef.current?.focus();
                }}
                disabled={enviando}
                title="Insertar respuesta rápida en el campo de texto"
                className="h-11 sm:h-8 text-xs font-medium text-muted-foreground hover:text-foreground bg-muted/50 hover:bg-muted border border-border/80 px-3.5 rounded-full transition-all shrink-0 disabled:opacity-50 cursor-pointer"
              >
                {sug}
              </button>
            ))}
          </div>
        )}

        {pendingImage && (
          <div className="flex items-center gap-3 rounded-xl border border-primary/25 bg-primary/5 p-2">
            <img
              src={pendingImage}
              alt="Vista previa de foto a enviar"
              className="size-12 rounded-lg object-cover border border-border shrink-0"
            />
            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold text-foreground">Fotografía lista para enviar</p>
              <p className="text-[11px] text-muted-foreground">
                Puedes añadir un comentario o enviarla directamente.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setPendingImage(null)}
              aria-label="Quitar fotografía adjunta"
              className="size-8 rounded-lg hover:bg-muted flex items-center justify-center text-muted-foreground hover:text-destructive cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        )}

        <form
          onSubmit={handleEnviar}
          className="rounded-2xl border border-input bg-background/80 focus-within:bg-background focus-within:border-primary focus-within:ring-4 focus-within:ring-primary/12 transition-all px-2.5 sm:px-3.5 py-1.5 flex items-end gap-1.5 sm:gap-2 shadow-2xs"
        >
          {!showQuickReplies && (
            <button
              type="button"
              onClick={() => setShowQuickReplies(true)}
              title="Mostrar sugerencias rápidas"
              aria-label="Mostrar sugerencias rápidas"
              className="h-11 w-11 sm:h-9 sm:w-9 rounded-xl text-muted-foreground hover:text-primary hover:bg-primary/10 flex items-center justify-center shrink-0 transition-colors cursor-pointer"
            >
              <Sparkles className="w-4 h-4" aria-hidden="true" />
            </button>
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handlePickPhoto}
            className="sr-only"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={enviando}
            title="Adjuntar foto de evidencia"
            aria-label="Adjuntar foto de evidencia"
            className="h-11 w-11 sm:h-9 sm:w-9 rounded-xl text-muted-foreground hover:text-primary hover:bg-primary/10 flex items-center justify-center shrink-0 transition-colors cursor-pointer"
          >
            <ImagePlus className="w-4 h-4" aria-hidden="true" />
          </button>

          <textarea
            ref={textareaRef}
            rows={1}
            value={nuevoMensaje}
            aria-label="Escribir mensaje sobre la orden"
            onChange={(e) => {
              setNuevoMensaje(e.target.value);
              e.target.style.height = "auto";
              const nextHeight = Math.min(e.target.scrollHeight, 112);
              e.target.style.height = `${nextHeight}px`;
              e.target.style.overflowY = e.target.scrollHeight > 112 ? "auto" : "hidden";
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                handleEnviar();
              }
            }}
            placeholder="Escribe un mensaje..."
            disabled={enviando}
            className="flex-1 min-w-0 min-h-[44px] sm:min-h-[38px] max-h-[112px] py-2.5 sm:py-2 leading-6 overflow-y-hidden bg-transparent text-sm text-foreground placeholder:text-muted-foreground outline-none resize-none"
          />

          <div className="flex items-center gap-2 shrink-0">
            <Button
              type="submit"
              disabled={enviando || (!nuevoMensaje.trim() && !pendingImage)}
              aria-label="Enviar mensaje"
              className="h-11 min-w-11 sm:h-9 sm:min-w-9 px-3.5 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground flex items-center justify-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-40 text-xs font-semibold shadow-xs transition-all"
            >
              {enviando ? (
                <Loader2 className="w-4 h-4 sm:w-3.5 sm:h-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <>
                  <Send className="w-4 h-4 sm:w-3.5 sm:h-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">Enviar</span>
                </>
              )}
            </Button>
          </div>
        </form>
      </div>

      <ConfirmDialog
        open={confirmClearOpen}
        onOpenChange={setConfirmClearOpen}
        title="¿Limpiar el historial de esta conversación?"
        description="Esta acción eliminará todos los mensajes registrados en la orden actual y no se puede deshacer."
        confirmLabel="Sí, limpiar historial"
        cancelLabel="Conservar mensajes"
        loading={limpiando}
        onConfirm={handleLimpiarChat}
      />

      <ConfirmDialog
        open={confirmRejectOpen}
        onOpenChange={setConfirmRejectOpen}
        title="¿Rechazar presupuesto y cancelar orden?"
        description="Al rechazar esta cotización, la orden pasará a estado CANCELADO de forma definitiva. Si prefieres negociar opciones, escribe en el chat antes de cancelar."
        confirmLabel="Sí, rechazar presupuesto"
        cancelLabel="Volver al chat"
        loading={approvingInline === "CANCELADO"}
        onConfirm={() => handleInlineQuoteDecision("CANCELADO")}
      />
    </div>
  );
}
