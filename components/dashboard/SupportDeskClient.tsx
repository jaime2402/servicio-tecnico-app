"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  ExternalLink,
  Headphones,
  LifeBuoy,
  Loader2,
  Lock,
  MessageSquare,
  Plus,
  RotateCcw,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Store,
  User,
  Wrench,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/ToastProvider";
import { cn } from "@/lib/utils";
import type {
  EstadoTicket,
  PrioridadTicket,
  RolCreadorTicket,
} from "@/lib/mock-data";

export interface SerializedTicketMessage {
  id_mensaje: number;
  remitente_role: "CLIENTE" | "TECNICO" | "TALLER" | "ADMIN" | "SISTEMA";
  remitente_nombre: string;
  mensaje: string;
  nota_interna: boolean;
  fecha_envio: string;
}

export interface SerializedSupportTicket {
  id_ticket: number;
  folio: string;
  creador_role: RolCreadorTicket;
  creador_id: number;
  creador_nombre: string;
  creador_email: string;
  sucursal_nombre: string | null;
  id_servicio: number | null;
  categoria: string;
  prioridad: PrioridadTicket;
  estado: EstadoTicket;
  asunto: string;
  creado_en: string;
  actualizado_en: string;
  mensajes: SerializedTicketMessage[];
}

export interface SupportOrderOption {
  id_service: number;
  label: string;
}

const CATEGORIES_BY_ROLE: Record<RolCreadorTicket, string[]> = {
  CLIENTE: [
    "Garantía y Reclamos",
    "Pagos y Facturación CFDI",
    "Incidencia con Taller/Técnico",
    "Seguimiento de Orden",
    "Soporte de Cuenta",
  ],
  TECNICO: [
    "Vinculación de Sucursal",
    "Comisiones y Liquidaciones",
    "Disputa con Cliente / PIN",
    "Refacciones y Stock",
    "Soporte Técnico App",
  ],
  TALLER: [
    "Suscripción Pro/Partner y Facturación",
    "Verificación KYB / RFC",
    "Anuncios y Visibilidad",
    "Disputa de Orden / Técnico",
    "Configuración de Sucursal",
  ],
};

const FAQ_BY_ROLE: Record<
  RolCreadorTicket,
  { title: string; detail: string }[]
> = {
  CLIENTE: [
    {
      title: "¿Chat de orden o Ticket de Soporte?",
      detail:
        "Usa Mensajes para hablar con tu técnico sobre tu equipo. Abre un Ticket aquí si necesitas ayuda con pagos, facturas CFDI, garantías o mediación con un taller.",
    },
    {
      title: "Garantía digital de 90 días",
      detail:
        "Todas las reparaciones finalizadas en talleres verificados incluyen respaldo auditable mediante el código QR de tu equipo.",
    },
  ],
  TECNICO: [
    {
      title: "¿Tu sucursal tarda en aprobarte?",
      detail:
        "Puedes abrir un ticket de Vinculación incluso antes de estar activo en una sucursal y LinkFix HQ agilizará la validación con el gerente.",
    },
    {
      title: "Disputas de PIN o reprogramación",
      detail:
        "Nunca entregues un equipo sin validar el PIN de seguridad del titular; si el titular no está presente, documéntalo aquí para respaldo.",
    },
  ],
  TALLER: [
    {
      title: "Prioridad en facturación y KYB",
      detail:
        "Los talleres Pro y Partner cuentan con atención prioritaria para validación fiscal (RFC/KYB), revisión de anuncios y soporte de nómina técnica.",
    },
    {
      title: "Mediación de disputas",
      detail:
        "Si una orden requiere intervención de LinkFix HQ, vincula el folio de la orden al abrir el ticket para auditoría inmediata.",
    },
  ],
};

const ADMIN_MACROS = [
  {
    label: "Revisando caso",
    text: "Hola, gracias por comunicarte con Soporte LinkFix HQ. Ya estamos revisando tu caso junto con el área correspondiente y te actualizaremos en breve.",
  },
  {
    label: "Solicitar evidencia",
    text: "Para avanzar con tu solicitud, ¿podrías confirmarnos el folio exacto o detallar el comprobante/hora del incidente en este mismo hilo?",
  },
  {
    label: "Validación aprobada",
    text: "Confirmamos que la validación quedó aplicada en tu cuenta. Por favor recarga tu panel para ver reflejado el cambio y avísanos si necesitas algo más.",
  },
  {
    label: "Cierre cordial",
    text: "Hemos resuelto el punto reportado. Marcamos el ticket como resuelto; si requieres seguimiento adicional puedes reabrirlo en cualquier momento.",
  },
];

const STATUS_META: Record<
  EstadoTicket,
  { label: string; pill: string; dot: string }
> = {
  ABIERTO: {
    label: "Abierto",
    pill: "border-primary/35 bg-primary/10 text-primary",
    dot: "bg-primary",
  },
  EN_REVISION: {
    label: "En revisión",
    pill: "border-sky-500/35 bg-sky-500/10 text-sky-700 dark:text-sky-300",
    dot: "bg-sky-500",
  },
  ESPERANDO_USUARIO: {
    label: "Esperando respuesta",
    pill: "border-amber-500/35 bg-amber-500/10 text-amber-700 dark:text-amber-300",
    dot: "bg-amber-500",
  },
  RESUELTO: {
    label: "Resuelto",
    pill: "border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
    dot: "bg-emerald-500",
  },
};

