"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  Award,
  Check,
  CheckCircle2,
  Copy,
  KeyRound,
  Loader2,
  Mail,
  Package,
  Phone,
  RefreshCw,
  Star,
  Truck,
  UserMinus,
  UserPlus,
  Users,
  XCircle,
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
import { useToast } from "@/components/ui/ToastProvider";
import { cn } from "@/lib/utils";

export interface TallerTeamMemberItem {
  id_tecnico: number;
  nombre: string;
  email: string;
  telefono: string | null;
  disponible: boolean;
  especialidades: string[];
  ordenesActivas: number;
  totalServicios: number;
  rating: number;
  facturacionCerrada?: number;
  comisionEstimada?: number;
  bonoCalidad?: boolean;
}

export interface TallerJoinRequestItem {
  id_solicitud: number;
  id_tecnico: number;
  tecnicoNombre: string;
  tecnicoEmail: string;
  tecnicoTelefono: string | null;
  especialidades: string[];
  mensaje: string;
  estado: "PENDIENTE" | "APROBADA" | "RECHAZADA";
  motivo_respuesta?: string | null;
  creada_en: string;
}

export interface TallerPartRequestItem {
  id_solicitud_ref: number;
  nombre_pieza: string;
  cantidad: number;
  id_servicio?: number | null;
  nota: string;
  estado: "PENDIENTE" | "EN_CAMINO" | "RECIBIDA";
  creada_en: string;
  tecnicoNombre: string;
}

