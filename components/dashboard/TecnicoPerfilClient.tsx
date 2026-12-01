"use client";

import { useState, useMemo, useEffect, useCallback, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  AlertTriangle,
  Award,
  Calendar,
  CheckCircle2,
  Clock,
  KeyRound,
  Laptop,
  Link2,
  Loader2,
  Mail,
  MapPin,
  MessageSquare,
  Palette,
  Phone,
  Radio,
  Reply,
  Save,
  Send,
  ShieldCheck,
  Sparkles,
  Star,
  Store,
  Ticket,
  Unlink,
  UserCog,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import AppearanceSettingsCard from "@/components/ui/AppearanceSettingsCard";
import { useToast } from "@/components/ui/ToastProvider";
import TechnicianScorecard, {
  renderRatingStars,
} from "@/components/dashboard/TechnicianScorecard";
import { cn } from "@/lib/utils";

export interface TecnicoResenaItem {
  id: number;
  id_servicio: number;
  estrellas: number;
  comentario: string;
  fecha: string | null;
  respuestaTecnico: string | null;
  fechaRespuesta: string | null;
  cliente: string;
  equipo: string;
}

export interface TecnicoPerfilData {
  id_tecnico: number;
  nom_1: string;
  nom_2: string;
  apellido_1: string;
  apellido_2: string;
  email: string;
  telefono: string;
  bio: string;
  disponible: boolean;
  idTaller?: number | null;
  tallerNombre: string;
  especialidadIds: number[];
  todasEspecialidades: { id_especialidad: number; nombre: string }[];
  totalServicios: number;
  serviciosFinalizados: number;
  resenas: TecnicoResenaItem[];
}

interface VinculacionData {
  tallerActual: {
    id_taller: number;
    razon_social: string;
    direccion: string;
    horario: string;
    rating: number;
  } | null;
  talleresDisponibles: {
    id_taller: number;
    razon_social: string;
    direccion: string;
    especialidades: string[];
    rating: number;
    tecnicosCount: number;
    visibilidadActiva: boolean;
  }[];
  misSolicitudes: {
    id_solicitud: number;
    id_taller: number;
    tallerNombre: string;
    mensaje: string;
    estado: "PENDIENTE" | "APROBADA" | "RECHAZADA";
    creada_en: string;
  }[];
}

type ProfileTab = "RATING" | "TALLER" | "APARIENCIA" | "DATOS" | "SEGURIDAD";

export default function TecnicoPerfilClient({
  initialProfile,
  initialTab = "RATING",
}: {
  initialProfile: TecnicoPerfilData;
  initialTab?: ProfileTab;
}) {
  const router = useRouter();
  const toast = useToast();
  const [profile, setProfile] = useState<TecnicoPerfilData>(initialProfile);
  const [activeTab, setActiveTab] = useState<ProfileTab>(initialTab);
  const [starFilter, setStarFilter] = useState<number | null>(null);
  const [togglingShift, setTogglingShift] = useState(false);

  // Vinculación con taller (Vía A y Vía B)
  const [vinculacion, setVinculacion] = useState<VinculacionData | null>(null);
  const [loadingVinculacion, setLoadingVinculacion] = useState(false);
  const [inviteCode, setInviteCode] = useState("");
  const [joiningByCode, setJoiningByCode] = useState(false);
  const [unlinking, setUnlinking] = useState(false);
  const [requestingTallerId, setRequestingTallerId] = useState<number | null>(null);
  const [solicitudMsg, setSolicitudMsg] = useState("");
  const [sendingRequest, setSendingRequest] = useState(false);

  // Reply to review state
  const [replyingId, setReplyingId] = useState<number | null>(null);
  const [replyDraft, setReplyDraft] = useState("");
  const prevReviewCountRef = useRef(initialProfile.resenas.length);

  const pollProfile = useCallback(async () => {
    try {
      const res = await fetch("/api/tecnico/perfil", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      if (data?.perfil) {
        const nextPerfil = data.perfil as TecnicoPerfilData;
        if (nextPerfil.resenas.length > prevReviewCountRef.current) {
          const newest = nextPerfil.resenas[0];
          toast.success(
            "¡Nueva reseña recibida!",
            newest
              ? `${newest.cliente} te calificó con ${newest.estrellas}★ en la Orden #${newest.id_servicio}.`
              : "Un cliente acaba de calificar tu servicio."
          );
          window.dispatchEvent(new CustomEvent("linkfix:status-updated"));
        }
        prevReviewCountRef.current = nextPerfil.resenas.length;
        setProfile(nextPerfil);
      }
    } catch {
      // silencioso
    }
  }, [toast]);

  useEffect(() => {
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void pollProfile();
      }
    }, 6000);
    const onFocus = () => void pollProfile();
    window.addEventListener("focus", onFocus);
    return () => {
      window.clearInterval(id);
      window.removeEventListener("focus", onFocus);
    };
  }, [pollProfile]);
  const [savingReply, setSavingReply] = useState(false);

  // Profile edit form
  const [nom1, setNom1] = useState(initialProfile.nom_1);
  const [nom2, setNom2] = useState(initialProfile.nom_2);
  const [ap1, setAp1] = useState(initialProfile.apellido_1);
  const [ap2, setAp2] = useState(initialProfile.apellido_2);
  const [telefono, setTelefono] = useState(initialProfile.telefono);
  const [bio, setBio] = useState(initialProfile.bio);
  const [espIds, setEspIds] = useState<number[]>(initialProfile.especialidadIds);
  const [savingProfile, setSavingProfile] = useState(false);

  // Password form
  const [passwordActual, setPasswordActual] = useState("");
  const [passwordNueva, setPasswordNueva] = useState("");
  const [passwordConfirm, setPasswordConfirm] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);

  const nombreCompleto = [profile.nom_1, profile.nom_2, profile.apellido_1, profile.apellido_2]
    .filter(Boolean)
    .join(" ");
  const iniciales = `${profile.nom_1?.[0] ?? "T"}${profile.apellido_1?.[0] ?? ""}`.toUpperCase();

  const especialidadesActivas = useMemo(
    () =>
      profile.todasEspecialidades
        .filter((e) => profile.especialidadIds.includes(e.id_especialidad))
        .map((e) => e.nombre),
    [profile.todasEspecialidades, profile.especialidadIds]
  );

  const filteredReviews = useMemo(() => {
    if (starFilter === null) return profile.resenas;
    return profile.resenas.filter((r) => Math.round(r.estrellas) === starFilter);
  }, [profile.resenas, starFilter]);

  const loadVinculacion = useCallback(async () => {
    setLoadingVinculacion(true);
    try {
      const res = await fetch("/api/tecnico/vinculacion", { cache: "no-store" });
      if (res.ok) {
        const data: VinculacionData = await res.json();
        setVinculacion(data);
        setProfile((prev) => ({
          ...prev,
          idTaller: data.tallerActual?.id_taller ?? null,
          tallerNombre: data.tallerActual?.razon_social || "Sin taller asignado",
        }));
      }
    } catch {
      toast.error("Error de red", "No se pudo consultar el directorio de talleres.");
    } finally {
      setLoadingVinculacion(false);
    }
  }, [toast]);

  useEffect(() => {
    if (activeTab === "TALLER" && !vinculacion && !loadingVinculacion) {
      loadVinculacion();
    }
  }, [activeTab, vinculacion, loadingVinculacion, loadVinculacion]);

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
      const data = await res.json();
      if (res.ok) {
        setInviteCode("");
        toast.success("Vinculado al taller", data.message);
        await loadVinculacion();
        router.refresh();
      } else {
        toast.error("Código inválido", data.error || "Verifica el código con el dueño del taller.");
      }
    } catch {
      toast.error("Error de red", "No se pudo validar el código de invitación.");
    } finally {
      setJoiningByCode(false);
    }
  };

  const handleSendJoinRequest = async (idTaller: number) => {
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
      const data = await res.json();
      if (res.ok) {
        setRequestingTallerId(null);
        setSolicitudMsg("");
        toast.success("Solicitud enviada", data.message);
        await loadVinculacion();
      } else {
        toast.error("No se pudo enviar", data.error || "Intenta nuevamente.");
      }
    } catch {
      toast.error("Error de red", "No se pudo enviar tu solicitud al taller.");
    } finally {
      setSendingRequest(false);
    }
  };

  const handleUnlinkTaller = async () => {
    if (unlinking) return;
    setUnlinking(true);
    try {
      const res = await fetch("/api/tecnico/vinculacion", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "DESVINCULARSE" }),
      });
      const data = await res.json();
      if (res.ok) {
        toast.info("Taller desvinculado", data.message);
        router.push("/tecnico/vincular");
        router.refresh();
      } else {
        toast.error("No se pudo desvincular", data.error || "Intenta nuevamente.");
      }
    } catch {
      toast.error("Error de red", "No se pudo procesar tu desvinculación.");
    } finally {
      setUnlinking(false);
    }
  };

  const handleToggleAvailability = async () => {
    if (togglingShift) return;
    setTogglingShift(true);
    try {
      const res = await fetch("/api/tecnico/perfil", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "TOGGLE_DISPONIBILIDAD",
          disponible: !profile.disponible,
        }),
      });
      const data = await res.json();
      if (res.ok && data.perfil) {
        setProfile(data.perfil);
        toast.success(
          data.disponible ? "Ahora estás Disponible" : "Estado cambiado a Ocupado",
          data.disponible
            ? "Tu perfil está activo para recibir nuevas órdenes de despacho."
            : "Despacho te verá en laboratorio/fuera de turno."
        );
        router.refresh();
      }
    } catch {
      toast.error("Error de red", "No se pudo actualizar tu disponibilidad.");
    } finally {
      setTogglingShift(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (espIds.length === 0) {
      toast.error("Especialidad requerida", "Selecciona al menos una especialidad acreditada.");
      return;
    }
    setSavingProfile(true);
    try {
      const res = await fetch("/api/tecnico/perfil", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "ACTUALIZAR_PERFIL",
          nom_1: nom1,
          nom_2: nom2,
          apellido_1: ap1,
          apellido_2: ap2,
          telefono,
          bio,
          especialidadIds: espIds,
        }),
      });
      const data = await res.json();
      if (res.ok && data.perfil) {
        setProfile(data.perfil);
        toast.success("Perfil actualizado", "Tus datos y especialidades ya son visibles.");
        router.refresh();
      } else {
        toast.error("No se pudo guardar", data.error || "Revisa los campos obligatorios.");
      }
    } catch {
      toast.error("Error de conexión", "No se pudo guardar el perfil.");
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (passwordNueva.length < 6) {
      toast.error("Contraseña muy corta", "Usa al menos 6 caracteres.");
      return;
    }
    if (passwordNueva !== passwordConfirm) {
      toast.error("No coinciden", "La confirmación debe coincidir con la nueva contraseña.");
      return;
    }
    setSavingPassword(true);
    try {
      const res = await fetch("/api/tecnico/perfil", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "CAMBIAR_PASSWORD",
          passwordActual,
          passwordNueva,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setPasswordActual("");
        setPasswordNueva("");
        setPasswordConfirm("");
        toast.success("Contraseña actualizada", "Usa tu nueva clave en tu próximo inicio de sesión.");
      } else {
        toast.error("Error de seguridad", data.error || "Verifica tu contraseña actual.");
      }
    } catch {
      toast.error("Error de conexión", "No se pudo actualizar la contraseña.");
    } finally {
      setSavingPassword(false);
    }
  };

  const handleReplySubmit = async (idResena: number) => {
    if (replyDraft.trim().length < 4 || savingReply) return;
    setSavingReply(true);
    try {
      const res = await fetch("/api/tecnico/perfil", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "RESPONDER_RESENA",
          id_resena: idResena,
          respuesta: replyDraft.trim(),
        }),
      });
      const data = await res.json();
      if (res.ok && data.perfil) {
        setProfile(data.perfil);
        setReplyingId(null);
        setReplyDraft("");
        toast.success("Respuesta publicada", "Tu respuesta ya es visible en el perfil.");
      } else {
        toast.error("No se pudo publicar", data.error || "Intenta nuevamente.");
      }
    } catch {
      toast.error("Error de conexión", "No se pudo publicar tu respuesta.");
    } finally {
      setSavingReply(false);
    }
  };

  return (
    <div className="space-y-6 pb-8">
      {/* Cabecera de Identidad + Disponibilidad Operativa */}
      <div className="rounded-2xl border border-border bg-card p-6 shadow-2xs space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex flex-col sm:flex-row sm:items-center gap-4 min-w-0">
            <div className="size-16 rounded-2xl bg-primary/10 border border-primary/20 text-primary font-bold text-xl flex items-center justify-center shrink-0">
              {iniciales}
            </div>
            <div className="space-y-1 min-w-0">
              <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-primary">
                Mi perfil de especialista
              </p>
              <h1 className="text-2xl font-bold tracking-tight text-foreground truncate">
                {nombreCompleto}
              </h1>
              <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground font-mono">
                <span className="inline-flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5" aria-hidden="true" />
                  {profile.email}
                </span>
                {profile.telefono && (
                  <span className="inline-flex items-center gap-1.5">
                    <Phone className="w-3.5 h-3.5" aria-hidden="true" />
                    {profile.telefono}
                  </span>
                )}
              </div>
            </div>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={profile.disponible}
            disabled={togglingShift}
            onClick={handleToggleAvailability}
            className={cn(
              "inline-flex items-center gap-2.5 h-11 px-4 rounded-xl border text-xs font-semibold transition-all cursor-pointer w-fit shrink-0",
              profile.disponible
                ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-500/15"
                : "border-amber-500/35 bg-amber-500/10 text-amber-700 dark:text-amber-400 hover:bg-amber-500/15"
            )}
          >
            <Radio
              className={cn("w-4 h-4", profile.disponible && "animate-pulse")}
              aria-hidden="true"
            />
            <span>
              {profile.disponible ? "Disponible / En turno" : "Ocupado / En laboratorio"}
            </span>
            <span
              aria-hidden="true"
              className={cn(
                "ml-1 inline-flex h-5 w-9 items-center rounded-full p-0.5 transition-colors",
                profile.disponible
                  ? "bg-emerald-600 justify-end"
                  : "bg-muted-foreground/40 justify-start"
              )}
            >
              <span className="size-4 rounded-full bg-white shadow-xs" />
            </span>
          </button>
        </div>

        {profile.bio && (
          <p className="text-xs text-muted-foreground leading-relaxed max-w-3xl">
            {profile.bio}
          </p>
        )}

        <div className="flex flex-wrap gap-2 pt-3 border-t border-border">
          <button
            type="button"
            onClick={() => setActiveTab("TALLER")}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer",
              profile.idTaller === null
                ? "border-amber-500/35 bg-amber-500/10 text-amber-700 dark:text-amber-400 hover:bg-amber-500/15"
                : "border-border bg-muted/50 text-foreground hover:border-primary/40"
            )}
          >
            <Store className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
            {profile.tallerNombre}
          </button>
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-muted/50 px-3 py-1.5 text-xs font-medium text-muted-foreground tabular-nums">
            <Laptop className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
            {profile.totalServicios}{" "}
            {profile.totalServicios === 1
              ? "reparación registrada"
              : "reparaciones registradas"}
          </span>
          {especialidadesActivas.map((esp) => (
            <span
              key={esp}
              className="inline-flex items-center gap-1.5 rounded-lg border border-primary/20 bg-primary/8 px-3 py-1.5 text-xs font-semibold text-primary"
            >
              <Award className="w-3.5 h-3.5" aria-hidden="true" />
              {esp}
            </span>
          ))}
        </div>
      </div>

      {/* Pestañas de Perfil */}
      <div
        role="tablist"
        aria-label="Secciones de Mi Perfil Técnico"
        className="flex flex-wrap items-center gap-1.5 rounded-xl bg-muted/70 p-1 w-fit"
      >
        {(
          [
            { id: "RATING", label: "Resumen y Rating", icon: Star },
            { id: "TALLER", label: "Mi Taller", icon: Store },
            { id: "APARIENCIA", label: "Apariencia y Temas", icon: Palette },
            { id: "DATOS", label: "Datos y Especialidades", icon: UserCog },
            { id: "SEGURIDAD", label: "Seguridad", icon: KeyRound },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              id={`perf-tab-${tab.id}`}
              role="tab"
              type="button"
              aria-selected={active}
              aria-controls="perf-panel"
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                "relative h-10 px-3.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer inline-flex items-center gap-1.5",
                active
                  ? "text-foreground"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              {active && (
                <motion.span
                  layoutId="tec-perfil-active-tab"
                  transition={{ type: "spring", stiffness: 420, damping: 34 }}
                  aria-hidden="true"
                  className="absolute inset-0 rounded-lg bg-card shadow-2xs border border-border"
                />
              )}
              <Icon className={cn("relative z-10 w-3.5 h-3.5", active && "text-primary")} aria-hidden="true" />
              <span className="relative z-10">{tab.label}</span>
            </button>
          );
        })}
      </div>

      <motion.div
        key={activeTab}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
        id="perf-panel"
        role="tabpanel"
        aria-labelledby={`perf-tab-${activeTab}`}
      >
        {activeTab === "RATING" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Scorecard compartido e interactivo */}
            <TechnicianScorecard
              title="Reputación global"
              reviews={profile.resenas}
              selectedStar={starFilter}
              onSelectStar={setStarFilter}
              className="lg:col-span-5 h-fit"
            />

            {/* Lista de reseñas con respuesta inline */}
            <div className="lg:col-span-7 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-foreground flex items-center gap-2">
                  <MessageSquare className="w-4 h-4 text-primary" aria-hidden="true" />
                  Evaluaciones de clientes ({filteredReviews.length})
                </h2>
              </div>

              {filteredReviews.length === 0 ? (
                <div className="rounded-2xl border border-border bg-card p-10 text-center space-y-2">
                  <Star className="w-7 h-7 text-muted-foreground mx-auto" aria-hidden="true" />
                  <p className="text-sm font-semibold text-foreground">
                    {starFilter !== null
                      ? `Sin reseñas de ${starFilter} estrellas`
                      : "Aún no tienes reseñas"}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {starFilter !== null
                      ? "Prueba limpiando el filtro de estrellas para ver todas tus evaluaciones."
                      : "Al finalizar servicios tus clientes podrán calificar tu trabajo."}
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {filteredReviews.map((res) => (
                    <article
                      key={res.id}
                      className="rounded-2xl border border-border bg-card p-5 space-y-3.5 shadow-2xs"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <h3 className="text-sm font-bold text-foreground">{res.cliente}</h3>
                          <p className="text-xs text-muted-foreground mt-0.5 flex items-center gap-1.5">
                            <ShieldCheck
                              className="w-3.5 h-3.5 text-emerald-500"
                              aria-hidden="true"
                            />
                            {res.equipo} ·{" "}
                            <Link
                              href={`/tecnico/servicio/${res.id_servicio}`}
                              className="font-mono text-primary hover:underline"
                            >
                              Orden #{res.id_servicio}
                            </Link>
                          </p>
                        </div>
                        <div
                          className="flex items-center gap-0.5 rounded-lg border border-border bg-muted/40 px-2 py-1"
                          aria-label={`${res.estrellas} de 5 estrellas`}
                        >
                          {renderRatingStars(res.estrellas)}
                        </div>
                      </div>

                      <p className="text-sm text-foreground/90 bg-muted/40 border border-border rounded-xl p-3.5 leading-relaxed">
                        &ldquo;{res.comentario}&rdquo;
                      </p>

                      {res.respuestaTecnico && replyingId !== res.id && (
                        <div className="rounded-xl border border-primary/20 bg-primary/5 p-3.5 space-y-1">
                          <p className="font-mono text-[10px] font-bold uppercase text-primary flex items-center gap-1">
                            <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                            Tu respuesta publicada
                          </p>
                          <p className="text-xs text-foreground leading-relaxed">
                            {res.respuestaTecnico}
                          </p>
                        </div>
                      )}

                      {replyingId === res.id ? (
                        <div className="space-y-2 pt-1">
                          <label htmlFor={`reply-${res.id}`} className="sr-only">
                            Escribir respuesta a la reseña de {res.cliente}
                          </label>
                          <textarea
                            id={`reply-${res.id}`}
                            rows={2}
                            value={replyDraft}
                            onChange={(e) => setReplyDraft(e.target.value)}
                            placeholder="Ej. ¡Muchas gracias por tu confianza! Recuerda que cuentas con 90 días de garantía."
                            className="w-full rounded-xl border border-input bg-background p-3 text-xs text-foreground outline-none focus:border-primary resize-none"
                          />
                          <div className="flex items-center justify-end gap-2">
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              onClick={() => {
                                setReplyingId(null);
                                setReplyDraft("");
                              }}
                              className="h-9 rounded-lg text-xs"
                            >
                              Cancelar
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              disabled={replyDraft.trim().length < 4 || savingReply}
                              onClick={() => handleReplySubmit(res.id)}
                              className="h-9 rounded-lg text-xs font-semibold"
                            >
                              {savingReply ? (
                                <Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" aria-hidden="true" />
                              ) : (
                                <Send className="w-3.5 h-3.5 mr-1" aria-hidden="true" />
                              )}
                              Publicar respuesta
                            </Button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-center justify-between gap-2 pt-2 border-t border-border">
                          <p className="text-[11px] text-muted-foreground flex items-center gap-1.5">
                            <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                            {res.fecha
                              ? new Date(res.fecha).toLocaleDateString("es-MX", {
                                  year: "numeric",
                                  month: "long",
                                  day: "numeric",
                                })
                              : "Fecha no disponible"}
                          </p>
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            onClick={() => {
                              setReplyingId(res.id);
                              setReplyDraft(res.respuestaTecnico || "");
                            }}
                            className="h-9 rounded-lg text-xs font-semibold text-primary hover:bg-primary/10"
                          >
                            <Reply className="w-3.5 h-3.5 mr-1" aria-hidden="true" />
                            {res.respuestaTecnico ? "Editar respuesta" : "Responder"}
                          </Button>
                        </div>
                      )}
                    </article>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === "TALLER" && (
          <div className="space-y-5">
            {loadingVinculacion && !vinculacion ? (
              <div className="rounded-2xl border border-border bg-card p-10 flex flex-col items-center justify-center gap-2 text-muted-foreground">
                <Loader2 className="w-6 h-6 animate-spin text-primary" />
                <span className="text-xs">Cargando directorio de talleres...</span>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                  {/* Estado de taller actual */}
                  <section className="lg:col-span-7 rounded-2xl border border-border bg-card p-5 space-y-4 shadow-2xs">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-primary">
                          Taller asignado actualmente
                        </p>
                        <h2 className="text-base font-bold text-foreground mt-0.5">
                          {vinculacion?.tallerActual
                            ? vinculacion.tallerActual.razon_social
                            : "Sin taller asignado todavía"}
                        </h2>
                      </div>
                      {vinculacion?.tallerActual ? (
                        <Badge className="bg-emerald-600 text-white font-mono text-[10px]">
                          VINCULADO
                        </Badge>
                      ) : (
                        <Badge
                          variant="outline"
                          className="border-amber-500/35 bg-amber-500/10 text-amber-700 dark:text-amber-400 font-mono text-[10px]"
                        >
                          INDEPENDIENTE
                        </Badge>
                      )}
                    </div>

                    {vinculacion?.tallerActual ? (
                      <div className="space-y-3">
                        <div className="rounded-xl border border-border bg-muted/35 p-4 space-y-1.5 text-xs">
                          <p className="flex items-start gap-2 text-foreground font-medium">
                            <MapPin className="w-4 h-4 text-primary shrink-0 mt-0.5" aria-hidden="true" />
                            <span>{vinculacion.tallerActual.direccion}</span>
                          </p>
                          <p className="flex items-center gap-2 text-muted-foreground">
                            <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            <span>{vinculacion.tallerActual.horario || "Lun–Sáb 09:00 – 19:00"}</span>
                          </p>
                          <p className="flex items-center gap-2 text-amber-600 dark:text-amber-400 font-semibold">
                            <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400 shrink-0" aria-hidden="true" />
                            <span>Rating del local: {vinculacion.tallerActual.rating.toFixed(1)}</span>
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                          <p className="text-xs text-muted-foreground">
                            El dueño de este taller puede asignarte órdenes locales desde su panel.
                          </p>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={unlinking}
                            onClick={handleUnlinkTaller}
                            className="h-9 rounded-xl border-destructive/30 text-destructive hover:bg-destructive/10 text-xs font-semibold cursor-pointer"
                          >
                            {unlinking ? (
                              <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                            ) : (
                              <Unlink className="w-3.5 h-3.5 mr-1.5" aria-hidden="true" />
                            )}
                            Desvincularme
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <div className="rounded-xl border border-amber-500/30 bg-amber-500/8 p-4 flex items-start gap-3 text-xs text-muted-foreground">
                        <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />
                        <p className="leading-relaxed">
                          Para trabajar en un centro LinkFix puedes usar un{" "}
                          <strong className="text-foreground">código de invitación (Vía B)</strong>{" "}
                          para vincularte al instante, o elegir cualquier taller del directorio y{" "}
                          <strong className="text-foreground">enviar una solicitud (Vía A)</strong>.
                        </p>
                      </div>
                    )}
                  </section>

                  {/* Vía B: Unirse por código */}
                  <form
                    onSubmit={handleJoinByCode}
                    className="lg:col-span-5 rounded-2xl border border-primary/25 bg-primary/[0.04] p-5 space-y-3.5 shadow-2xs"
                  >
                    <div className="flex items-center gap-2 text-primary">
                      <Ticket className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <h2 className="text-sm font-bold text-foreground">
                        Vía B · Ingreso rápido por código
                      </h2>
                    </div>
                    <p className="text-xs text-muted-foreground leading-relaxed">
                      Si el dueño del taller ya te compartió su código de invitación, ingrésalo aquí para vincularte al instante sin esperar aprobación.
                    </p>
                    <div className="space-y-1.5">
                      <label htmlFor="tec-invite-code" className="text-xs font-semibold text-foreground">
                        Código de invitación del taller
                      </label>
                      <input
                        id="tec-invite-code"
                        type="text"
                        value={inviteCode}
                        onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                        placeholder="Ej. LFX-XXXX-XX"
                        className="w-full h-11 rounded-xl border border-input bg-background px-3.5 font-mono text-sm uppercase text-foreground outline-none focus:border-primary"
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
                      Vincularme con código
                    </Button>
                  </form>
                </div>

                {/* Vía A: Directorio de talleres para postularse */}
                <section className="rounded-2xl border border-border bg-card p-5 space-y-4 shadow-2xs">
                  <div>
                    <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-primary">
                      Vía A · Postulación directa
                    </p>
                    <h2 className="text-base font-bold text-foreground mt-0.5">
                      Elige un taller de la plataforma para trabajar
                    </h2>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Envía tu solicitud al taller donde deseas colaborar. El encargado la aprobará desde su panel de técnicos.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {(vinculacion?.talleresDisponibles || []).map((t) => {
                      const isCurrent = vinculacion?.tallerActual?.id_taller === t.id_taller;
                      const pendingReq = (vinculacion?.misSolicitudes || []).find(
                        (s) => s.id_taller === t.id_taller && s.estado === "PENDIENTE"
                      );
                      const isComposing = requestingTallerId === t.id_taller;

                      return (
                        <article
                          key={t.id_taller}
                          className={cn(
                            "rounded-xl border p-4 flex flex-col justify-between gap-3",
                            isCurrent
                              ? "border-emerald-500/35 bg-emerald-500/5"
                              : "border-border bg-background"
                          )}
                        >
                          <div className="space-y-2">
                            <div className="flex items-start justify-between gap-2">
                              <h3 className="text-sm font-bold text-foreground leading-snug">
                                {t.razon_social}
                              </h3>
                              <span className="inline-flex items-center gap-0.5 rounded-md bg-amber-500/12 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-amber-700 dark:text-amber-400 shrink-0">
                                <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                                {t.rating.toFixed(1)}
                              </span>
                            </div>

                            <p className="text-xs text-muted-foreground flex items-start gap-1.5">
                              <MapPin className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                              <span className="line-clamp-2">{t.direccion}</span>
                            </p>

                            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
                              <span className="inline-flex items-center gap-1">
                                <Users className="w-3 h-3 text-primary" aria-hidden="true" />
                                {t.tecnicosCount} técnico{t.tecnicosCount === 1 ? "" : "s"}
                              </span>
                              {t.visibilidadActiva && (
                                <span className="inline-flex items-center gap-1 rounded-md bg-primary/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-primary">
                                  <Sparkles className="w-2.5 h-2.5" aria-hidden="true" />
                                  Destacado
                                </span>
                              )}
                            </div>

                            {t.especialidades.length > 0 && (
                              <div className="flex flex-wrap gap-1 pt-0.5">
                                {t.especialidades.slice(0, 3).map((esp) => (
                                  <span
                                    key={esp}
                                    className="rounded-md bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground"
                                  >
                                    {esp}
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>

                          <div className="pt-2 border-t border-border">
                            {isCurrent ? (
                              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                                <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                                Tu taller actual
                              </span>
                            ) : pendingReq ? (
                              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 dark:text-amber-400">
                                <Clock className="w-4 h-4" aria-hidden="true" />
                                Solicitud enviada (en revisión)
                              </span>
                            ) : isComposing ? (
                              <div className="space-y-2">
                                <textarea
                                  rows={2}
                                  value={solicitudMsg}
                                  onChange={(e) => setSolicitudMsg(e.target.value)}
                                  placeholder="Cuéntale brevemente tu experiencia (opcional)..."
                                  className="w-full rounded-lg border border-input bg-card p-2 text-xs text-foreground outline-none focus:border-primary resize-none"
                                />
                                <div className="flex items-center gap-1.5">
                                  <Button
                                    type="button"
                                    size="sm"
                                    disabled={sendingRequest}
                                    onClick={() => handleSendJoinRequest(t.id_taller)}
                                    className="flex-1 h-9 rounded-lg text-xs font-semibold cursor-pointer"
                                  >
                                    {sendingRequest ? (
                                      <Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" />
                                    ) : (
                                      <Send className="w-3.5 h-3.5 mr-1" />
                                    )}
                                    Enviar
                                  </Button>
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="ghost"
                                    onClick={() => {
                                      setRequestingTallerId(null);
                                      setSolicitudMsg("");
                                    }}
                                    className="h-9 rounded-lg text-xs cursor-pointer"
                                  >
                                    Cancelar
                                  </Button>
                                </div>
                              </div>
                            ) : (
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() => {
                                  setRequestingTallerId(t.id_taller);
                                  setSolicitudMsg("");
                                }}
                                className="w-full h-9 rounded-lg text-xs font-semibold cursor-pointer"
                              >
                                <Send className="w-3.5 h-3.5 mr-1.5 text-primary" aria-hidden="true" />
                                Solicitar unirme
                              </Button>
                            )}
                          </div>
                        </article>
                      );
                    })}
                  </div>
                </section>

                {/* Historial de solicitudes del técnico */}
                {vinculacion && vinculacion.misSolicitudes.length > 0 && (
                  <section className="rounded-2xl border border-border bg-card p-5 space-y-3 shadow-2xs">
                    <h2 className="text-sm font-bold text-foreground">
                      Historial de solicitudes enviadas ({vinculacion.misSolicitudes.length})
                    </h2>
                    <div className="divide-y divide-border">
                      {vinculacion.misSolicitudes.map((sol) => (
                        <div
                          key={sol.id_solicitud}
                          className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-foreground">{sol.tallerNombre}</p>
                            <p className="text-xs text-muted-foreground truncate mt-0.5">
                              &ldquo;{sol.mensaje}&rdquo;
                            </p>
                          </div>
                          <Badge
                            variant="outline"
                            className={cn(
                              "font-mono text-[10px] w-fit shrink-0",
                              sol.estado === "APROBADA"
                                ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                                : sol.estado === "RECHAZADA"
                                  ? "border-destructive/35 bg-destructive/10 text-destructive"
                                  : "border-amber-500/35 bg-amber-500/10 text-amber-700 dark:text-amber-400"
                            )}
                          >
                            {sol.estado}
                          </Badge>
                        </div>
                      ))}
                    </div>
                  </section>
                )}
              </>
            )}
          </div>
        )}

        {activeTab === "APARIENCIA" && <AppearanceSettingsCard />}

        {activeTab === "DATOS" && (
          <form
            onSubmit={handleSaveProfile}
            className="max-w-2xl rounded-2xl border border-border bg-card p-6 space-y-5 shadow-2xs"
          >
            <div>
              <h2 className="text-base font-bold text-foreground">
                Información profesional y especialidades
              </h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                Estos datos se muestran a clientes y al panel de despacho cuando te asignan órdenes.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label htmlFor="tec-nom1" className="text-xs font-semibold text-foreground">
                  Primer nombre *
                </label>
                <input
                  id="tec-nom1"
                  type="text"
                  required
                  value={nom1}
                  onChange={(e) => setNom1(e.target.value)}
                  className="w-full h-11 rounded-xl border border-input bg-background px-3.5 text-sm text-foreground outline-none focus:border-primary"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="tec-nom2" className="text-xs font-semibold text-foreground">
                  Segundo nombre
                </label>
                <input
                  id="tec-nom2"
                  type="text"
                  value={nom2}
                  onChange={(e) => setNom2(e.target.value)}
                  className="w-full h-11 rounded-xl border border-input bg-background px-3.5 text-sm text-foreground outline-none focus:border-primary"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="tec-ap1" className="text-xs font-semibold text-foreground">
                  Primer apellido *
                </label>
                <input
                  id="tec-ap1"
                  type="text"
                  required
                  value={ap1}
                  onChange={(e) => setAp1(e.target.value)}
                  className="w-full h-11 rounded-xl border border-input bg-background px-3.5 text-sm text-foreground outline-none focus:border-primary"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="tec-ap2" className="text-xs font-semibold text-foreground">
                  Segundo apellido
                </label>
                <input
                  id="tec-ap2"
                  type="text"
                  value={ap2}
                  onChange={(e) => setAp2(e.target.value)}
                  className="w-full h-11 rounded-xl border border-input bg-background px-3.5 text-sm text-foreground outline-none focus:border-primary"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="tec-tel" className="text-xs font-semibold text-foreground">
                Teléfono de contacto operativo
              </label>
              <input
                id="tec-tel"
                type="tel"
                value={telefono}
                onChange={(e) => setTelefono(e.target.value)}
                placeholder="993 210 4481"
                className="w-full h-11 rounded-xl border border-input bg-background px-3.5 text-sm text-foreground outline-none focus:border-primary"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="tec-bio" className="text-xs font-semibold text-foreground">
                Resumen profesional (visible al cliente)
              </label>
              <textarea
                id="tec-bio"
                rows={3}
                maxLength={280}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                className="w-full rounded-xl border border-input bg-background p-3 text-sm text-foreground outline-none focus:border-primary resize-none"
              />
            </div>

            <fieldset className="space-y-2.5">
              <legend className="text-xs font-semibold text-foreground">
                Especialidades técnicas acreditadas *
              </legend>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {profile.todasEspecialidades.map((esp) => {
                  const checked = espIds.includes(esp.id_especialidad);
                  return (
                    <label
                      key={esp.id_especialidad}
                      className={cn(
                        "flex items-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-medium cursor-pointer transition-colors",
                        checked
                          ? "border-primary/40 bg-primary/10 text-foreground"
                          : "border-border bg-muted/30 text-muted-foreground"
                      )}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setEspIds((prev) =>
                            prev.includes(esp.id_especialidad)
                              ? prev.filter((id) => id !== esp.id_especialidad)
                              : [...prev, esp.id_especialidad]
                          )
                        }
                        className="accent-primary size-4"
                      />
                      <span>{esp.nombre}</span>
                    </label>
                  );
                })}
              </div>
            </fieldset>

            <Button
              type="submit"
              disabled={savingProfile}
              className="h-11 px-5 rounded-xl bg-primary text-primary-foreground text-xs font-semibold uppercase tracking-wider"
            >
              {savingProfile ? (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" aria-hidden="true" />
              ) : (
                <Save className="w-4 h-4 mr-2" aria-hidden="true" />
              )}
              Guardar cambios de perfil
            </Button>
          </form>
        )}

        {activeTab === "SEGURIDAD" && (
          <form
            onSubmit={handleChangePassword}
            className="max-w-lg rounded-2xl border border-border bg-card p-6 space-y-4 shadow-2xs"
          >
            <div>
              <h2 className="text-base font-bold text-foreground">
                Seguridad y acceso de cuenta
              </h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                Actualiza tu contraseña periódicamente para proteger los expedientes de tus clientes.
              </p>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="pwd-actual" className="text-xs font-semibold text-foreground">
                Contraseña actual *
              </label>
              <input
                id="pwd-actual"
                type="password"
                required
                value={passwordActual}
                onChange={(e) => setPasswordActual(e.target.value)}
                className="w-full h-11 rounded-xl border border-input bg-background px-3.5 text-sm text-foreground outline-none focus:border-primary"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="pwd-nueva" className="text-xs font-semibold text-foreground">
                Nueva contraseña (mín. 6 caracteres) *
              </label>
              <input
                id="pwd-nueva"
                type="password"
                required
                minLength={6}
                value={passwordNueva}
                onChange={(e) => setPasswordNueva(e.target.value)}
                className="w-full h-11 rounded-xl border border-input bg-background px-3.5 text-sm text-foreground outline-none focus:border-primary"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="pwd-confirm" className="text-xs font-semibold text-foreground">
                Confirmar nueva contraseña *
              </label>
              <input
                id="pwd-confirm"
                type="password"
                required
                minLength={6}
                value={passwordConfirm}
                onChange={(e) => setPasswordConfirm(e.target.value)}
                className="w-full h-11 rounded-xl border border-input bg-background px-3.5 text-sm text-foreground outline-none focus:border-primary"
              />
            </div>

            <Button
              type="submit"
              disabled={savingPassword}
              className="h-11 px-5 rounded-xl bg-primary text-primary-foreground text-xs font-semibold uppercase tracking-wider"
            >
              {savingPassword ? (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" aria-hidden="true" />
              ) : (
                <KeyRound className="w-4 h-4 mr-2" aria-hidden="true" />
              )}
              Actualizar contraseña
            </Button>
          </form>
        )}
      </motion.div>
    </div>
  );
}