const PRIORITY_META: Record<PrioridadTicket, { label: string; pill: string }> = {
  URGENTE: {
    label: "Urgente",
    pill: "border-destructive/40 bg-destructive/12 text-destructive",
  },
  ALTA: {
    label: "Alta",
    pill: "border-amber-500/40 bg-amber-500/12 text-amber-700 dark:text-amber-300",
  },
  MEDIA: {
    label: "Media",
    pill: "border-border bg-muted text-foreground",
  },
  BAJA: {
    label: "Baja",
    pill: "border-border bg-muted/60 text-muted-foreground",
  },
};

const ROLE_META: Record<
  RolCreadorTicket,
  { label: string; icon: typeof User; badge: string }
> = {
  CLIENTE: {
    label: "Cliente",
    icon: User,
    badge: "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  },
  TALLER: {
    label: "Taller",
    icon: Store,
    badge: "border-primary/30 bg-primary/10 text-primary",
  },
  TECNICO: {
    label: "Técnico",
    icon: Wrench,
    badge: "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300",
  },
};

function formatRelTime(iso: string) {
  const d = new Date(iso);
  const diffMin = Math.max(0, Math.floor((Date.now() - d.getTime()) / 60000));
  if (diffMin < 1) return "Ahora";
  if (diffMin < 60) return `Hace ${diffMin}m`;
  const hrs = Math.floor(diffMin / 60);
  if (hrs < 24) return `Hace ${hrs}h`;
  return d.toLocaleDateString("es-MX", { day: "2-digit", month: "short" });
}

export default function SupportDeskClient({
  userRole,
  initialTickets,
  ordenesDisponibles = [],
  onOpenOrderChat,
}: {
  userRole: "ADMIN" | "CLIENTE" | "TECNICO" | "TALLER";
  initialTickets: SerializedSupportTicket[];
  ordenesDisponibles?: SupportOrderOption[];
  onOpenOrderChat?: (idServicio: number) => void;
}) {
  const toast = useToast();
  const isAdmin = userRole === "ADMIN";
  const [tickets, setTickets] = useState<SerializedSupportTicket[]>(initialTickets);
  const [selectedId, setSelectedId] = useState<number | null>(
    initialTickets[0]?.id_ticket ?? null
  );
  const [mobileView, setMobileView] = useState<"list" | "detail">("list");

  // Filtros
  const [query, setQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState<"ALL" | RolCreadorTicket>("ALL");
  const [statusFilter, setStatusFilter] = useState<"ACTIVE" | "ALL" | "RESUELTO">(
    "ACTIVE"
  );

  // Composer de respuesta
  const [replyText, setReplyText] = useState("");
  const [internalNote, setInternalNote] = useState(false);
  const [sending, setSending] = useState(false);
  const [updatingMeta, setUpdatingMeta] = useState(false);

  // Modal nuevo ticket (Cliente / Técnico / Taller)
  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [newCategoria, setNewCategoria] = useState(
    !isAdmin ? CATEGORIES_BY_ROLE[userRole][0] : ""
  );
  const [newPrioridad, setNewPrioridad] = useState<PrioridadTicket>("MEDIA");
  const [newOrderId, setNewOrderId] = useState<string>("");
  const [newAsunto, setNewAsunto] = useState("");
  const [newMensaje, setNewMensaje] = useState("");

  const messagesEndRef = useRef<HTMLDivElement>(null);

  const refreshTickets = useCallback(async () => {
    try {
      const res = await fetch("/api/soporte", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data.tickets)) {
        setTickets(data.tickets);
      }
    } catch {
      // silencioso
    }
  }, []);

  useEffect(() => {
    const interval = setInterval(() => {
      if (document.visibilityState === "visible") {
        void refreshTickets();
      }
    }, 4000);
    return () => clearInterval(interval);
  }, [refreshTickets]);

  const stats = useMemo(() => {
    const abiertos = tickets.filter((t) => t.estado === "ABIERTO").length;
    const urgentes = tickets.filter(
      (t) =>
        t.estado !== "RESUELTO" &&
        (t.prioridad === "URGENTE" || t.prioridad === "ALTA")
    ).length;
    const enCurso = tickets.filter(
      (t) => t.estado === "EN_REVISION" || t.estado === "ESPERANDO_USUARIO"
    ).length;
    const resueltos = tickets.filter((t) => t.estado === "RESUELTO").length;
    return { abiertos, urgentes, enCurso, resueltos };
  }, [tickets]);

  const filteredTickets = useMemo(() => {
    const q = query.trim().toLowerCase();
    return tickets.filter((t) => {
      if (isAdmin && roleFilter !== "ALL" && t.creador_role !== roleFilter) {
        return false;
      }
      if (statusFilter === "ACTIVE" && t.estado === "RESUELTO") return false;
      if (statusFilter === "RESUELTO" && t.estado !== "RESUELTO") return false;
      if (!q) return true;
      return [
        t.folio,
        t.asunto,
        t.categoria,
        t.creador_nombre,
        t.creador_email,
        t.sucursal_nombre || "",
        t.id_servicio ? `#${t.id_servicio}` : "",
      ]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [tickets, isAdmin, roleFilter, statusFilter, query]);

  const activeTicket =
    tickets.find((t) => t.id_ticket === selectedId) ?? filteredTickets[0] ?? null;

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [activeTicket?.id_ticket, activeTicket?.mensajes.length]);

  const handleCreateTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isAdmin) return;
    setCreating(true);
    try {
      const res = await fetch("/api/soporte", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          categoria: newCategoria,
          prioridad: newPrioridad,
          id_servicio: newOrderId ? parseInt(newOrderId, 10) : null,
          asunto: newAsunto,
          mensaje: newMensaje,
        }),
      });
      const data = await res.json();
      if (res.ok && data.ticket) {
        toast.success("Ticket enviado a Soporte HQ", data.message);
        setTickets((prev) => [data.ticket, ...prev]);
        setSelectedId(data.ticket.id_ticket);
        setStatusFilter("ACTIVE");
        setMobileView("detail");
        setCreateOpen(false);
        setNewAsunto("");
        setNewMensaje("");
        setNewOrderId("");
        setNewPrioridad("MEDIA");
      } else {
        toast.error("Revisa los campos", data.error || "No se pudo abrir el ticket.");
      }
    } catch {
      toast.error("Error de red", "No se pudo conectar con Soporte LinkFix.");
    } finally {
      setCreating(false);
    }
  };

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTicket || replyText.trim().length < 2) return;
    setSending(true);
    try {
      const res = await fetch("/api/soporte", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id_ticket: activeTicket.id_ticket,
          action: "RESPONDER",
          mensaje: replyText.trim(),
          nota_interna: isAdmin ? internalNote : false,
        }),
      });
      const data = await res.json();
      if (res.ok && data.ticket) {
        setTickets((prev) =>
          prev.map((t) => (t.id_ticket === data.ticket.id_ticket ? data.ticket : t))
        );
        setReplyText("");
        if (internalNote) {
          toast.info("Nota interna guardada", "Solo visible para el equipo de LinkFix HQ.");
        }
      } else {
        toast.error("Error", data.error || "No se pudo enviar el mensaje.");
      }
    } finally {
      setSending(false);
    }
  };

  const handleStatusChange = async (nextEstado: EstadoTicket) => {
    if (!activeTicket) return;
    setUpdatingMeta(true);
    try {
      const res = await fetch("/api/soporte", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id_ticket: activeTicket.id_ticket,
          action: "CAMBIAR_ESTADO",
          estado: nextEstado,
        }),
      });
      const data = await res.json();
      if (res.ok && data.ticket) {
        setTickets((prev) =>
          prev.map((t) => (t.id_ticket === data.ticket.id_ticket ? data.ticket : t))
        );
        toast.success("Estado actualizado", data.message);
      } else {
        toast.error("Error", data.error || "No se pudo actualizar estado.");
      }
    } finally {
      setUpdatingMeta(false);
    }
  };

  const handlePriorityChange = async (nextPrioridad: PrioridadTicket) => {
    if (!activeTicket || !isAdmin) return;
    setUpdatingMeta(true);
    try {
      const res = await fetch("/api/soporte", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id_ticket: activeTicket.id_ticket,
          action: "CAMBIAR_PRIORIDAD",
          prioridad: nextPrioridad,
        }),
      });
      const data = await res.json();
      if (res.ok && data.ticket) {
        setTickets((prev) =>
          prev.map((t) => (t.id_ticket === data.ticket.id_ticket ? data.ticket : t))
        );
        toast.info("Prioridad actualizada", data.message);
      }
    } finally {
      setUpdatingMeta(false);
    }
  };

  return (
    <div className="space-y-5 pb-6">
      {/* Encabezado (solo para portales Cliente / Técnico / Taller; Admin usa su header de pestañas) */}
      {!isAdmin && (
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1">
            <p className="font-mono text-[11px] font-semibold uppercase tracking-widest text-primary flex items-center gap-1.5">
              <LifeBuoy className="w-3.5 h-3.5" aria-hidden="true" />
              Mesa de Ayuda LinkFix HQ
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
              Centro de soporte y tickets
            </h1>
            <p className="text-sm text-muted-foreground max-w-2xl">
              {userRole === "CLIENTE"
                ? "Canal directo con el equipo de LinkFix para garantías, facturación CFDI, pagos o mediación con talleres."
                : userRole === "TALLER"
                  ? "Atención prioritaria para suscripciones Pro/Partner, validación KYB/RFC, anuncios y soporte operativo de tu sucursal."
                  : "Resuelve dudas sobre vinculación de sucursal, comisiones, validaciones de PIN o reportes de la aplicación."}
            </p>
          </div>

          <Dialog open={createOpen} onOpenChange={setCreateOpen}>
            <DialogTrigger asChild>
              <Button className="h-10 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-semibold shadow-xs cursor-pointer shrink-0">
                <Plus className="w-4 h-4 mr-1.5" aria-hidden="true" />
                Nuevo ticket de soporte
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[500px] rounded-2xl border border-border bg-card text-card-foreground">
              <DialogHeader>
                <DialogTitle className="text-lg font-bold text-foreground">
                  Abrir ticket con Soporte LinkFix HQ
                </DialogTitle>
                <DialogDescription>
                  Tu caso llegará directamente a la Mesa de Ayuda central con seguimiento por folio.
                </DialogDescription>
              </DialogHeader>

              <form onSubmit={handleCreateTicket} className="space-y-3.5 mt-1">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label htmlFor="sup-cat" className="text-xs font-semibold text-foreground">
                      Categoría *
                    </label>
                    <select
                      id="sup-cat"
                      value={newCategoria}
                      onChange={(e) => setNewCategoria(e.target.value)}
                      className="w-full h-10 rounded-xl border border-input bg-background px-3 text-xs font-medium text-foreground outline-none focus:border-primary"
                    >
                      {CATEGORIES_BY_ROLE[userRole].map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label htmlFor="sup-prio" className="text-xs font-semibold text-foreground">
                      Prioridad *
                    </label>
                    <select
                      id="sup-prio"
                      value={newPrioridad}
                      onChange={(e) =>
                        setNewPrioridad(e.target.value as PrioridadTicket)
                      }
                      className="w-full h-10 rounded-xl border border-input bg-background px-3 text-xs font-medium text-foreground outline-none focus:border-primary"
                    >
                      <option value="BAJA">Baja · Consulta general</option>
                      <option value="MEDIA">Media · Atención estándar</option>
                      <option value="ALTA">Alta · Afecta una orden o cobro</option>
                      <option value="URGENTE">Urgente · Bloqueo o disputa activa</option>
                    </select>
                  </div>
                </div>

                {ordenesDisponibles.length > 0 && (
                  <div className="space-y-1">
                    <label htmlFor="sup-ord" className="text-xs font-semibold text-foreground">
                      Vincular orden relacionada (opcional)
                    </label>
                    <select
                      id="sup-ord"
                      value={newOrderId}
                      onChange={(e) => setNewOrderId(e.target.value)}
                      className="w-full h-10 rounded-xl border border-input bg-background px-3 text-xs text-foreground outline-none focus:border-primary"
                    >
                      <option value="">Ninguna orden en específico</option>
                      {ordenesDisponibles.map((o) => (
                        <option key={o.id_service} value={o.id_service}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="space-y-1">
                  <label htmlFor="sup-asunto" className="text-xs font-semibold text-foreground">
                    Asunto breve *
                  </label>
                  <input
                    id="sup-asunto"
                    required
                    minLength={5}
                    maxLength={140}
                    value={newAsunto}
                    onChange={(e) => setNewAsunto(e.target.value)}
                    placeholder="Ej. Ayuda con factura CFDI o seguimiento de orden"
                    className="w-full h-10 rounded-xl border border-input bg-background px-3 text-xs text-foreground placeholder:text-muted-foreground outline-none focus:border-primary"
                  />
                </div>

                <div className="space-y-1">
                  <label htmlFor="sup-msg" className="text-xs font-semibold text-foreground">
                    Describe tu situación *
                  </label>
                  <textarea
                    id="sup-msg"
                    required
                    minLength={10}
                    rows={4}
                    value={newMensaje}
                    onChange={(e) => setNewMensaje(e.target.value)}
                    placeholder="Incluye detalles clave para que Soporte HQ pueda ayudarte desde la primera respuesta..."
                    className="w-full rounded-xl border border-input bg-background p-3 text-xs text-foreground placeholder:text-muted-foreground outline-none focus:border-primary resize-none"
                  />
                </div>

                <Button
                  type="submit"
                  disabled={creating}
                  className="w-full h-10 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-semibold cursor-pointer"
                >
                  {creating ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />
                      Enviando ticket...
                    </>
                  ) : (
                    "Crear ticket y enviar a Soporte HQ"
                  )}
                </Button>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      )}

      {/* KPIs de Mesa de Ayuda */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="rounded-2xl border border-border bg-card p-4 space-y-1 shadow-2xs">
          <div className="flex items-center justify-between text-xs text-muted-foreground font-medium">
            <span>Abiertos</span>
            <Headphones className="w-4 h-4 text-primary" aria-hidden="true" />
          </div>
          <p className="text-2xl font-bold text-foreground tabular-nums">{stats.abiertos}</p>
          <p className="text-[11px] text-muted-foreground">Pendientes de respuesta</p>
        </div>

        <div className="rounded-2xl border border-border bg-card p-4 space-y-1 shadow-2xs">
          <div className="flex items-center justify-between text-xs text-muted-foreground font-medium">
            <span>Alta / Urgente</span>
            <AlertCircle className="w-4 h-4 text-destructive" aria-hidden="true" />
          </div>
          <p className="text-2xl font-bold text-destructive tabular-nums">{stats.urgentes}</p>
          <p className="text-[11px] text-muted-foreground">Prioridad de atención SLA</p>
        </div>

        <div className="rounded-2xl border border-border bg-card p-4 space-y-1 shadow-2xs">
          <div className="flex items-center justify-between text-xs text-muted-foreground font-medium">
            <span>En seguimiento</span>
            <Clock className="w-4 h-4 text-amber-500" aria-hidden="true" />
          </div>
          <p className="text-2xl font-bold text-foreground tabular-nums">{stats.enCurso}</p>
          <p className="text-[11px] text-muted-foreground">En revisión o esperando</p>
        </div>

        <div className="rounded-2xl border border-border bg-card p-4 space-y-1 shadow-2xs">
          <div className="flex items-center justify-between text-xs text-muted-foreground font-medium">
            <span>Resueltos</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-500" aria-hidden="true" />
          </div>
          <p className="text-2xl font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
            {stats.resueltos}
          </p>
          <p className="text-[11px] text-muted-foreground">Casos cerrados con historial</p>
        </div>
      </div>

      {/* Barra de filtros */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {/* Filtro por estado */}
          <div
            role="tablist"
            aria-label="Filtrar tickets por estado"
            className="inline-flex items-center gap-1 rounded-xl bg-muted/70 p-1 border border-border/60"
          >
            {(
              [
                { id: "ACTIVE", label: "Activos" },
                { id: "ALL", label: "Todos" },
                { id: "RESUELTO", label: "Resueltos" },
              ] as const
            ).map((s) => {
              const active = statusFilter === s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setStatusFilter(s.id)}
                  className={cn(
                    "relative h-8 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer",
                    active ? "text-foreground" : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {active && (
                    <motion.span
                      layoutId={`sup-status-pill-${userRole}`}
                      transition={{ type: "spring", stiffness: 420, damping: 34 }}
                      aria-hidden="true"
                      className="absolute inset-0 rounded-lg bg-card border border-border shadow-2xs"
                    />
                  )}
                  <span className="relative z-10">{s.label}</span>
                </button>
              );
            })}
          </div>

          {/* Filtro por rol solicitante (solo ADMIN) */}
          {isAdmin && (
            <div
              role="tablist"
              aria-label="Filtrar tickets por rol de solicitante"
              className="inline-flex flex-wrap items-center gap-1 rounded-xl bg-muted/70 p-1 border border-border/60"
            >
              {(["ALL", "CLIENTE", "TALLER", "TECNICO"] as const).map((r) => {
                const active = roleFilter === r;
                return (
                  <button
                    key={r}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setRoleFilter(r)}
                    className={cn(
                      "relative h-8 px-2.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer",
                      active ? "text-foreground" : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {active && (
                      <motion.span
                        layoutId="sup-role-pill"
                        transition={{ type: "spring", stiffness: 420, damping: 34 }}
                        aria-hidden="true"
                        className="absolute inset-0 rounded-lg bg-card border border-border shadow-2xs"
                      />
                    )}
                    <span className="relative z-10">
                      {r === "ALL" ? "Todos los roles" : `${ROLE_META[r].label}s`}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <label className="relative w-full lg:w-72">
          <span className="sr-only">Buscar ticket por folio, asunto o usuario</span>
          <Search
            className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar SUP-1001, asunto o #orden..."
            className="w-full h-9 rounded-xl border border-input bg-card pl-9 pr-3 text-xs text-foreground placeholder:text-muted-foreground outline-none focus:border-primary"
          />
        </label>
      </div>

      {/* Workspace principal 3 columnas (Lista | Hilo | Inspector) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch min-h-[540px]">
        {/* Columna 1: Lista de tickets */}
        <div
          className={cn(
            "lg:col-span-4 rounded-2xl border border-border bg-card shadow-2xs overflow-hidden flex flex-col max-h-[640px]",
            mobileView === "detail" && "hidden lg:flex"
          )}
        >
          <div className="px-4 py-3 border-b border-border bg-muted/25 flex items-center justify-between">
            <span className="text-xs font-bold text-foreground">
              Bandeja de tickets ({filteredTickets.length})
            </span>
            <span className="font-mono text-[10px] text-emerald-600 dark:text-emerald-400">
              ● En vivo
            </span>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-border">
            {filteredTickets.length === 0 ? (
              <div className="p-10 text-center space-y-2">
                <LifeBuoy className="w-7 h-7 text-muted-foreground/60 mx-auto" aria-hidden="true" />
                <p className="text-xs font-bold text-foreground">Sin tickets en esta vista</p>
                <p className="text-[11px] text-muted-foreground">
                  {isAdmin
                    ? "Cambia los filtros para consultar tickets resueltos o de otros roles."
                    : "Cuando necesites apoyo de LinkFix HQ, crea un ticket desde el botón superior."}
                </p>
              </div>
            ) : (
              filteredTickets.map((t) => {
                const selected = activeTicket?.id_ticket === t.id_ticket;
                const stMeta = STATUS_META[t.estado];
                const prMeta = PRIORITY_META[t.prioridad];
                const rMeta = ROLE_META[t.creador_role];
                const lastMsg = t.mensajes[t.mensajes.length - 1];

                return (
                  <button
                    key={t.id_ticket}
                    type="button"
                    onClick={() => {
                      setSelectedId(t.id_ticket);
                      setMobileView("detail");
                    }}
                    className={cn(
                      "w-full text-left p-3.5 transition-colors space-y-2 cursor-pointer",
                      selected
                        ? "bg-primary/[0.06] border-l-2 border-l-primary"
                        : "hover:bg-muted/35"
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-mono text-[11px] font-bold text-primary">
                          {t.folio}
                        </span>
                        {isAdmin && (
                          <span
                            className={cn(
                              "rounded border px-1.5 py-0.5 font-mono text-[9.5px] font-bold uppercase",
                              rMeta.badge
                            )}
                          >
                            {rMeta.label}
                          </span>
                        )}
                        <span
                          className={cn(
                            "rounded border px-1.5 py-0.5 font-mono text-[9.5px] font-semibold uppercase",
                            prMeta.pill
                          )}
                        >
                          {prMeta.label}
                        </span>
                      </div>
                      <span className="font-mono text-[10px] text-muted-foreground shrink-0">
                        {formatRelTime(t.actualizado_en)}
                      </span>
                    </div>

                    <p className="text-xs font-bold text-foreground line-clamp-1">
                      {t.asunto}
                    </p>

                    <p className="text-[11px] text-muted-foreground line-clamp-1">
                      {isAdmin ? `${t.creador_nombre} · ` : ""}
                      {lastMsg ? lastMsg.mensaje : t.categoria}
                    </p>

                    <div className="flex items-center justify-between gap-2 pt-0.5">
                      <span className="text-[10px] font-medium text-muted-foreground truncate">
                        {t.categoria}
                      </span>
                      <span
                        className={cn(
                          "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold shrink-0",
                          stMeta.pill
                        )}
                      >
                        <span className={cn("size-1.5 rounded-full", stMeta.dot)} />
                        {stMeta.label}
                      </span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Columna 2 + 3: Hilo de conversación + Inspector */}
        <div
          className={cn(
            "lg:col-span-8 grid grid-cols-1 xl:grid-cols-12 gap-4",
            mobileView === "list" && "hidden lg:grid"
          )}
        >
          {!activeTicket ? (
            <div className="xl:col-span-12 rounded-2xl border border-border bg-card p-12 flex flex-col items-center justify-center text-center space-y-2">
              <Headphones className="w-9 h-9 text-muted-foreground/50" aria-hidden="true" />
              <p className="text-sm font-bold text-foreground">
                Selecciona un ticket para ver la conversación
              </p>
              <p className="text-xs text-muted-foreground max-w-sm">
                Aquí se concentra todo el historial auditable con Soporte LinkFix HQ separado de los chats operativos de órdenes.
              </p>
            </div>
          ) : (
            <>
              {/* Hilo central */}
              <div className="xl:col-span-8 rounded-2xl border border-border bg-card shadow-2xs flex flex-col overflow-hidden max-h-[640px]">
                {/* Header del ticket */}
                <div className="p-4 border-b border-border bg-muted/25 flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <button
                      type="button"
                      onClick={() => setMobileView("list")}
                      aria-label="Volver a la lista de tickets"
                      className="lg:hidden mt-0.5 size-8 rounded-lg border border-border bg-background flex items-center justify-center text-muted-foreground shrink-0 cursor-pointer"
                    >
                      <ArrowLeft className="w-4 h-4" />
                    </button>
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono text-xs font-bold text-primary">
                          {activeTicket.folio}
                        </span>
                        <Badge
                          variant="outline"
                          className={cn(
                            "font-mono text-[10px] uppercase",
                            STATUS_META[activeTicket.estado].pill
                          )}
                        >
                          {STATUS_META[activeTicket.estado].label}
                        </Badge>
                        {activeTicket.id_servicio && (
                          <span className="rounded-md border border-border bg-background px-1.5 py-0.5 font-mono text-[10px] font-semibold text-foreground">
                            Orden #{activeTicket.id_servicio}
                          </span>
                        )}
                      </div>
                      <h2 className="text-sm font-bold text-foreground leading-snug">
                        {activeTicket.asunto}
                      </h2>
                      <p className="text-[11px] text-muted-foreground">
                        {activeTicket.categoria} · Solicitante:{" "}
                        <strong className="text-foreground">
                          {activeTicket.creador_nombre}
                        </strong>
                      </p>
                    </div>
                  </div>

                  {!isAdmin && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={updatingMeta}
                      onClick={() =>
                        handleStatusChange(
                          activeTicket.estado === "RESUELTO" ? "ABIERTO" : "RESUELTO"
                        )
                      }
                      className="h-8 rounded-lg text-xs font-semibold shrink-0 cursor-pointer"
                    >
                      {activeTicket.estado === "RESUELTO" ? (
                        <>
                          <RotateCcw className="w-3.5 h-3.5 mr-1 text-primary" />
                          Reabrir
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5 mr-1 text-emerald-500" />
                          Marcar resuelto
                        </>
                      )}
                    </Button>
                  )}
                </div>

                {/* Mensajes */}
                <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-background/40">
                  {activeTicket.mensajes.map((msg) => {
                    if (msg.remitente_role === "SISTEMA") {
                      return (
                        <div key={msg.id_mensaje} className="flex justify-center">
                          <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-muted/70 px-3 py-1 text-[11px] text-muted-foreground">
                            <ShieldCheck className="w-3 h-3 text-primary shrink-0" />
                            {msg.mensaje}
                          </span>
                        </div>
                      );
                    }

                    if (msg.nota_interna) {
                      return (
                        <div
                          key={msg.id_mensaje}
                          className="rounded-xl border border-amber-500/35 bg-amber-500/10 p-3 space-y-1"
                        >
                          <div className="flex items-center justify-between gap-2 text-[10px] font-mono font-bold uppercase text-amber-700 dark:text-amber-300">
                            <span className="inline-flex items-center gap-1">
                              <Lock className="w-3 h-3" />
                              Nota interna HQ · {msg.remitente_nombre}
                            </span>
                            <span>{formatRelTime(msg.fecha_envio)}</span>
                          </div>
                          <p className="text-xs text-foreground leading-relaxed">
                            {msg.mensaje}
                          </p>
                        </div>
                      );
                    }

                    const isMine =
                      (isAdmin && msg.remitente_role === "ADMIN") ||
                      (!isAdmin && msg.remitente_role === userRole);

                    return (
                      <div
                        key={msg.id_mensaje}
                        className={cn(
                          "flex flex-col max-w-[86%] space-y-1",
                          isMine ? "ml-auto items-end" : "mr-auto items-start"
                        )}
                      >
                        <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground px-1">
                          <span className="font-semibold text-foreground/80">
                            {msg.remitente_role === "ADMIN"
                              ? `Soporte HQ · ${msg.remitente_nombre}`
                              : msg.remitente_nombre}
                          </span>
                          <span>·</span>
                          <span className="font-mono">{formatRelTime(msg.fecha_envio)}</span>
                        </div>
                        <div
                          className={cn(
                            "rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed shadow-2xs",
                            isMine
                              ? "bg-primary text-primary-foreground rounded-tr-sm"
                              : "bg-card border border-border text-foreground rounded-tl-sm"
                          )}
                        >
                          {msg.mensaje}
                        </div>
                      </div>
                    );
                  })}
                  <div ref={messagesEndRef} />
                </div>

                {/* Macros rápidas solo Admin */}
                {isAdmin && (
                  <div className="px-3.5 py-2 border-t border-border bg-muted/20 flex items-center gap-1.5 overflow-x-auto hide-scrollbar">
                    <span className="inline-flex items-center gap-1 font-mono text-[10px] uppercase text-muted-foreground shrink-0 mr-1">
                      <Sparkles className="w-3 h-3 text-primary" />
                      Macros:
                    </span>
                    {ADMIN_MACROS.map((m) => (
                      <button
                        key={m.label}
                        type="button"
                        onClick={() => setReplyText(m.text)}
                        className="rounded-lg border border-border bg-card hover:border-primary/40 hover:text-primary px-2.5 py-1 text-[11px] font-medium text-muted-foreground transition-colors whitespace-nowrap cursor-pointer"
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                )}

                {/* Composer */}
                <form
                  onSubmit={handleSendReply}
                  className={cn(
                    "p-3 border-t border-border space-y-2",
                    isAdmin && internalNote ? "bg-amber-500/[0.08]" : "bg-card"
                  )}
                >
                  {isAdmin && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setInternalNote(false)}
                        className={cn(
                          "h-7 px-2.5 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer",
                          !internalNote
                            ? "bg-primary/12 text-primary border border-primary/25"
                            : "text-muted-foreground hover:text-foreground"
                        )}
                      >
                        Respuesta pública
                      </button>
                      <button
                        type="button"
                        onClick={() => setInternalNote(true)}
                        className={cn(
                          "h-7 px-2.5 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer",
                          internalNote
                            ? "bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/35"
                            : "text-muted-foreground hover:text-foreground"
                        )}
                      >
                        <Lock className="w-3 h-3" />
                        Nota interna HQ
                      </button>
                    </div>
                  )}

                  <div className="flex items-end gap-2">
                    <textarea
                      rows={2}
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && !e.shiftKey) {
                          e.preventDefault();
                          void handleSendReply(e);
                        }
                      }}
                      placeholder={
                        isAdmin && internalNote
                          ? "Escribe una nota interna solo visible para administradores..."
                          : isAdmin
                            ? `Responder a ${activeTicket.creador_nombre}...`
                            : "Escribe tu respuesta para Soporte LinkFix HQ..."
                      }
                      className="flex-1 rounded-xl border border-input bg-background px-3 py-2 text-xs text-foreground placeholder:text-muted-foreground outline-none focus:border-primary resize-none"
                    />
                    <Button
                      type="submit"
                      disabled={sending || replyText.trim().length < 2}
                      className={cn(
                        "h-10 px-4 rounded-xl text-xs font-semibold cursor-pointer shrink-0",
                        isAdmin && internalNote
                          ? "bg-amber-500 hover:bg-amber-600 text-slate-950"
                          : "bg-primary hover:bg-primary/90 text-primary-foreground"
                      )}
                    >
                      {sending ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <>
                          <Send className="w-3.5 h-3.5 mr-1.5" />
                          {isAdmin && internalNote ? "Guardar nota" : "Enviar"}
                        </>
                      )}
                    </Button>
                  </div>
                </form>
              </div>

              {/* Inspector derecho del Ticket */}
              <aside className="xl:col-span-4 space-y-4">
                <div className="rounded-2xl border border-border bg-card p-4 space-y-4 shadow-2xs">
                  <p className="font-mono text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
                    Expediente del Ticket
                  </p>

                  <div className="space-y-2.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-muted-foreground">Rol solicitante</span>
                      <span
                        className={cn(
                          "rounded-md border px-2 py-0.5 font-mono text-[10px] font-bold uppercase",
                          ROLE_META[activeTicket.creador_role].badge
                        )}
                      >
                        {ROLE_META[activeTicket.creador_role].label}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-muted-foreground">Contacto</span>
                      <span className="font-medium text-foreground truncate max-w-[170px]">
                        {activeTicket.creador_email}
                      </span>
                    </div>
                    {activeTicket.sucursal_nombre && (
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-muted-foreground">Sucursal</span>
                        <span className="font-medium text-foreground truncate max-w-[170px]">
                          {activeTicket.sucursal_nombre}
                        </span>
                      </div>
                    )}
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-muted-foreground">Creado</span>
                      <span className="font-mono text-[11px] text-foreground">
                        {new Date(activeTicket.creado_en).toLocaleDateString("es-MX", {
                          day: "2-digit",
                          month: "short",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                    </div>
                  </div>

                  {/* Controles Admin de Estado y Prioridad */}
                  {isAdmin && (
                    <div className="space-y-3 pt-3 border-t border-border">
                      <div className="space-y-1">
                        <label
                          htmlFor="adm-t-status"
                          className="font-mono text-[10px] font-semibold uppercase text-muted-foreground"
                        >
                          Estado del caso
                        </label>
                        <select
                          id="adm-t-status"
                          disabled={updatingMeta}
                          value={activeTicket.estado}
                          onChange={(e) =>
                            handleStatusChange(e.target.value as EstadoTicket)
                          }
                          className="w-full h-9 rounded-xl border border-input bg-background px-2.5 text-xs font-semibold text-foreground outline-none focus:border-primary"
                        >
                          <option value="ABIERTO">Abierto</option>
                          <option value="EN_REVISION">En revisión HQ</option>
                          <option value="ESPERANDO_USUARIO">Esperando respuesta</option>
                          <option value="RESUELTO">Resuelto / Cerrado</option>
                        </select>
                      </div>

                      <div className="space-y-1">
                        <label
                          htmlFor="adm-t-prio"
                          className="font-mono text-[10px] font-semibold uppercase text-muted-foreground"
                        >
                          Prioridad SLA
                        </label>
                        <select
                          id="adm-t-prio"
                          disabled={updatingMeta}
                          value={activeTicket.prioridad}
                          onChange={(e) =>
                            handlePriorityChange(e.target.value as PrioridadTicket)
                          }
                          className="w-full h-9 rounded-xl border border-input bg-background px-2.5 text-xs font-semibold text-foreground outline-none focus:border-primary"
                        >
                          <option value="BAJA">Baja</option>
                          <option value="MEDIA">Media</option>
                          <option value="ALTA">Alta</option>
                          <option value="URGENTE">Urgente</option>
                        </select>
                      </div>
                    </div>
                  )}

                  {/* Vínculo a Orden si existe */}
                  {activeTicket.id_servicio && (
                    <div className="pt-3 border-t border-border space-y-2">
                      <p className="font-mono text-[10px] font-semibold uppercase text-muted-foreground">
                        Orden vinculada
                      </p>
                      <div className="flex flex-col gap-2">
                        {isAdmin && onOpenOrderChat && (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => onOpenOrderChat(activeTicket.id_servicio!)}
                            className="w-full h-9 rounded-xl text-xs font-semibold cursor-pointer"
                          >
                            <MessageSquare className="w-3.5 h-3.5 mr-1.5 text-primary" />
                            Auditar chat de Orden #{activeTicket.id_servicio}
                          </Button>
                        )}
                        <Button
                          asChild
                          size="sm"
                          variant="outline"
                          className="w-full h-9 rounded-xl text-xs font-semibold"
                        >
                          <Link
                            href={
                              userRole === "CLIENTE"
                                ? `/cliente/servicio/${activeTicket.id_servicio}`
                                : userRole === "TECNICO"
                                  ? `/tecnico/servicio/${activeTicket.id_servicio}`
                                  : `/verificar/${activeTicket.id_servicio}`
                            }
                          >
                            Ver expediente #{activeTicket.id_servicio}
                            <ExternalLink className="w-3 h-3 ml-1.5" />
                          </Link>
                        </Button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Guía rápida para usuarios no-Admin */}
                {!isAdmin && (
                  <div className="rounded-2xl border border-border bg-card p-4 space-y-3 shadow-2xs">
                    <p className="font-mono text-[10px] font-semibold uppercase tracking-widest text-primary">
                      Guía rápida de soporte
                    </p>
                    <div className="space-y-2.5">
                      {FAQ_BY_ROLE[userRole].map((item) => (
                        <div
                          key={item.title}
                          className="rounded-xl border border-border bg-muted/30 p-3 space-y-1"
                        >
                          <p className="text-xs font-bold text-foreground">{item.title}</p>
                          <p className="text-[11px] text-muted-foreground leading-relaxed">
                            {item.detail}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </aside>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