export default function TallerTecnicosClient({
  tallerNombre,
  initialInviteCode,
  equipo,
  solicitudes,
  solicitudesRefacciones = [],
  todasEspecialidades,
}: {
  tallerNombre: string;
  initialInviteCode: string;
  equipo: TallerTeamMemberItem[];
  solicitudes: TallerJoinRequestItem[];
  solicitudesRefacciones?: TallerPartRequestItem[];
  todasEspecialidades: { id_especialidad: number; nombre: string }[];
}) {
  const router = useRouter();
  const toast = useToast();
  const [inviteCode, setInviteCode] = useState(initialInviteCode);
  const [copied, setCopied] = useState(false);
  const [regenerating, setRegenerating] = useState(false);
  const [busyReqId, setBusyReqId] = useState<number | null>(null);
  const [rejectTarget, setRejectTarget] = useState<TallerJoinRequestItem | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [showResolved, setShowResolved] = useState(false);
  const [busyPartId, setBusyPartId] = useState<number | null>(null);
  const [removeTarget, setRemoveTarget] = useState<TallerTeamMemberItem | null>(null);
  const [removing, setRemoving] = useState(false);

  // Refresco silencioso cada 8s para captar nuevas solicitudes entrantes en vivo
  useEffect(() => {
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        router.refresh();
      }
    }, 8000);
    return () => window.clearInterval(id);
  }, [router]);

  // Alta directa de técnico
  const [addOpen, setAddOpen] = useState(false);
  const [nom1, setNom1] = useState("");
  const [ap1, setAp1] = useState("");
  const [email, setEmail] = useState("");
  const [telefono, setTelefono] = useState("");
  const [password, setPassword] = useState("123456");
  const [espIds, setEspIds] = useState<number[]>([1]);
  const [adding, setAdding] = useState(false);

  const pendientes = solicitudes.filter((s) => s.estado === "PENDIENTE");
  const resueltas = solicitudes.filter((s) => s.estado !== "PENDIENTE");

  const handleResolvePartRequest = async (
    idSolRef: number,
    estado: "EN_CAMINO" | "RECIBIDA"
  ) => {
    setBusyPartId(idSolRef);
    try {
      const res = await fetch("/api/taller/dashboard", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "RESOLVER_REFACCION",
          id_solicitud_ref: idSolRef,
          estado,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        toast.success("Refacción actualizada", data.message);
        router.refresh();
      } else {
        toast.error("Error", data.error || "No se pudo actualizar el pedido.");
      }
    } finally {
      setBusyPartId(null);
    }
  };

  const handleCopyCode = () => {
    navigator.clipboard?.writeText(inviteCode);
    setCopied(true);
    toast.info("Código copiado", `Compártelo con tus técnicos para que se unan a ${tallerNombre}.`);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleRegenerateCode = async () => {
    setRegenerating(true);
    try {
      const res = await fetch("/api/taller/dashboard", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "REGENERAR_CODIGO" }),
      });
      const data = await res.json();
      if (res.ok && data.codigo_invitacion) {
        setInviteCode(data.codigo_invitacion);
        toast.success("Código regenerado", `Nuevo código: ${data.codigo_invitacion}`);
      }
    } finally {
      setRegenerating(false);
    }
  };

  const handleDecision = async (
    idSolicitud: number,
    decision: "APROBAR" | "RECHAZAR",
    motivoRespuesta?: string
  ) => {
    setBusyReqId(idSolicitud);
    try {
      const res = await fetch("/api/taller/dashboard", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "RESPONDER_SOLICITUD",
          id_solicitud: idSolicitud,
          decision,
          motivo_respuesta: motivoRespuesta,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        toast.success(
          decision === "APROBAR" ? "Técnico incorporado" : "Solicitud rechazada",
          data.message
        );
        setRejectTarget(null);
        setRejectReason("");
        router.refresh();
      } else {
        toast.error("Error", data.error || "No se pudo procesar la solicitud.");
      }
    } finally {
      setBusyReqId(null);
    }
  };

  const handleAddTech = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdding(true);
    try {
      const res = await fetch("/api/taller/dashboard", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "ALTA_TECNICO",
          nom_1: nom1,
          apellido_1: ap1,
          email,
          telefono,
          password,
          especialidadIds: espIds,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        toast.success("Técnico agregado", data.message);
        setAddOpen(false);
        setNom1("");
        setAp1("");
        setEmail("");
        setTelefono("");
        router.refresh();
      } else {
        toast.error("No se pudo agregar", data.error || "Revisa los campos.");
      }
    } finally {
      setAdding(false);
    }
  };

  const handleRemoveTech = async () => {
    if (!removeTarget) return;
    setRemoving(true);
    try {
      const res = await fetch("/api/taller/dashboard", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "DESVINCULAR_TECNICO",
          id_tecnico: removeTarget.id_tecnico,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        toast.info("Técnico desvinculado", data.message);
        setRemoveTarget(null);
        router.refresh();
      }
    } finally {
      setRemoving(false);
    }
  };

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-primary">
            Plantilla Técnica · {tallerNombre}
          </p>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-foreground mt-1">
            Mis Técnicos y Solicitudes
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Aprueba técnicos que solicitan unirse a tu taller o comparte tu código de invitación instantánea.
          </p>
        </div>

        <Button
          type="button"
          onClick={() => setAddOpen(true)}
          className="h-10 rounded-xl text-xs font-semibold w-fit"
        >
          <UserPlus className="w-4 h-4 mr-1.5" aria-hidden="true" />
          Dar de alta técnico
        </Button>
      </div>

      {/* Código de invitación instantánea (Vía B) */}
      <section className="rounded-2xl border border-primary/25 bg-primary/[0.04] p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="size-10 rounded-xl bg-primary/12 text-primary flex items-center justify-center shrink-0">
            <KeyRound className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <p className="text-sm font-bold text-foreground">
              Código de invitación directa de tu taller (Vía B)
            </p>
            <p className="text-xs text-muted-foreground mt-0.5 max-w-xl">
              Cualquier técnico que ingrese este código al registrarse o desde su perfil en LinkFix se vinculará automáticamente a {tallerNombre}.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <code className="rounded-xl border border-primary/30 bg-card px-4 h-10 inline-flex items-center font-mono text-sm font-bold tracking-wider text-primary">
            {inviteCode}
          </code>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleCopyCode}
            className="h-10 rounded-xl text-xs font-semibold"
          >
            {copied ? (
              <Check className="w-3.5 h-3.5 mr-1.5 text-emerald-500" aria-hidden="true" />
            ) : (
              <Copy className="w-3.5 h-3.5 mr-1.5" aria-hidden="true" />
            )}
            {copied ? "Copiado" : "Copiar"}
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            disabled={regenerating}
            onClick={handleRegenerateCode}
            aria-label="Regenerar código de invitación"
            title="Generar nuevo código"
            className="size-10 rounded-xl"
          >
            <RefreshCw
              className={cn("w-4 h-4", regenerating && "animate-spin")}
              aria-hidden="true"
            />
          </Button>
        </div>
      </section>

      {/* Bandeja de Solicitudes Pendientes (Vía A) */}
      <section className="rounded-2xl border border-border bg-card shadow-2xs overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-border flex items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-foreground">
              Solicitudes de vinculación de técnicos (Vía A)
            </h2>
            <p className="text-xs text-muted-foreground">
              Técnicos registrados en LinkFix que eligieron trabajar en tu sucursal.
            </p>
          </div>
          <Badge
            variant="outline"
            className={cn(
              "font-mono text-[11px]",
              pendientes.length > 0
                ? "border-amber-500/35 bg-amber-500/10 text-amber-700 dark:text-amber-400"
                : "text-muted-foreground"
            )}
          >
            {pendientes.length} {pendientes.length === 1 ? "pendiente" : "pendientes"}
          </Badge>
        </div>

        <div className="divide-y divide-border">
          {pendientes.length === 0 ? (
            <div className="p-8 text-center text-xs text-muted-foreground">
              No tienes solicitudes pendientes por revisar en este momento.
            </div>
          ) : (
            pendientes.map((sol) => (
              <div
                key={sol.id_solicitud}
                className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-amber-500/[0.03]"
              >
                <div className="space-y-2 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold text-foreground">
                      {sol.tecnicoNombre}
                    </span>
                    <span className="text-xs font-mono text-muted-foreground">
                      {sol.tecnicoEmail}
                    </span>
                    {sol.tecnicoTelefono && (
                      <span className="text-xs text-muted-foreground">· {sol.tecnicoTelefono}</span>
                    )}
                  </div>
                  <p className="text-xs text-foreground/90 leading-relaxed max-w-2xl">
                    &ldquo;{sol.mensaje}&rdquo;
                  </p>
                  {sol.especialidades.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {sol.especialidades.map((e) => (
                        <span
                          key={e}
                          className="rounded-md bg-primary/10 px-2 py-0.5 text-[11px] font-semibold text-primary"
                        >
                          {e}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={busyReqId === sol.id_solicitud}
                    onClick={() => {
                      setRejectTarget(sol);
                      setRejectReason("");
                    }}
                    className="h-10 rounded-xl border-destructive/30 text-destructive hover:bg-destructive/10 text-xs font-semibold cursor-pointer"
                  >
                    <XCircle className="w-3.5 h-3.5 mr-1.5" aria-hidden="true" />
                    Rechazar
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    disabled={busyReqId === sol.id_solicitud}
                    onClick={() => handleDecision(sol.id_solicitud, "APROBAR")}
                    className="h-10 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                  >
                    {busyReqId === sol.id_solicitud ? (
                      <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <CheckCircle2 className="w-3.5 h-3.5 mr-1.5" aria-hidden="true" />
                    )}
                    Aprobar e incorporar
                  </Button>
                </div>
              </div>
            ))
          )}
        </div>
        {resueltas.length > 0 && (
          <div className="border-t border-border bg-muted/25 px-4 sm:px-5 py-3 space-y-2">
            <button
              type="button"
              onClick={() => setShowResolved((v) => !v)}
              className="text-xs font-semibold text-primary hover:underline cursor-pointer"
            >
              {showResolved
                ? "Ocultar historial de solicitudes resueltas"
                : `Ver historial de solicitudes resueltas (${resueltas.length})`}
            </button>
            {showResolved && (
              <div className="space-y-2 pt-1">
                {resueltas.map((sol) => (
                  <div
                    key={sol.id_solicitud}
                    className="rounded-xl border border-border bg-card p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <span className="font-bold text-foreground">{sol.tecnicoNombre}</span>
                      <span className="text-muted-foreground ml-2 font-mono">{sol.tecnicoEmail}</span>
                      {sol.motivo_respuesta && (
                        <p className="text-muted-foreground mt-0.5">{sol.motivo_respuesta}</p>
                      )}
                    </div>
                    <Badge
                      variant="outline"
                      className={cn(
                        "font-mono text-[10px] uppercase w-fit",
                        sol.estado === "APROBADA"
                          ? "border-emerald-500/35 text-emerald-700 dark:text-emerald-300"
                          : "border-destructive/30 text-destructive"
                      )}
                    >
                      {sol.estado}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </section>

      {/* Pedidos de refacciones enviados por tus técnicos */}
      {solicitudesRefacciones.length > 0 && (
        <section className="rounded-2xl border border-border bg-card shadow-2xs overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-border flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <Package className="w-4 h-4 text-primary" aria-hidden="true" />
              <div>
                <h2 className="text-sm font-bold text-foreground">
                  Pedidos de refacciones de tu equipo ({solicitudesRefacciones.length})
                </h2>
                <p className="text-xs text-muted-foreground">
                  Marca el avance de compra o recepción para sumar automáticamente al stock del banco técnico.
                </p>
              </div>
            </div>
          </div>
          <div className="divide-y divide-border">
            {solicitudesRefacciones.map((req) => (
              <div
                key={req.id_solicitud_ref}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
              >
                <div className="space-y-0.5">
                  <p className="font-bold text-foreground">
                    {req.cantidad}× {req.nombre_pieza}
                    {req.id_servicio && (
                      <span className="ml-2 font-mono text-[11px] text-primary">
                        Orden #{req.id_servicio}
                      </span>
                    )}
                  </p>
                  <p className="text-muted-foreground">
                    Solicitó <strong>{req.tecnicoNombre}</strong> · {req.nota}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {req.estado === "PENDIENTE" && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={busyPartId === req.id_solicitud_ref}
                      onClick={() => handleResolvePartRequest(req.id_solicitud_ref, "EN_CAMINO")}
                      className="h-9 rounded-xl text-xs font-semibold cursor-pointer"
                    >
                      <Truck className="w-3.5 h-3.5 mr-1 text-primary" aria-hidden="true" />
                      En camino
                    </Button>
                  )}
                  {req.estado !== "RECIBIDA" ? (
                    <Button
                      type="button"
                      size="sm"
                      disabled={busyPartId === req.id_solicitud_ref}
                      onClick={() => handleResolvePartRequest(req.id_solicitud_ref, "RECIBIDA")}
                      className="h-9 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 mr-1" aria-hidden="true" />
                      Recibido (+Stock)
                    </Button>
                  ) : (
                    <Badge
                      variant="outline"
                      className="border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 font-mono text-[10px]"
                    >
                      EN ALMACÉN
                    </Badge>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Equipo Técnico Vinculado */}
      <section className="space-y-3">
        <h2 className="text-base font-bold text-foreground flex items-center gap-2">
          <Users className="w-4 h-4 text-primary" aria-hidden="true" />
          Equipo activo en {tallerNombre} ({equipo.length})
        </h2>

        {equipo.length === 0 ? (
          <div className="rounded-2xl border border-border bg-card p-10 text-center text-sm text-muted-foreground">
            Aún no hay técnicos vinculados a este taller. Comparte tu código de invitación o da de alta uno arriba.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {equipo.map((tec) => (
              <article
                key={tec.id_tecnico}
                className="rounded-2xl border border-border bg-card p-5 shadow-2xs flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="text-sm font-bold text-foreground truncate">{tec.nombre}</h3>
                      <p className="text-xs text-muted-foreground font-mono flex items-center gap-1.5 mt-0.5">
                        <Mail className="w-3 h-3" aria-hidden="true" />
                        {tec.email}
                      </p>
                      {tec.telefono && (
                        <p className="text-xs text-muted-foreground font-mono flex items-center gap-1.5 mt-0.5">
                          <Phone className="w-3 h-3" aria-hidden="true" />
                          {tec.telefono}
                        </p>
                      )}
                    </div>

                    <Badge
                      variant="outline"
                      className={cn(
                        "font-mono text-[10px] uppercase shrink-0",
                        tec.disponible
                          ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                          : "border-amber-500/35 bg-amber-500/10 text-amber-700 dark:text-amber-400"
                      )}
                    >
                      {tec.disponible ? "Disponible" : "Ocupado"}
                    </Badge>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {tec.especialidades.map((esp) => (
                      <span
                        key={esp}
                        className="inline-flex items-center gap-1 rounded-md border border-primary/20 bg-primary/8 px-2 py-0.5 text-[11px] font-semibold text-primary"
                      >
                        <Award className="w-3 h-3" aria-hidden="true" />
                        {esp}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="pt-3 border-t border-border space-y-2.5">
                  {/* Productividad y comisión sincronizada con Mis Reparaciones del Técnico */}
                  <div className="rounded-xl border border-border bg-muted/35 px-3 py-2 flex items-center justify-between gap-2 text-[11px]">
                    <span className="text-muted-foreground">
                      Comisión estimada{" "}
                      <span className="font-mono text-primary font-semibold">
                        ({tec.bonoCalidad ? "35% bono ★" : "30%"})
                      </span>
                    </span>
                    <span className="font-mono font-bold text-foreground tabular-nums">
                      ${(tec.comisionEstimada ?? 0).toLocaleString("es-MX")} MXN
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-3 text-muted-foreground">
                    <span className="inline-flex items-center gap-1 font-mono font-bold text-amber-600 dark:text-amber-400">
                      <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" aria-hidden="true" />
                      {tec.rating.toFixed(1)}
                    </span>
                    <span className="tabular-nums">{tec.ordenesActivas} activas</span>
                    <span className="tabular-nums">{tec.totalServicios} históricas</span>
                  </div>

                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setRemoveTarget(tec)}
                    className="h-9 rounded-lg text-xs text-muted-foreground hover:text-destructive hover:bg-destructive/10 cursor-pointer"
                  >
                    <UserMinus className="w-3.5 h-3.5 mr-1" aria-hidden="true" />
                    Desvincular
                  </Button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Modal Alta Directa de Técnico */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="sm:max-w-[460px] rounded-2xl bg-card border-border">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-foreground">
              Dar de alta técnico en {tallerNombre}
            </DialogTitle>
            <DialogDescription>
              El técnico quedará vinculado inmediatamente a tu sucursal con acceso al Portal Técnico.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleAddTech} className="space-y-3.5 pt-1">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label htmlFor="nt-nom1" className="text-xs font-semibold text-foreground">
                  Nombre *
                </label>
                <input
                  id="nt-nom1"
                  required
                  value={nom1}
                  onChange={(e) => setNom1(e.target.value)}
                  className="w-full h-10 rounded-xl border border-input bg-background px-3 text-xs text-foreground"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="nt-ap1" className="text-xs font-semibold text-foreground">
                  Apellido *
                </label>
                <input
                  id="nt-ap1"
                  required
                  value={ap1}
                  onChange={(e) => setAp1(e.target.value)}
                  className="w-full h-10 rounded-xl border border-input bg-background px-3 text-xs text-foreground"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label htmlFor="nt-email" className="text-xs font-semibold text-foreground">
                  Correo *
                </label>
                <input
                  id="nt-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full h-10 rounded-xl border border-input bg-background px-3 text-xs text-foreground"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="nt-tel" className="text-xs font-semibold text-foreground">
                  Teléfono
                </label>
                <input
                  id="nt-tel"
                  type="tel"
                  value={telefono}
                  onChange={(e) => setTelefono(e.target.value)}
                  className="w-full h-10 rounded-xl border border-input bg-background px-3 text-xs text-foreground"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label htmlFor="nt-pass" className="text-xs font-semibold text-foreground">
                Contraseña temporal *
              </label>
              <input
                id="nt-pass"
                type="text"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full h-10 rounded-xl border border-input bg-background px-3 font-mono text-xs text-foreground"
              />
            </div>

            <fieldset className="space-y-1.5">
              <legend className="text-xs font-semibold text-foreground">Especialidades</legend>
              <div className="flex flex-wrap gap-2">
                {todasEspecialidades.map((e) => {
                  const checked = espIds.includes(e.id_especialidad);
                  return (
                    <label
                      key={e.id_especialidad}
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs cursor-pointer",
                        checked
                          ? "border-primary/40 bg-primary/10 text-foreground"
                          : "border-border text-muted-foreground"
                      )}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setEspIds((prev) =>
                            prev.includes(e.id_especialidad)
                              ? prev.filter((id) => id !== e.id_especialidad)
                              : [...prev, e.id_especialidad]
                          )
                        }
                        className="accent-primary"
                      />
                      {e.nombre}
                    </label>
                  );
                })}
              </div>
            </fieldset>

            <Button
              type="submit"
              disabled={adding}
              className="w-full h-11 rounded-xl text-xs font-semibold uppercase tracking-wider"
            >
              {adding ? "Registrando..." : "Incorporar técnico a mi taller"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal Motivo de Rechazo (visible para el técnico en espera) */}
      <Dialog open={!!rejectTarget} onOpenChange={(o) => !o && setRejectTarget(null)}>
        <DialogContent className="sm:max-w-[420px] rounded-2xl bg-card border-border">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-foreground">
              Rechazar solicitud de {rejectTarget?.tecnicoNombre}
            </DialogTitle>
            <DialogDescription>
              Puedes añadir una breve nota explicativa que el técnico verá en su pantalla de vinculación.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3.5 pt-1">
            <textarea
              rows={3}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Ej. Por el momento nuestra plantilla está completa, te invitamos a postularte en otra sucursal."
              className="w-full rounded-xl border border-input bg-background p-3 text-xs text-foreground outline-none focus:border-primary resize-none"
            />
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setRejectTarget(null)}
                className="h-10 rounded-xl text-xs font-semibold cursor-pointer"
              >
                Cancelar
              </Button>
              <Button
                type="button"
                variant="destructive"
                disabled={!rejectTarget || busyReqId === rejectTarget?.id_solicitud}
                onClick={() =>
                  rejectTarget &&
                  handleDecision(rejectTarget.id_solicitud, "RECHAZAR", rejectReason.trim())
                }
                className="h-10 rounded-xl text-xs font-semibold cursor-pointer"
              >
                Confirmar rechazo
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!removeTarget}
        onOpenChange={(o) => !o && setRemoveTarget(null)}
        title={`¿Desvincular a ${removeTarget?.nombre || ""}?`}
        description="El técnico dejará de pertenecer a tu taller y podrá postularse a otro centro LinkFix."
        confirmLabel="Sí, desvincular"
        cancelLabel="Cancelar"
        variant="destructive"
        loading={removing}
        onConfirm={handleRemoveTech}
      />
    </div>
  );
}
