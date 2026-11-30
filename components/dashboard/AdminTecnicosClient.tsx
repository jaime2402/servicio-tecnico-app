"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  Activity,
  ArrowRight,
  Award,
  CheckCircle2,
  Clock,
  Laptop,
  Loader2,
  Search,
  ShieldCheck,
  Star,
  Store,
  Users,
  Wrench,
  XCircle,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/ToastProvider";
import { cn } from "@/lib/utils";

export interface AdminTechnicianCardItem {
  id_tecnico: number;
  nombre: string;
  iniciales: string;
  email: string;
  disponible: boolean;
  idTaller: number | null;
  tallerNombre: string | null;
  pendingTallerNombre: string | null;
  especialidades: string[];
  serviciosActivos: {
    id_service: number;
    marca: string;
    modelo: string;
    estado: string;
  }[];
  rating: number;
  totalResenas: number;
}

export interface AdminPendingRequestItem {
  id_solicitud: number;
  id_tecnico: number;
  tecnicoNombre: string;
  tecnicoEmail: string;
  id_taller: number;
  tallerNombre: string;
  mensaje: string;
  creada_en: string;
}

type TechAdminFilter = "ALL" | "LINKED" | "PENDING";

export default function AdminTecnicosClient({
  tecnicos,
  solicitudesPendientes,
  talleresOptions,
}: {
  tecnicos: AdminTechnicianCardItem[];
  solicitudesPendientes: AdminPendingRequestItem[];
  talleresOptions: { id_taller: number; razon_social: string }[];
}) {
  const router = useRouter();
  const toast = useToast();
  const [filter, setFilter] = useState<TechAdminFilter>("ALL");
  const [query, setQuery] = useState("");
  const [busyReqId, setBusyReqId] = useState<number | null>(null);
  const [assigningTechId, setAssigningTechId] = useState<number | null>(null);

  const vinculados = tecnicos.filter((t) => t.idTaller !== null);
  const sinSucursal = tecnicos.filter((t) => t.idTaller === null);
  const disponibles = vinculados.filter((t) => t.disponible).length;
  const totalActivos = tecnicos.reduce((acc, t) => acc + t.serviciosActivos.length, 0);
  const ratingGlobal =
    tecnicos.length > 0
      ? (tecnicos.reduce((acc, t) => acc + t.rating, 0) / tecnicos.length).toFixed(1)
      : "0.0";

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return tecnicos.filter((t) => {
      if (filter === "LINKED" && t.idTaller === null) return false;
      if (filter === "PENDING" && t.idTaller !== null) return false;
      if (!q) return true;
      return [
        t.nombre,
        t.email,
        t.tallerNombre || "",
        t.pendingTallerNombre || "",
        ...t.especialidades,
      ]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [tecnicos, filter, query]);

  const handleRequestDecision = async (
    idSolicitud: number,
    decision: "APROBAR" | "RECHAZAR"
  ) => {
    setBusyReqId(idSolicitud);
    try {
      const res = await fetch("/api/admin/tecnicos", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "RESPONDER_SOLICITUD",
          id_solicitud: idSolicitud,
          decision,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        toast.success(
          decision === "APROBAR" ? "Vinculación aprobada" : "Solicitud rechazada",
          data.message
        );
        router.refresh();
      } else {
        toast.error("Error", data.error || "No se pudo actualizar la solicitud.");
      }
    } finally {
      setBusyReqId(null);
    }
  };

  const handleAssignBranch = async (idTecnico: number, idTallerValue: string) => {
    setAssigningTechId(idTecnico);
    try {
      const res = await fetch("/api/admin/tecnicos", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "ASIGNAR_SUCURSAL",
          id_tecnico: idTecnico,
          id_taller: idTallerValue === "NONE" ? null : parseInt(idTallerValue, 10),
        }),
      });
      const data = await res.json();
      if (res.ok) {
        toast.success("Sucursal actualizada", data.message);
        router.refresh();
      } else {
        toast.error("Error", data.error || "No se pudo reasignar sucursal.");
      }
    } finally {
      setAssigningTechId(null);
    }
  };

  return (
    <div className="space-y-6 pb-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <p className="font-mono text-[11px] font-semibold uppercase tracking-widest text-primary">
            Administración · Talento Técnico y Vinculaciones
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
            Plantilla de especialistas
          </h1>
          <p className="text-sm text-muted-foreground">
            Supervisa sucursales asignadas, aprueba solicitudes de vinculación y audita la carga operativa global.
          </p>
        </div>

        <Button
          asChild
          variant="outline"
          className="h-10 rounded-xl border-border bg-card hover:bg-muted text-foreground font-semibold text-xs"
        >
          <Link href="/admin/talleres">
            <Store className="w-4 h-4 mr-2 text-primary" aria-hidden="true" />
            Ver mapa de sucursales
          </Link>
        </Button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-border bg-card p-5 space-y-1 shadow-2xs">
          <div className="flex items-center justify-between text-xs text-muted-foreground font-medium">
            <span>Total especialistas</span>
            <Users className="w-4 h-4 text-primary" aria-hidden="true" />
          </div>
          <p className="text-2xl font-bold tracking-tight text-foreground tabular-nums">
            {tecnicos.length}
          </p>
          <p className="text-xs text-muted-foreground">
            {vinculados.length} vinculados · {sinSucursal.length} en espera
          </p>
        </div>

        <div className="rounded-2xl border border-border bg-card p-5 space-y-1 shadow-2xs">
          <div className="flex items-center justify-between text-xs text-muted-foreground font-medium">
            <span>Listos para despacho</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-500" aria-hidden="true" />
          </div>
          <p className="text-2xl font-bold tracking-tight text-emerald-600 dark:text-emerald-400 tabular-nums">
            {disponibles}
          </p>
          <p className="text-xs text-muted-foreground">Vinculados y en turno</p>
        </div>

        <div className="rounded-2xl border border-border bg-card p-5 space-y-1 shadow-2xs">
          <div className="flex items-center justify-between text-xs text-muted-foreground font-medium">
            <span>Órdenes en curso</span>
            <Activity className="w-4 h-4 text-amber-500" aria-hidden="true" />
          </div>
          <p className="text-2xl font-bold tracking-tight text-foreground tabular-nums">
            {totalActivos}
          </p>
          <p className="text-xs text-muted-foreground">Equipos asignados en banco</p>
        </div>

        <div className="rounded-2xl border border-border bg-card p-5 space-y-1 shadow-2xs">
          <div className="flex items-center justify-between text-xs text-muted-foreground font-medium">
            <span>Calificación media</span>
            <Star className="w-4 h-4 text-amber-500 fill-amber-400" aria-hidden="true" />
          </div>
          <p className="text-2xl font-bold tracking-tight text-foreground tabular-nums">
            {ratingGlobal}
          </p>
          <p className="text-xs text-muted-foreground">Promedio de calidad auditable</p>
        </div>
      </div>

      {/* Bandeja Global de Solicitudes de Vinculación (Supervisión Admin) */}
      {solicitudesPendientes.length > 0 && (
        <section className="rounded-2xl border border-amber-500/35 bg-card shadow-2xs overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-border bg-amber-500/[0.06] flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                Supervisión Global de Vinculación
              </p>
              <h2 className="text-base font-bold text-foreground mt-0.5">
                Técnicos esperando aprobación de sucursal ({solicitudesPendientes.length})
              </h2>
            </div>
            <Badge
              variant="outline"
              className="border-amber-500/35 bg-amber-500/10 text-amber-700 dark:text-amber-300 font-mono text-[10px]"
            >
              ACCIÓN PENDIENTE
            </Badge>
          </div>
          <div className="divide-y divide-border">
            {solicitudesPendientes.map((sol) => (
              <div
                key={sol.id_solicitud}
                className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold text-foreground">{sol.tecnicoNombre}</span>
                    <span className="font-mono text-xs text-muted-foreground">{sol.tecnicoEmail}</span>
                    <span className="inline-flex items-center gap-1 rounded-md bg-primary/10 px-2 py-0.5 text-[11px] font-semibold text-primary">
                      <Store className="w-3 h-3" aria-hidden="true" />
                      Solicita: {sol.tallerNombre}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground">&ldquo;{sol.mensaje}&rdquo;</p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={busyReqId === sol.id_solicitud}
                    onClick={() => handleRequestDecision(sol.id_solicitud, "RECHAZAR")}
                    className="h-9 rounded-xl border-destructive/30 text-destructive hover:bg-destructive/10 text-xs font-semibold cursor-pointer"
                  >
                    <XCircle className="w-3.5 h-3.5 mr-1" aria-hidden="true" />
                    Rechazar
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    disabled={busyReqId === sol.id_solicitud}
                    onClick={() => handleRequestDecision(sol.id_solicitud, "APROBAR")}
                    className="h-9 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                  >
                    {busyReqId === sol.id_solicitud ? (
                      <Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" />
                    ) : (
                      <CheckCircle2 className="w-3.5 h-3.5 mr-1" aria-hidden="true" />
                    )}
                    Aprobar vinculación
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Filtros + Buscador */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Filtrar técnicos por estado de vinculación"
          className="flex flex-wrap items-center gap-1 rounded-xl bg-muted/70 p-1 w-fit"
        >
          {(
            [
              { id: "ALL", label: "Todos", count: tecnicos.length },
              { id: "LINKED", label: "Vinculados", count: vinculados.length },
              { id: "PENDING", label: "En espera / Sin sucursal", count: sinSucursal.length },
            ] as const
          ).map((tab) => {
            const active = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setFilter(tab.id)}
                className={cn(
                  "relative h-9 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer inline-flex items-center gap-1.5",
                  active ? "text-foreground" : "text-muted-foreground hover:text-foreground"
                )}
              >
                {active && (
                  <motion.span
                    layoutId="admin-tech-filter-pill"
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

        <label className="relative sm:w-64">
          <span className="sr-only">Buscar especialista por nombre, correo o sucursal</span>
          <Search
            className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar técnico o sucursal..."
            className="w-full h-10 rounded-xl border border-input bg-card pl-9 pr-3 text-xs text-foreground outline-none focus:border-primary"
          />
        </label>
      </div>

      {/* Grid de Técnicos */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-border bg-card p-12 text-center space-y-2">
          <Wrench className="w-8 h-8 text-muted-foreground mx-auto" aria-hidden="true" />
          <p className="text-sm font-semibold text-foreground">No hay técnicos en esta vista</p>
          <p className="text-xs text-muted-foreground">
            Ajusta el filtro o la búsqueda para ver toda la plantilla.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
          {filtered.map((tec) => (
            <div
              key={tec.id_tecnico}
              className="rounded-2xl border border-border bg-card shadow-2xs hover:border-primary/40 transition-colors overflow-hidden flex flex-col"
            >
              {/* Cabecera */}
              <div className="p-5 sm:p-6 border-b border-border flex items-start justify-between gap-4">
                <div className="flex items-center gap-4 min-w-0">
                  <div className="size-12 rounded-xl bg-primary/10 border border-primary/20 text-primary font-bold text-sm flex items-center justify-center shrink-0">
                    {tec.iniciales}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="text-base font-bold text-foreground truncate">
                        {tec.nombre}
                      </h2>
                      <span className="inline-flex items-center gap-1 rounded-md bg-amber-500/10 border border-amber-500/20 px-2 py-0.5 font-mono text-[11px] font-semibold text-amber-700 dark:text-amber-400 tabular-nums">
                        <Star className="w-3 h-3 fill-amber-400 text-amber-400" aria-hidden="true" />
                        {tec.rating.toFixed(1)}
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground truncate mt-0.5">{tec.email}</p>
                    <div className="inline-flex items-center gap-1.5 text-[11px] font-medium mt-2">
                      {tec.tallerNombre ? (
                        <span className="inline-flex items-center gap-1 text-primary">
                          <Store className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          {tec.tallerNombre}
                        </span>
                      ) : tec.pendingTallerNombre ? (
                        <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-300 font-semibold">
                          <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          Esperando aprobación de {tec.pendingTallerNombre}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-muted-foreground">
                          <Store className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          Sin sucursal asignada
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <span
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold shrink-0",
                    tec.idTaller === null
                      ? "border-amber-500/35 bg-amber-500/10 text-amber-700 dark:text-amber-300"
                      : tec.disponible
                        ? "border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                        : "border-border bg-muted text-muted-foreground"
                  )}
                >
                  <span
                    className={cn(
                      "size-1.5 rounded-full",
                      tec.idTaller === null
                        ? "bg-amber-500 animate-pulse"
                        : tec.disponible
                          ? "bg-emerald-500"
                          : "bg-muted-foreground"
                    )}
                  />
                  {tec.idTaller === null
                    ? "En vinculación"
                    : tec.disponible
                      ? "Disponible"
                      : "En campo"}
                </span>
              </div>

              {/* Control rápido de sucursal (Admin) */}
              <div className="px-5 sm:px-6 py-3.5 bg-muted/25 border-b border-border flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <label
                  htmlFor={`adm-branch-${tec.id_tecnico}`}
                  className="font-mono text-[10px] font-semibold uppercase tracking-wider text-muted-foreground"
                >
                  Sucursal asignada (Control Admin)
                </label>
                <div className="flex items-center gap-2">
                  <select
                    id={`adm-branch-${tec.id_tecnico}`}
                    disabled={assigningTechId === tec.id_tecnico}
                    value={tec.idTaller ? String(tec.idTaller) : "NONE"}
                    onChange={(e) => handleAssignBranch(tec.id_tecnico, e.target.value)}
                    className="h-9 rounded-lg border border-input bg-card px-2.5 text-xs font-semibold text-foreground outline-none focus:border-primary"
                  >
                    <option value="NONE">Sin sucursal (en espera)</option>
                    {talleresOptions.map((t) => (
                      <option key={t.id_taller} value={t.id_taller}>
                        {t.razon_social}
                      </option>
                    ))}
                  </select>
                  {assigningTechId === tec.id_tecnico && (
                    <Loader2 className="w-4 h-4 animate-spin text-primary" aria-hidden="true" />
                  )}
                </div>
              </div>

              {/* Especialidades */}
              <div className="px-5 sm:px-6 py-4 bg-muted/15 border-b border-border space-y-2">
                <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                  <Award className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
                  Especialidades certificadas
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {tec.especialidades.length > 0 ? (
                    tec.especialidades.map((esp, i) => (
                      <span
                        key={i}
                        className="rounded-lg border border-border bg-card px-2.5 py-1 text-xs font-medium text-foreground"
                      >
                        {esp}
                      </span>
                    ))
                  ) : (
                    <span className="text-xs text-muted-foreground">
                      Sin especialidades registradas
                    </span>
                  )}
                </div>
              </div>

              {/* Carga actual */}
              <div className="p-5 sm:p-6 flex-1 flex flex-col justify-between gap-5">
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                      <Activity className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
                      Carga operativa
                    </p>
                    <span className="font-mono text-[11px] font-semibold text-foreground tabular-nums">
                      {tec.serviciosActivos.length}{" "}
                      {tec.serviciosActivos.length === 1 ? "orden activa" : "órdenes activas"}
                    </span>
                  </div>

                  {tec.serviciosActivos.length > 0 ? (
                    <div className="space-y-2">
                      {tec.serviciosActivos.map((servicio) => (
                        <div
                          key={servicio.id_service}
                          className="flex items-center justify-between gap-3 rounded-xl border border-border bg-muted/30 px-3.5 py-2.5 text-xs"
                        >
                          <div className="flex items-center gap-2 min-w-0 font-semibold text-foreground">
                            <Laptop className="w-3.5 h-3.5 text-primary shrink-0" aria-hidden="true" />
                            <span className="truncate">
                              #{servicio.id_service} · {servicio.marca} {servicio.modelo}
                            </span>
                          </div>
                          <span className="rounded-md border border-border bg-card px-2 py-0.5 font-mono text-[10px] font-semibold text-muted-foreground shrink-0">
                            {servicio.estado.replace(/_/g, " ")}
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 px-4 py-3 flex items-center gap-3">
                      <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0" aria-hidden="true" />
                      <div>
                        <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                          {tec.idTaller
                            ? "Banco libre para asignación inmediata"
                            : "Bloqueado para despacho hasta aprobar sucursal"}
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                          {tec.idTaller
                            ? "Sin tickets pendientes en este momento."
                            : "No aparece en el selector de despacho hasta vincularse."}
                        </p>
                      </div>
                    </div>
                  )}
                </div>

                <Button
                  asChild
                  variant="outline"
                  className="w-full h-10 rounded-xl border-border bg-background hover:bg-primary hover:text-primary-foreground hover:border-primary font-semibold text-xs transition-colors"
                >
                  <Link href={`/admin/tecnicos/${tec.id_tecnico}`}>
                    Ver expediente y evaluaciones
                    <ArrowRight className="w-3.5 h-3.5 ml-1.5" aria-hidden="true" />
                  </Link>
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
