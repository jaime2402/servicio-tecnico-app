"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  Check,
  CheckCircle2,
  Copy,
  Crown,
  ExternalLink,
  FileCheck2,
  FileText,
  Loader2,
  MapPin,
  Plus,
  Search,
  ShieldAlert,
  ShieldCheck,
  Star,
  Store,
  Truck,
  Wrench,
  XCircle,
} from "lucide-react";
import type { KybExpediente } from "@/lib/mock-data";
import MapaWrapper from "@/app/(dashboard)/admin/talleres/MapaWrapper";
import type { AdminTallerMapItem } from "@/app/(dashboard)/admin/talleres/MapaCentros";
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

export interface AdminTallerFullItem extends AdminTallerMapItem {
  rfc: string;
  documentos_validos: boolean;
  abierto: boolean;
  servicio_domicilio: boolean;
  horario: string;
  telefono: string;
  email_dueno: string;
  nombre_dueno?: string;
  codigo_invitacion: string;
  ordenes_activas: number;
  ordenes_totales: number;
  ingresos_liquidados: number;
  kyb_expediente?: KybExpediente | null;
}

type CentresViewMode = "ALL" | "TABLE" | "MAP" | "PENDING_KYB";

export default function AdminTalleresClient({
  talleres,
}: {
  talleres: AdminTallerFullItem[];
}) {
  const router = useRouter();
  const toast = useToast();
  const [view, setView] = useState<CentresViewMode>("ALL");
  const [query, setQuery] = useState("");
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [reviewTaller, setReviewTaller] = useState<AdminTallerFullItem | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [kybSubmitting, setKybSubmitting] = useState(false);

  const validadosCount = talleres.filter((t) => t.documentos_validos).length;
  const pendingKybCount = talleres.filter((t) => !t.documentos_validos).length;
  const abiertosCount = talleres.filter((t) => t.abierto).length;
  const totalTecnicosRed = talleres.reduce((acc, t) => acc + (t.tecnicos?.length ?? 0), 0);
  const paidCount = talleres.filter((t) => t.visibilidad_activa).length;

  const filtered = useMemo(() => {
    const base =
      view === "PENDING_KYB"
        ? talleres.filter((t) => !t.documentos_validos)
        : talleres;
    const q = query.trim().toLowerCase();
    if (!q) return base;
    return base.filter((t) =>
      [
        t.razon_social,
        t.rfc,
        t.email_dueno,
        t.nombre_dueno || "",
        t.codigo_invitacion,
        t.direcciones?.calle_numero || "",
      ]
        .join(" ")
        .toLowerCase()
        .includes(q)
    );
  }, [talleres, query, view]);

  const handleKybDecision = async (
    idTaller: number,
    action: "APROBAR_KYB" | "RECHAZAR_KYB"
  ) => {
    if (action === "RECHAZAR_KYB" && rejectReason.trim().length < 5) {
      toast.error(
        "Motivo requerido",
        "Escribe el motivo por el cual se deniega la cuenta (mínimo 5 caracteres)."
      );
      return;
    }
    setKybSubmitting(true);
    try {
      const res = await fetch("/api/admin/talleres", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id_taller: idTaller,
          action,
          motivo_rechazo: action === "RECHAZAR_KYB" ? rejectReason.trim() : undefined,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        toast.success(
          action === "APROBAR_KYB" ? "Taller aprobado" : "Solicitud denegada",
          data.message
        );
        setReviewTaller(null);
        setRejectReason("");
        router.refresh();
      } else {
        toast.error("Error", data.error || "No se pudo procesar la solicitud KYB.");
      }
    } finally {
      setKybSubmitting(false);
    }
  };

  const handleToggleBranchFlag = async (
    idTaller: number,
    action: "TOGGLE_DOCUMENTOS" | "TOGGLE_ABIERTO" | "TOGGLE_DOMICILIO"
  ) => {
    const key = `${idTaller}-${action}`;
    setBusyKey(key);
    try {
      const res = await fetch("/api/admin/talleres", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id_taller: idTaller, action }),
      });
      const data = await res.json();
      if (res.ok) {
        toast.success("Sucursal actualizada", data.message);
        router.refresh();
      } else {
        toast.error("Error", data.error || "No se pudo actualizar la sucursal.");
      }
    } finally {
      setBusyKey(null);
    }
  };

  const handleCreateBranch = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setCreating(true);
    const form = e.currentTarget;
    const payload = Object.fromEntries(new FormData(form));
    try {
      const res = await fetch("/api/admin/talleres", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (res.ok) {
        toast.success("Sucursal registrada", data.message);
        form.reset();
        setCreateOpen(false);
        router.refresh();
      } else {
        toast.error("No se pudo registrar", data.error || "Revisa los datos.");
      }
    } catch {
      toast.error("Error de red", "No fue posible dar de alta la sucursal.");
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="space-y-6 pb-8">
      {/* Cabecera */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <p className="font-mono text-[11px] font-semibold uppercase tracking-widest text-primary">
            Red Geográfica y Gobernanza KYB
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
            Centros LinkFix certificados
          </h1>
          <p className="text-sm text-muted-foreground max-w-2xl">
            Supervisa cobertura geoespacial, validación fiscal (RFC/KYB), estado operativo en vivo y códigos de vinculación técnica de cada taller afiliado.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button
            asChild
            variant="outline"
            className="h-10 rounded-xl border-border bg-card hover:bg-muted text-xs font-semibold"
          >
            <Link href="/admin/suscripciones">
              <Crown className="w-4 h-4 mr-1.5 text-primary" aria-hidden="true" />
              Planes y MRR
            </Link>
          </Button>

          <Dialog open={createOpen} onOpenChange={setCreateOpen}>
            <DialogTrigger asChild>
              <Button className="h-10 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-semibold cursor-pointer">
                <Plus className="w-4 h-4 mr-1.5" aria-hidden="true" />
                Alta de sucursal
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[480px] rounded-2xl border border-border bg-card text-card-foreground">
              <DialogHeader>
                <DialogTitle className="text-lg font-bold text-foreground">
                  Afiliar nueva sucursal LinkFix
                </DialogTitle>
                <DialogDescription>
                  Crea el perfil comercial, acceso de dueño de taller y código de invitación técnico.
                </DialogDescription>
              </DialogHeader>
              <form onSubmit={handleCreateBranch} className="space-y-3.5 mt-1">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-foreground" htmlFor="nb-razon">
                      Nombre comercial *
                    </label>
                    <input
                      id="nb-razon"
                      name="razon_social"
                      required
                      placeholder="Ej. MicroLab Tabasco Norte"
                      className="w-full h-10 rounded-xl border border-input bg-background px-3 text-xs text-foreground outline-none focus:border-primary"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-foreground" htmlFor="nb-rfc">
                      RFC Fiscal *
                    </label>
                    <input
                      id="nb-rfc"
                      name="rfc"
                      required
                      placeholder="MLT240115AB9"
                      className="w-full h-10 rounded-xl border border-input bg-background px-3 font-mono text-xs uppercase text-foreground outline-none focus:border-primary"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-foreground" htmlFor="nb-email">
                      Correo del titular (acceso Taller) *
                    </label>
                    <input
                      id="nb-email"
                      name="email_dueno"
                      type="email"
                      required
                      placeholder="gerencia@microlab.mx"
                      className="w-full h-10 rounded-xl border border-input bg-background px-3 text-xs text-foreground outline-none focus:border-primary"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-foreground" htmlFor="nb-pass">
                      Contraseña inicial *
                    </label>
                    <input
                      id="nb-pass"
                      name="password_dueno"
                      type="password"
                      minLength={6}
                      required
                      defaultValue="123456"
                      className="w-full h-10 rounded-xl border border-input bg-background px-3 text-xs text-foreground outline-none focus:border-primary"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-foreground" htmlFor="nb-dir">
                    Dirección física en Villahermosa / Región *
                  </label>
                  <input
                    id="nb-dir"
                    name="calle_numero"
                    required
                    placeholder="Av. Universidad 410, Col. Magisterial"
                    className="w-full h-10 rounded-xl border border-input bg-background px-3 text-xs text-foreground outline-none focus:border-primary"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-foreground" htmlFor="nb-tel">
                      Teléfono de atención
                    </label>
                    <input
                      id="nb-tel"
                      name="telefono"
                      placeholder="993 315 8899"
                      className="w-full h-10 rounded-xl border border-input bg-background px-3 text-xs text-foreground outline-none focus:border-primary"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-foreground" htmlFor="nb-plan">
                      Plan inicial
                    </label>
                    <select
                      id="nb-plan"
                      name="plan"
                      defaultValue="PRO"
                      className="w-full h-10 rounded-xl border border-input bg-background px-3 text-xs font-semibold text-foreground outline-none focus:border-primary"
                    >
                      <option value="FREE">Orgánico ($0/mes)</option>
                      <option value="PRO">Plan Pro ($499/mes)</option>
                      <option value="PARTNER">Plan Partner ($999/mes)</option>
                    </select>
                  </div>
                </div>

                <Button
                  type="submit"
                  disabled={creating}
                  className="w-full h-10 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-semibold cursor-pointer mt-2"
                >
                  {creating ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />
                      Registrando sede...
                    </>
                  ) : (
                    "Crear y verificar sucursal"
                  )}
                </Button>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* KPIs de Red */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-border bg-card p-5 space-y-1 shadow-2xs">
          <div className="flex items-center justify-between text-xs text-muted-foreground font-medium">
            <span>Sucursales afiliadas</span>
            <Store className="w-4 h-4 text-primary" aria-hidden="true" />
          </div>
          <p className="text-2xl font-bold text-foreground tabular-nums">{talleres.length}</p>
          <p className="text-xs text-muted-foreground">{abiertosCount} abiertas ahora mismo</p>
        </div>

        <div className="rounded-2xl border border-border bg-card p-5 space-y-1 shadow-2xs">
          <div className="flex items-center justify-between text-xs text-muted-foreground font-medium">
            <span>Verificación KYB / RFC</span>
            <FileCheck2 className="w-4 h-4 text-emerald-500" aria-hidden="true" />
          </div>
          <p className="text-2xl font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
            {validadosCount} / {talleres.length}
          </p>
          <p className="text-xs text-muted-foreground">Documentación fiscal auditada</p>
        </div>

        <div className="rounded-2xl border border-border bg-card p-5 space-y-1 shadow-2xs">
          <div className="flex items-center justify-between text-xs text-muted-foreground font-medium">
            <span>Especialistas en red</span>
            <Wrench className="w-4 h-4 text-primary" aria-hidden="true" />
          </div>
          <p className="text-2xl font-bold text-foreground tabular-nums">{totalTecnicosRed}</p>
          <p className="text-xs text-muted-foreground">Vinculados a centros activos</p>
        </div>

        <div className="rounded-2xl border border-border bg-card p-5 space-y-1 shadow-2xs">
          <div className="flex items-center justify-between text-xs text-muted-foreground font-medium">
            <span>Visibilidad Comercial</span>
            <Crown className="w-4 h-4 text-amber-500" aria-hidden="true" />
          </div>
          <p className="text-2xl font-bold text-foreground tabular-nums">{paidCount}</p>
          <p className="text-xs text-muted-foreground">Con suscripción Pro o Partner</p>
        </div>
      </div>

      {/* Selector de modo + buscador */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Modo de visualización de sucursales"
          className="inline-flex items-center gap-1 rounded-xl bg-muted/70 p-1 w-fit border border-border/60"
        >
          {(
            [
              { id: "ALL", label: "Mapa + Gobernanza" },
              { id: "PENDING_KYB", label: `Pendientes KYB (${pendingKybCount})` },
              { id: "TABLE", label: "Solo Tabla KYB" },
              { id: "MAP", label: "Solo Mapa GPS" },
            ] as const
          ).map((tab) => {
            const active = view === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setView(tab.id)}
                className={cn(
                  "relative h-9 px-3.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer",
                  active ? "text-foreground" : "text-muted-foreground hover:text-foreground"
                )}
              >
                {active && (
                  <motion.span
                    layoutId="admin-centres-view-pill"
                    transition={{ type: "spring", stiffness: 420, damping: 34 }}
                    aria-hidden="true"
                    className="absolute inset-0 rounded-lg bg-card border border-border shadow-2xs"
                  />
                )}
                <span className="relative z-10">{tab.label}</span>
              </button>
            );
          })}
        </div>

        <label className="relative w-full sm:w-72">
          <span className="sr-only">Buscar sucursal por nombre, RFC o código</span>
          <Search
            className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar sede, RFC o código LFX..."
            className="w-full h-10 rounded-xl border border-input bg-card pl-9 pr-3 text-xs text-foreground placeholder:text-muted-foreground outline-none focus:border-primary"
          />
        </label>
      </div>

      {/* Mapa interactivo */}
      {(view === "ALL" || view === "MAP") && <MapaWrapper talleres={filtered} />}

      {/* Tabla / Tarjetas de Supervisión Multi-Sede */}
      {(view === "ALL" || view === "TABLE" || view === "PENDING_KYB") && (
        <section className="rounded-2xl border border-border bg-card shadow-2xs overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-border bg-muted/25 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-foreground">
                Matriz de supervisión multi-sucursal y cumplimiento KYB
              </h2>
              <p className="text-xs text-muted-foreground">
                Valida documentación fiscal, controla operación en turno y consulta el código de invitación técnica de cada taller.
              </p>
            </div>
            <Badge variant="outline" className="font-mono text-[10px] border-border">
              {filtered.length} SEDES
            </Badge>
          </div>

          <div className="divide-y divide-border">
            {filtered.map((taller) => {
              const busyDoc = busyKey === `${taller.id_taller}-TOGGLE_DOCUMENTOS`;
              const busyOpen = busyKey === `${taller.id_taller}-TOGGLE_ABIERTO`;
              const busyDom = busyKey === `${taller.id_taller}-TOGGLE_DOMICILIO`;

              return (
                <div
                  key={taller.id_taller}
                  className="p-4 sm:p-5 flex flex-col xl:flex-row xl:items-center justify-between gap-4 hover:bg-muted/20 transition-colors"
                >
                  <div className="space-y-2 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-bold text-foreground">
                        {taller.razon_social}
                      </h3>
                      <span className="inline-flex items-center gap-1 rounded-md bg-amber-500/12 px-2 py-0.5 font-mono text-[11px] font-semibold text-amber-700 dark:text-amber-400 tabular-nums">
                        <Star
                          className={cn(
                            "w-3 h-3",
                            (taller.rating_promedio_calculado ?? 0) > 0
                              ? "fill-amber-400 text-amber-400"
                              : "text-muted-foreground"
                          )}
                          aria-hidden="true"
                        />
                        {(taller.rating_promedio_calculado ?? 0) > 0
                          ? taller.rating_promedio_calculado!.toFixed(1)
                          : "Sin calificaciones"}
                      </span>
                      <Badge
                        variant="outline"
                        className={cn(
                          "font-mono text-[10px] uppercase",
                          taller.plan_suscripcion === "PARTNER"
                            ? "border-primary/35 bg-primary/10 text-primary"
                            : taller.plan_suscripcion === "PRO"
                              ? "border-amber-500/35 bg-amber-500/10 text-amber-700 dark:text-amber-300"
                              : "border-border text-muted-foreground"
                        )}
                      >
                        Plan {taller.plan_suscripcion || "FREE"}
                      </Badge>
                      <button
                        type="button"
                        onClick={async () => {
                          await navigator.clipboard.writeText(taller.codigo_invitacion);
                          setCopiedId(taller.id_taller);
                          toast.info("Código copiado", taller.codigo_invitacion);
                          setTimeout(() => setCopiedId(null), 1800);
                        }}
                        className="inline-flex items-center gap-1 rounded-md border border-border bg-muted/60 hover:bg-muted px-2 py-0.5 font-mono text-[10px] font-semibold text-foreground cursor-pointer"
                        title="Copiar código de invitación para técnicos"
                      >
                        {copiedId === taller.id_taller ? (
                          <Check className="w-3 h-3 text-emerald-500" aria-hidden="true" />
                        ) : (
                          <Copy className="w-3 h-3 text-primary" aria-hidden="true" />
                        )}
                        {taller.codigo_invitacion}
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
                        {taller.direcciones?.calle_numero || "Villahermosa, Tab."}
                      </span>
                      <span className="font-mono">RFC: {taller.rfc}</span>
                      <span>Titular: {taller.email_dueno}</span>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 text-xs pt-0.5">
                      <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
                        Técnicos: <strong className="text-foreground">{taller.tecnicos?.length ?? 0}</strong>
                      </span>
                      <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
                        Órdenes activas:{" "}
                        <strong className="text-primary">{taller.ordenes_activas}</strong> /{" "}
                        {taller.ordenes_totales}
                      </span>
                      <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
                        Ingresos:{" "}
                        <strong className="text-emerald-600 dark:text-emerald-400">
                          ${taller.ingresos_liquidados.toLocaleString("es-MX")} MXN
                        </strong>
                      </span>
                    </div>
                  </div>

                  {/* Controles de gobernanza */}
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setReviewTaller(taller);
                        setRejectReason(taller.kyb_expediente?.motivo_rechazo || "");
                      }}
                      className={cn(
                        "h-9 px-3 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer",
                        !taller.documentos_validos
                          ? "border-primary bg-primary text-primary-foreground hover:bg-primary/90"
                          : "border-border bg-card text-foreground hover:bg-muted"
                      )}
                    >
                      <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                      Revisar expediente KYB
                    </button>

                    <button
                      type="button"
                      disabled={busyDoc}
                      onClick={() =>
                        handleToggleBranchFlag(taller.id_taller, "TOGGLE_DOCUMENTOS")
                      }
                      className={cn(
                        "h-9 px-3 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer",
                        taller.documentos_validos
                          ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                          : "border-amber-500/35 bg-amber-500/10 text-amber-700 dark:text-amber-300"
                      )}
                    >
                      {busyDoc ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : taller.documentos_validos ? (
                        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                      ) : (
                        <ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                      {taller.documentos_validos ? "KYB Validado" : "KYB Pendiente"}
                    </button>

                    <button
                      type="button"
                      disabled={busyOpen}
                      onClick={() => handleToggleBranchFlag(taller.id_taller, "TOGGLE_ABIERTO")}
                      className={cn(
                        "h-9 px-3 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer",
                        taller.abierto
                          ? "border-primary/30 bg-primary/10 text-primary"
                          : "border-border bg-muted text-muted-foreground"
                      )}
                    >
                      {busyOpen ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <span
                          className={cn(
                            "size-2 rounded-full",
                            taller.abierto ? "bg-emerald-500" : "bg-muted-foreground"
                          )}
                        />
                      )}
                      {taller.abierto ? "Abierto" : "Pausado"}
                    </button>

                    <button
                      type="button"
                      disabled={busyDom}
                      onClick={() =>
                        handleToggleBranchFlag(taller.id_taller, "TOGGLE_DOMICILIO")
                      }
                      className={cn(
                        "h-9 px-3 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer",
                        taller.servicio_domicilio
                          ? "border-border bg-card text-foreground hover:bg-muted"
                          : "border-border bg-muted/40 text-muted-foreground"
                      )}
                      title="Habilitar o desactivar recolección a domicilio"
                    >
                      <Truck className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
                      {taller.servicio_domicilio ? "Domicilio Sí" : "Solo Local"}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Modal de Revisión de Expediente KYB */}
      <Dialog
        open={Boolean(reviewTaller)}
        onOpenChange={(open) => {
          if (!open) {
            setReviewTaller(null);
            setRejectReason("");
          }
        }}
      >
        <DialogContent className="w-[calc(100vw-2rem)] sm:max-w-2xl max-h-[90dvh] overflow-y-auto overflow-x-hidden">
          {reviewTaller && (
            <>
              <DialogHeader className="pr-8">
                <DialogTitle className="flex items-center gap-2 break-words">
                  <ShieldCheck className="w-5 h-5 text-primary shrink-0" />
                  <span className="min-w-0 break-words">
                    Expediente KYB · {reviewTaller.razon_social}
                  </span>
                </DialogTitle>
                <DialogDescription>
                  Verifica los datos fiscales ante el SAT, identidad del responsable y evidencia física del taller antes de autorizar su publicación.
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-4 pt-2 text-xs min-w-0">
                {/* Datos generales y fiscales */}
                <div className="rounded-xl border border-border bg-muted/30 p-3.5 grid grid-cols-1 sm:grid-cols-2 gap-2.5 min-w-0">
                  <div className="min-w-0">
                    <span className="text-muted-foreground block">Razón social</span>
                    <strong className="text-foreground break-words">{reviewTaller.razon_social}</strong>
                  </div>
                  <div className="min-w-0">
                    <span className="text-muted-foreground block">RFC / Régimen</span>
                    <strong className="font-mono text-foreground break-words">
                      {reviewTaller.rfc} ·{" "}
                      {reviewTaller.kyb_expediente?.tipo_persona === "MORAL"
                        ? "Persona Moral"
                        : "Persona Física / RESICO"}
                    </strong>
                  </div>
                  <div className="min-w-0">
                    <span className="text-muted-foreground block">Titular / Representante</span>
                    <strong className="text-foreground break-words">
                      {reviewTaller.nombre_dueno || "No especificado"} ({reviewTaller.email_dueno})
                    </strong>
                  </div>
                  <div className="min-w-0">
                    <span className="text-muted-foreground block">Teléfono y Horario</span>
                    <strong className="text-foreground break-words">
                      {reviewTaller.telefono} · {reviewTaller.horario}
                    </strong>
                  </div>
                  <div className="sm:col-span-2">
                    <span className="text-muted-foreground block">Dirección y GPS</span>
                    <strong className="text-foreground">
                      {reviewTaller.direcciones?.calle_numero || "Sin dirección"}{" "}
                      {reviewTaller.direcciones?.coordenadas_gps
                        ? `(${reviewTaller.direcciones.coordenadas_gps})`
                        : ""}
                    </strong>
                  </div>
                  {reviewTaller.kyb_expediente?.clabe && (
                    <div className="sm:col-span-2">
                      <span className="text-muted-foreground block">CLABE interbancaria</span>
                      <strong className="font-mono text-foreground">
                        {reviewTaller.kyb_expediente.clabe}
                      </strong>
                    </div>
                  )}
                </div>

                {/* Documentos adjuntos */}
                <div className="space-y-2">
                  <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Documentación comprobatoria (México)
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {[
                      {
                        label: "Constancia de Situación Fiscal (SAT)",
                        url: reviewTaller.kyb_expediente?.csf_url,
                        name: reviewTaller.kyb_expediente?.csf_nombre,
                      },
                      {
                        label: "INE / Identificación oficial",
                        url: reviewTaller.kyb_expediente?.ine_url,
                        name: reviewTaller.kyb_expediente?.ine_nombre,
                      },
                      {
                        label: "Comprobante de domicilio del local",
                        url: reviewTaller.kyb_expediente?.comprobante_domicilio_url,
                        name: reviewTaller.kyb_expediente?.comprobante_domicilio_nombre,
                      },
                      {
                        label: "Foto de la fachada del local",
                        url: reviewTaller.kyb_expediente?.fachada_url,
                        name: reviewTaller.kyb_expediente?.fachada_nombre,
                      },
                    ].map((doc) => {
                      const isImage =
                        Boolean(doc.url) &&
                        (doc.url!.startsWith("data:image/") ||
                          /\.(png|jpe?g|webp|gif)(\?|$)/i.test(doc.url!));
                      return (
                        <div
                          key={doc.label}
                          className="rounded-xl border border-border bg-card p-3 space-y-2"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <span className="font-semibold text-foreground">{doc.label}</span>
                            {doc.url ? (
                              <Badge
                                variant="outline"
                                className="border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-[10px]"
                              >
                                Adjunto
                              </Badge>
                            ) : (
                              <Badge variant="outline" className="text-[10px] text-muted-foreground">
                                Sin archivo
                              </Badge>
                            )}
                          </div>
                          {isImage && doc.url && (
                            /* eslint-disable-next-line @next/next/no-img-element */
                            <img
                              src={doc.url}
                              alt={doc.label}
                              className="w-full h-32 object-cover rounded-lg border border-border bg-muted"
                            />
                          )}
                          {doc.url ? (
                            <a
                              href={doc.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              download={doc.name || "documento"}
                              className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-primary hover:underline"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                              Ver / descargar {doc.name ? `(${doc.name})` : "archivo"}
                            </a>
                          ) : (
                            <p className="text-[11px] text-muted-foreground">
                              Este taller se dio de alta sin expediente digital.
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Motivo de rechazo + Botones Aprobar / Denegar */}
                <div className="rounded-xl border border-border bg-muted/20 p-3.5 space-y-3">
                  <div className="space-y-1">
                    <label
                      htmlFor="kyb-reject-reason"
                      className="text-xs font-semibold text-foreground"
                    >
                      Motivo de rechazo (solo si vas a denegar la solicitud)
                    </label>
                    <input
                      id="kyb-reject-reason"
                      value={rejectReason}
                      onChange={(e) => setRejectReason(e.target.value)}
                      placeholder="Ej. Constancia del SAT vencida o la foto de fachada no coincide con la dirección..."
                      className="w-full h-10 rounded-xl border border-input bg-background px-3 text-xs text-foreground outline-none focus:border-primary"
                    />
                  </div>

                  <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
                    <Button
                      type="button"
                      disabled={kybSubmitting}
                      onClick={() => handleKybDecision(reviewTaller.id_taller, "APROBAR_KYB")}
                      className="flex-1 h-10 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                    >
                      {kybSubmitting ? (
                        <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />
                      ) : (
                        <CheckCircle2 className="w-4 h-4 mr-1.5" />
                      )}
                      Aprobar cuenta y publicar en mapa
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      disabled={kybSubmitting}
                      onClick={() => handleKybDecision(reviewTaller.id_taller, "RECHAZAR_KYB")}
                      className="flex-1 h-10 rounded-xl border-destructive/40 text-destructive hover:bg-destructive/10 text-xs font-semibold cursor-pointer"
                    >
                      {kybSubmitting ? (
                        <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />
                      ) : (
                        <XCircle className="w-4 h-4 mr-1.5" />
                      )}
                      Denegar solicitud
                    </Button>
                  </div>
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
