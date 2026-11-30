"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Link2,
  Loader2,
  MapPin,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Star,
  Store,
  Ticket,
  Truck,
  UserCog,
  Users,
  XCircle,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/ToastProvider";
import { cn } from "@/lib/utils";

export interface GateTallerOption {
  id_taller: number;
  razon_social: string;
  direccion: string;
  horario: string;
  telefono: string | null;
  servicioDomicilio: boolean;
  especialidades: string[];
  rating: number;
  tecnicosCount: number;
  visibilidadActiva: boolean;
  plan: string;
}

export interface GateSolicitudItem {
  id_solicitud: number;
  id_taller: number;
  tallerNombre: string;
  mensaje: string;
  estado: "PENDIENTE" | "APROBADA" | "RECHAZADA";
  creada_en: string;
  respondida_en: string | null;
  motivo_respuesta: string | null;
}

export interface VinculacionGatePayload {
  tecnicoNombre: string;
  tallerActual: {
    id_taller: number;
    razon_social: string;
    direccion: string;
    horario: string;
    telefono: string | null;
    rating: number;
    plan: string;
  } | null;
  talleresDisponibles: GateTallerOption[];
  misSolicitudes: GateSolicitudItem[];
}

export default function TecnicoVinculacionGateClient({
  initialData,
}: {
  initialData: VinculacionGatePayload;
}) {
  const router = useRouter();
  const toast = useToast();

  const [data, setData] = useState<VinculacionGatePayload>(initialData);
  const [query, setQuery] = useState("");
  const [inviteCode, setInviteCode] = useState("");
  const [joiningByCode, setJoiningByCode] = useState(false);
  const [requestingTallerId, setRequestingTallerId] = useState<number | null>(null);
  const [solicitudMsg, setSolicitudMsg] = useState("");
  const [sendingRequest, setSendingRequest] = useState(false);
  const [cancelingId, setCancelingId] = useState<number | null>(null);
  const [checkingLive, setCheckingLive] = useState(false);

  const pendientes = useMemo(
    () => data.misSolicitudes.filter((s) => s.estado === "PENDIENTE"),
    [data.misSolicitudes]
  );

  const fetchStatus = useCallback(
    async (manual = false) => {
      if (manual) setCheckingLive(true);
      try {
        const res = await fetch("/api/tecnico/vinculacion", { cache: "no-store" });
        if (!res.ok) return;
        const next: VinculacionGatePayload = await res.json();
        setData(next);
        if (next.tallerActual) {
          toast.success(
            "¡Solicitud aprobada!",
            `Ya formas parte de ${next.tallerActual.razon_social}. Abriendo tu portal operativo...`
          );
          router.replace("/tecnico");
          router.refresh();
        } else if (manual) {
          toast.info(
            "Estado actualizado",
            next.misSolicitudes.some((s) => s.estado === "PENDIENTE")
              ? "Tu solicitud sigue en revisión por el encargado del taller."
              : "Aún no tienes una sucursal asignada. Elige una abajo o ingresa un código."
          );
        }
      } catch {
        // silencioso en polling
      } finally {
        if (manual) setCheckingLive(false);
      }
    },
    [router, toast]
  );

  // Auto-desbloqueo en vivo cada 5 segundos cuando el taller o admin apruebe
  useEffect(() => {
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        fetchStatus(false);
      }
    }, 5000);
    return () => window.clearInterval(id);
  }, [fetchStatus]);

  const filteredTalleres = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return data.talleresDisponibles;
    return data.talleresDisponibles.filter((t) =>
      [t.razon_social, t.direccion, ...t.especialidades]
        .join(" ")
        .toLowerCase()
        .includes(q)
    );
  }, [data.talleresDisponibles, query]);

  const handleJoinByCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteCode.trim() || joiningByCode) return;
    setJoiningByCode(true);
    try {
      const res = await fetch("/api/tecnico/vinculacion", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "UNIRSE_POR_CODIGO",
          codigo: inviteCode.trim(),
        }),
      });
      const resData = await res.json();
      if (res.ok) {
        toast.success("¡Bienvenido a tu sucursal!", resData.message);
        router.replace("/tecnico");
        router.refresh();
      } else {
        toast.error("Código no válido", resData.error || "Verifica el código con el encargado.");
      }
    } catch {
      toast.error("Error de red", "No se pudo validar el código de invitación.");
    } finally {
      setJoiningByCode(false);
    }
  };

  const handleSendRequest = async (idTaller: number) => {
    if (sendingRequest) return;
    setSendingRequest(true);
    try {
      const res = await fetch("/api/tecnico/vinculacion", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "SOLICITAR_TALLER",
          id_taller: idTaller,
          mensaje: solicitudMsg.trim(),
        }),
      });
      const resData = await res.json();
      if (res.ok) {
        setRequestingTallerId(null);
        setSolicitudMsg("");
        toast.success("Solicitud enviada", resData.message);
        await fetchStatus(false);
        router.refresh();
      } else {
        toast.error("No se pudo enviar", resData.error || "Intenta nuevamente.");
      }
    } catch {
      toast.error("Error de conexión", "No se pudo enviar la solicitud.");
    } finally {
      setSendingRequest(false);
    }
  };

  const handleCancelRequest = async (idSolicitud: number) => {
    if (cancelingId !== null) return;
    setCancelingId(idSolicitud);
    try {
      const res = await fetch("/api/tecnico/vinculacion", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "CANCELAR_SOLICITUD",
          id_solicitud: idSolicitud,
        }),
      });
      const resData = await res.json();
      if (res.ok) {
        toast.info("Solicitud retirada", resData.message);
        await fetchStatus(false);
        router.refresh();
      } else {
        toast.error("No se pudo retirar", resData.error || "Intenta de nuevo.");
      }
    } catch {
      toast.error("Error de conexión", "No se pudo retirar la solicitud.");
    } finally {
      setCancelingId(null);
    }
  };

  const hasPending = pendientes.length > 0;

  const steps = [
    { label: "Cuenta técnica creada", done: true, active: false },
    { label: "Sucursal seleccionada", done: hasPending, active: !hasPending },
    { label: "Aprobación del dueño", done: false, active: hasPending },
    { label: "Portal operativo activo", done: false, active: false },
  ];

  return (
    <div className="space-y-6 pb-10">
      {/* Cabecera de Onboarding / Sala de Espera */}
      <motion.section
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
        className="rounded-2xl border border-border bg-card p-6 md:p-7 shadow-2xs space-y-6"
      >
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-amber-500/35 bg-amber-500/10 px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
              <span className="size-2 rounded-full bg-amber-500 animate-pulse" aria-hidden="true" />
              {hasPending ? "En espera de aprobación de sucursal" : "Paso requerido · Selección de sucursal"}
            </div>
            <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-foreground">
              Hola, {data.tecnicoNombre}.{" "}
              {hasPending
                ? "Tu solicitud está siendo revisada"
                : "Elige la sucursal donde trabajarás"}
            </h1>
            <p className="text-sm text-muted-foreground leading-relaxed">
              {hasPending
                ? "En cuanto el dueño del taller (o Administración Central) apruebe tu ingreso, tu Ruta de Servicios, Agenda, Mensajes y Stock de Refacciones se desbloquearán automáticamente aquí mismo."
                : "En LinkFix cada técnico opera respaldado por una sucursal verificada. Postúlate al taller que elijas (Vía A) o ingresa el código directo que te dio tu encargado (Vía B)."}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Button
              type="button"
              variant="outline"
              disabled={checkingLive}
              onClick={() => fetchStatus(true)}
              className="h-10 rounded-xl text-xs font-semibold cursor-pointer"
            >
              <RefreshCw
                className={cn("w-3.5 h-3.5 mr-1.5 text-primary", checkingLive && "animate-spin")}
                aria-hidden="true"
              />
              {checkingLive ? "Comprobando..." : "Verificar aprobación"}
            </Button>
            <Button
              asChild
              variant="ghost"
              className="h-10 rounded-xl text-xs font-semibold text-muted-foreground hover:text-foreground"
            >
              <Link href="/tecnico/perfil">
                <UserCog className="w-3.5 h-3.5 mr-1.5" aria-hidden="true" />
                Editar perfil y tema
              </Link>
            </Button>
          </div>
        </div>

        {/* Progreso de 4 pasos */}
        <div
          aria-label="Progreso de vinculación a sucursal"
          className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-border"
        >
          {steps.map((st, idx) => (
            <div
              key={st.label}
              className={cn(
                "rounded-xl border p-3 flex items-center gap-2.5 transition-colors",
                st.done
                  ? "border-emerald-500/30 bg-emerald-500/8"
                  : st.active
                    ? "border-primary/40 bg-primary/8"
                    : "border-border bg-muted/35 opacity-70"
              )}
            >
              <span
                className={cn(
                  "size-7 rounded-lg flex items-center justify-center font-mono text-xs font-bold shrink-0",
                  st.done
                    ? "bg-emerald-600 text-white"
                    : st.active
                      ? "bg-primary text-primary-foreground"
                      : "bg-muted text-muted-foreground"
                )}
              >
                {st.done ? <CheckCircle2 className="w-4 h-4" aria-hidden="true" /> : idx + 1}
              </span>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-foreground leading-tight truncate">
                  {st.label}
                </p>
                <p className="text-[10px] text-muted-foreground mt-0.5">
                  {st.done ? "Completado" : st.active ? "En curso" : "Siguiente paso"}
                </p>
              </div>
            </div>
          ))}
        </div>
      </motion.section>

      {/* Fila Superior: Solicitudes Activas + Código Directo (Vía B) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Bandeja de Solicitudes Enviadas */}
        <section className="lg:col-span-7 rounded-2xl border border-border bg-card shadow-2xs overflow-hidden">
          <div className="p-5 border-b border-border flex items-center justify-between gap-2">
            <div>
              <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-primary">
                Estado en tiempo real · Auto-verificación cada 5s
              </p>
              <h2 className="text-base font-bold text-foreground mt-0.5">
                Mis solicitudes de vinculación ({data.misSolicitudes.length})
              </h2>
            </div>
            {hasPending && (
              <Badge
                variant="outline"
                className="border-amber-500/35 bg-amber-500/10 text-amber-700 dark:text-amber-300 font-mono text-[10px]"
              >
                {pendientes.length} EN REVISIÓN
              </Badge>
            )}
          </div>

          {data.misSolicitudes.length === 0 ? (
            <div className="p-8 text-center space-y-2">
              <Store className="w-8 h-8 text-muted-foreground/50 mx-auto" aria-hidden="true" />
              <p className="text-sm font-semibold text-foreground">
                Todavía no has elegido una sucursal
              </p>
              <p className="text-xs text-muted-foreground max-w-md mx-auto">
                Selecciona cualquiera de los centros certificados LinkFix abajo para enviar tu solicitud, o canjea el código de invitación de tu taller a la derecha.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-border">
              {data.misSolicitudes.map((sol) => (
                <div
                  key={sol.id_solicitud}
                  className={cn(
                    "p-4 sm:p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-3",
                    sol.estado === "PENDIENTE" && "bg-amber-500/[0.03]"
                  )}
                >
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-foreground">
                        {sol.tallerNombre}
                      </span>
                      <Badge
                        variant="outline"
                        className={cn(
                          "font-mono text-[10px] uppercase",
                          sol.estado === "PENDIENTE"
                            ? "border-amber-500/35 bg-amber-500/10 text-amber-700 dark:text-amber-300"
                            : sol.estado === "APROBADA"
                              ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                              : "border-destructive/30 bg-destructive/10 text-destructive"
                        )}
                      >
                        {sol.estado === "PENDIENTE"
                          ? "Esperando respuesta"
                          : sol.estado === "APROBADA"
                            ? "Aprobada"
                            : "No aceptada"}
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground leading-relaxed">
                      &ldquo;{sol.mensaje}&rdquo;
                    </p>
                    {sol.motivo_respuesta && (
                      <p className="text-xs rounded-lg border border-border bg-muted/40 px-3 py-1.5 text-foreground">
                        <strong className="text-primary">Respuesta del taller:</strong>{" "}
                        {sol.motivo_respuesta}
                      </p>
                    )}
                    <p className="font-mono text-[10px] text-muted-foreground flex items-center gap-1.5">
                      <Clock className="w-3 h-3" aria-hidden="true" />
                      Enviada el{" "}
                      {new Date(sol.creada_en).toLocaleString("es-MX", {
                        day: "2-digit",
                        month: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </p>
                  </div>

                  {sol.estado === "PENDIENTE" && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={cancelingId === sol.id_solicitud}
                      onClick={() => handleCancelRequest(sol.id_solicitud)}
                      className="h-9 rounded-xl border-border text-xs font-semibold text-muted-foreground hover:text-destructive hover:border-destructive/40 shrink-0 cursor-pointer"
                    >
                      {cancelingId === sol.id_solicitud ? (
                        <Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" />
                      ) : (
                        <XCircle className="w-3.5 h-3.5 mr-1" aria-hidden="true" />
                      )}
                      Retirar
                    </Button>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Vía B: Acceso Instantáneo por Código */}
        <form
          onSubmit={handleJoinByCode}
          className="lg:col-span-5 rounded-2xl border border-primary/30 bg-primary/[0.04] p-5 sm:p-6 space-y-4 shadow-2xs"
        >
          <div className="flex items-start gap-3">
            <span className="size-10 rounded-xl bg-primary/15 text-primary flex items-center justify-center shrink-0">
              <Ticket className="w-5 h-5" aria-hidden="true" />
            </span>
            <div>
              <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-primary">
                Vía B · Acceso inmediato sin espera
              </p>
              <h2 className="text-base font-bold text-foreground mt-0.5">
                ¿Ya tienes el código del dueño?
              </h2>
            </div>
          </div>

          <p className="text-xs text-muted-foreground leading-relaxed">
            Si el dueño o gerente de tu sucursal ya te proporcionó el código de invitación de su equipo, ingrésalo abajo para activar tu portal técnico al instante.
          </p>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="gate-invite-code" className="text-xs font-semibold text-foreground">
                Código de invitación del taller
              </label>
              <button
                type="button"
                onClick={() => setInviteCode("LFX-TECHFIX-26")}
                className="font-mono text-[10px] text-primary hover:underline cursor-pointer"
              >
                Demo: LFX-TECHFIX-26
              </button>
            </div>
            <input
              id="gate-invite-code"
              type="text"
              value={inviteCode}
              onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
              placeholder="Ej. LFX-TECHFIX-26"
              className="w-full h-11 rounded-xl border border-input bg-background px-3.5 font-mono text-sm uppercase text-foreground outline-none focus:border-primary focus:ring-3 focus:ring-primary/15"
            />
          </div>

          <Button
            type="submit"
            disabled={!inviteCode.trim() || joiningByCode}
            className="w-full h-11 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-semibold cursor-pointer"
          >
            {joiningByCode ? (
              <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />
            ) : (
              <Link2 className="w-4 h-4 mr-1.5" aria-hidden="true" />
            )}
            Vincularme y entrar ahora
            <ArrowRight className="w-3.5 h-3.5 ml-1.5" aria-hidden="true" />
          </Button>

          <div className="pt-3 border-t border-border/80 flex items-center gap-2 text-[11px] text-muted-foreground">
            <ShieldCheck className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
            <span>
              También puedes esperar la aprobación del taller desde su panel <strong>Mis Técnicos</strong>.
            </span>
          </div>
        </form>
      </div>

      {/* Vía A: Directorio de Sucursales LinkFix */}
      <section className="rounded-2xl border border-border bg-card p-5 sm:p-6 space-y-5 shadow-2xs">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
          <div>
            <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-primary">
              Vía A · Postulación a sucursales verificadas
            </p>
            <h2 className="text-lg font-bold text-foreground mt-0.5">
              Elige un taller disponible en la plataforma ({filteredTalleres.length})
            </h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              Consulta especialidad, horario y tamaño del equipo antes de enviar tu solicitud.
            </p>
          </div>

          <label className="relative md:w-72">
            <span className="sr-only">Buscar sucursal por nombre, zona o especialidad</span>
            <Search
              className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar sucursal o especialidad..."
              className="w-full h-10 rounded-xl border border-input bg-background pl-9 pr-3 text-xs text-foreground placeholder:text-muted-foreground outline-none focus:border-primary"
            />
          </label>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredTalleres.map((t) => {
            const pendingReq = data.misSolicitudes.find(
              (s) => s.id_taller === t.id_taller && s.estado === "PENDIENTE"
            );
            const rejectedReq = data.misSolicitudes.find(
              (s) => s.id_taller === t.id_taller && s.estado === "RECHAZADA"
            );
            const isComposing = requestingTallerId === t.id_taller;

            return (
              <article
                key={t.id_taller}
                className={cn(
                  "rounded-2xl border p-4 sm:p-5 flex flex-col justify-between gap-4 transition-colors",
                  pendingReq
                    ? "border-amber-500/40 bg-amber-500/[0.04]"
                    : "border-border bg-background hover:border-primary/40"
                )}
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="text-sm font-bold text-foreground leading-snug">
                        {t.razon_social}
                      </h3>
                      {t.visibilidadActiva && (
                        <span className="inline-flex items-center gap-1 mt-1 rounded-md bg-primary/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-primary">
                          <Sparkles className="w-2.5 h-2.5" aria-hidden="true" />
                          Sucursal {t.plan}
                        </span>
                      )}
                    </div>
                    <span className="inline-flex items-center gap-0.5 rounded-lg bg-amber-500/12 px-2 py-1 font-mono text-xs font-bold text-amber-700 dark:text-amber-300 shrink-0 tabular-nums">
                      <Star className="w-3 h-3 fill-amber-400 text-amber-400" aria-hidden="true" />
                      {t.rating.toFixed(1)}
                    </span>
                  </div>

                  <div className="space-y-1 text-xs text-muted-foreground">
                    <p className="flex items-start gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-primary shrink-0 mt-0.5" aria-hidden="true" />
                      <span className="line-clamp-2">{t.direccion}</span>
                    </p>
                    <p className="flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>{t.horario}</span>
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                    <span className="inline-flex items-center gap-1">
                      <Users className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
                      {t.tecnicosCount} especialista{t.tecnicosCount === 1 ? "" : "s"}
                    </span>
                    {t.servicioDomicilio && (
                      <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-medium">
                        <Truck className="w-3.5 h-3.5" aria-hidden="true" />
                        Rutas a domicilio
                      </span>
                    )}
                  </div>

                  {t.especialidades.length > 0 && (
                    <div className="flex flex-wrap gap-1 pt-0.5">
                      {t.especialidades.slice(0, 4).map((esp) => (
                        <span
                          key={esp}
                          className="rounded-md border border-border bg-card px-2 py-0.5 text-[10px] font-medium text-muted-foreground"
                        >
                          {esp}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="pt-3 border-t border-border">
                  {pendingReq ? (
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 dark:text-amber-300">
                        <Clock className="w-4 h-4 shrink-0" aria-hidden="true" />
                        Esperando aprobación
                      </span>
                      <button
                        type="button"
                        disabled={cancelingId === pendingReq.id_solicitud}
                        onClick={() => handleCancelRequest(pendingReq.id_solicitud)}
                        className="text-[11px] font-semibold text-muted-foreground hover:text-destructive underline underline-offset-4 cursor-pointer"
                      >
                        Retirar
                      </button>
                    </div>
                  ) : isComposing ? (
                    <div className="space-y-2.5">
                      <label htmlFor={`gate-msg-${t.id_taller}`} className="sr-only">
                        Mensaje de presentación para {t.razon_social}
                      </label>
                      <textarea
                        id={`gate-msg-${t.id_taller}`}
                        rows={3}
                        value={solicitudMsg}
                        onChange={(e) => setSolicitudMsg(e.target.value)}
                        placeholder="Ej. Tengo 4 años reparando laptops, pantallas OLED y microsoldadura. Disponibilidad inmediata."
                        className="w-full rounded-xl border border-input bg-card p-2.5 text-xs text-foreground outline-none focus:border-primary resize-none"
                      />
                      <div className="flex items-center gap-2">
                        <Button
                          type="button"
                          size="sm"
                          disabled={sendingRequest}
                          onClick={() => handleSendRequest(t.id_taller)}
                          className="flex-1 h-9 rounded-xl bg-primary text-primary-foreground text-xs font-semibold cursor-pointer"
                        >
                          {sendingRequest ? (
                            <Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" />
                          ) : (
                            <Send className="w-3.5 h-3.5 mr-1" aria-hidden="true" />
                          )}
                          Enviar solicitud
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() => {
                            setRequestingTallerId(null);
                            setSolicitudMsg("");
                          }}
                          className="h-9 rounded-xl text-xs cursor-pointer"
                        >
                          Cancelar
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <Button
                      type="button"
                      size="sm"
                      variant={rejectedReq ? "outline" : "default"}
                      onClick={() => {
                        setRequestingTallerId(t.id_taller);
                        setSolicitudMsg("");
                      }}
                      className="w-full h-10 rounded-xl text-xs font-semibold cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5 mr-1.5" aria-hidden="true" />
                      {rejectedReq ? "Volver a postularme" : "Postularme a esta sucursal"}
                    </Button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}
