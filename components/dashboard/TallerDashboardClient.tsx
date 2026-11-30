"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Crown,
  Loader2,
  Megaphone,
  Package,
  Search,
  Sparkles,
  UserPlus,
  Wrench,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import KpiMetricCard from "@/components/dashboard/KpiMetricCard";
import { useToast } from "@/components/ui/ToastProvider";
import { cn } from "@/lib/utils";

export interface TallerOrderRow {
  id_service: number;
  marca: string;
  modelo: string;
  clienteNombre: string;
  problema: string;
  estadoActual: string;
  costoTotal: number;
  pagado: boolean;
  modalidad: "TALLER" | "DOMICILIO" | "ENVIO";
  idTecnico: number | null;
  tecnicoNombre: string | null;
  fechaIso: string;
}

export interface TallerTechOption {
  id_tecnico: number;
  nombre: string;
  disponible: boolean;
}

interface TallerDashboardClientProps {
  tallerNombre: string;
  nombreDueno: string;
  planActual: string;
  visibilidadActiva: boolean;
  anunciosActivosCount: number;
  vistasTotales: number;
  clicsTotales: number;
  solicitudesPendientes: number;
  ordenes: TallerOrderRow[];
  tecnicos: TallerTechOption[];
}

function getStatusClasses(estado: string) {
  const st = estado.toUpperCase();
  if (st === "FINALIZADO" || st === "COMPLETADO") {
    return "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400";
  }
  if (st === "CANCELADO") {
    return "border-destructive/30 bg-destructive/10 text-destructive";
  }
  if (st === "ESPERANDO COTIZACIÓN" || st === "REALIZANDO COTIZACIÓN") {
    return "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400";
  }
  return "border-primary/30 bg-primary/10 text-primary";
}

export default function TallerDashboardClient({
  tallerNombre,
  nombreDueno,
  planActual,
  visibilidadActiva,
  anunciosActivosCount,
  vistasTotales,
  clicsTotales,
  solicitudesPendientes,
  ordenes,
  tecnicos,
}: TallerDashboardClientProps) {
  const router = useRouter();
  const toast = useToast();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"ALL" | "UNASSIGNED" | "ACTIVE" | "DONE">("ALL");
  const [assigningId, setAssigningId] = useState<number | null>(null);

  const sinAsignar = ordenes.filter(
    (o) => !o.idTecnico && o.estadoActual !== "CANCELADO" && o.estadoActual !== "FINALIZADO"
  ).length;
  const activas = ordenes.filter(
    (o) => o.estadoActual !== "FINALIZADO" && o.estadoActual !== "COMPLETADO" && o.estadoActual !== "CANCELADO"
  ).length;
  const ingresos = ordenes
    .filter((o) => o.estadoActual !== "CANCELADO")
    .reduce((acc, o) => acc + o.costoTotal, 0);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return ordenes.filter((o) => {
      const done =
        o.estadoActual === "FINALIZADO" ||
        o.estadoActual === "COMPLETADO" ||
        o.estadoActual === "CANCELADO";
      if (filter === "UNASSIGNED" && (o.idTecnico || done)) return false;
      if (filter === "ACTIVE" && done) return false;
      if (filter === "DONE" && !done) return false;
      if (!q) return true;
      return [
        `#${o.id_service}`,
        o.marca,
        o.modelo,
        o.clienteNombre,
        o.problema,
        o.tecnicoNombre || "",
      ]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [ordenes, filter, query]);

  const handleAssignTech = async (idServicio: number, idTecnicoStr: string) => {
    const idTecnico = parseInt(idTecnicoStr, 10);
    if (isNaN(idTecnico)) return;
    setAssigningId(idServicio);
    try {
      const res = await fetch("/api/taller/dashboard", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "ASIGNAR_TECNICO",
          id_servicio: idServicio,
          id_tecnico: idTecnico,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        toast.success("Técnico asignado", data.message);
        router.refresh();
      } else {
        toast.error("No se pudo asignar", data.error || "Verifica el técnico seleccionado.");
      }
    } catch {
      toast.error("Error de red", "No se pudo guardar la asignación.");
    } finally {
      setAssigningId(null);
    }
  };

  return (
    <div className="space-y-6 pb-8">
      {/* Cabecera */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-primary">
            Panel de Gestión del Taller · {nombreDueno}
          </p>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-foreground mt-1">
            {tallerNombre}
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Supervisa exclusivamente las órdenes, clientes, técnicos y promociones de tu sucursal.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button asChild variant="outline" className="h-10 rounded-xl text-xs font-semibold">
            <Link href="/taller/agenda">
              <CalendarClock className="w-4 h-4 mr-1.5 text-primary" aria-hidden="true" />
              Agenda
            </Link>
          </Button>
          <Button asChild variant="outline" className="h-10 rounded-xl text-xs font-semibold">
            <Link href="/taller/inventario">
              <Package className="w-4 h-4 mr-1.5 text-primary" aria-hidden="true" />
              Inventario
            </Link>
          </Button>
          <Button asChild variant="outline" className="h-10 rounded-xl text-xs font-semibold">
            <Link href="/taller/tecnicos">
              <UserPlus className="w-4 h-4 mr-1.5 text-primary" aria-hidden="true" />
              Técnicos ({tecnicos.length})
              {solicitudesPendientes > 0 && (
                <span className="ml-1.5 rounded-full bg-amber-500 text-slate-950 px-1.5 py-0.5 font-mono text-[10px] font-bold">
                  +{solicitudesPendientes}
                </span>
              )}
            </Link>
          </Button>
          <Button asChild className="h-10 rounded-xl text-xs font-semibold">
            <Link href="/taller/anuncios">
              <Megaphone className="w-4 h-4 mr-1.5" aria-hidden="true" />
              Anuncios
            </Link>
          </Button>
        </div>
      </div>

      {/* Banner de Estado de Suscripción y Visibilidad */}
      <div
        className={cn(
          "rounded-2xl border p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4",
          visibilidadActiva
            ? "border-emerald-500/35 bg-emerald-500/8"
            : "border-amber-500/35 bg-amber-500/8"
        )}
      >
        <div className="flex items-start gap-3">
          <div
            className={cn(
              "size-10 rounded-xl flex items-center justify-center shrink-0",
              visibilidadActiva
                ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                : "bg-amber-500/15 text-amber-600 dark:text-amber-400"
            )}
          >
            {visibilidadActiva ? (
              <Sparkles className="w-5 h-5" aria-hidden="true" />
            ) : (
              <Megaphone className="w-5 h-5" aria-hidden="true" />
            )}
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-sm font-bold text-foreground">
                {visibilidadActiva
                  ? `Visibilidad Publicitaria Activa · Plan ${planActual}`
                  : "Modo Orgánico (Sin Suscripción Publicitaria)"}
              </p>
              <Badge
                variant="outline"
                className={cn(
                  "font-mono text-[10px] uppercase",
                  visibilidadActiva
                    ? "border-emerald-500/35 text-emerald-700 dark:text-emerald-400"
                    : "border-amber-500/35 text-amber-700 dark:text-amber-400"
                )}
              >
                {visibilidadActiva
                  ? `${anunciosActivosCount} ${anunciosActivosCount === 1 ? "anuncio vivo" : "anuncios vivos"}`
                  : "Anuncios pausados"}
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              {visibilidadActiva
                ? "Tus ofertas y reseñas verificadas se muestran a los clientes en el apartado de Anuncios y sales destacado en el mapa."
                : "Tu local sí aparece en el mapa de clientes, pero necesitas activar Plan Pro o Partner para publicar ofertas, destacar reseñas y aparecer primero."}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button
            asChild
            size="sm"
            variant="outline"
            className="h-10 rounded-xl text-xs font-semibold"
          >
            <Link href="/taller/suscripcion">
              <Crown className="w-3.5 h-3.5 mr-1.5 text-primary" aria-hidden="true" />
              {visibilidadActiva ? "Mi suscripción" : "Activar plan"}
            </Link>
          </Button>
          <Button
            asChild
            size="sm"
            variant={visibilidadActiva ? "default" : "outline"}
            className="h-10 rounded-xl text-xs font-semibold"
          >
            <Link href="/taller/anuncios">
              {visibilidadActiva ? "Gestionar anuncios" : "Borradores"}
              <ArrowRight className="w-3.5 h-3.5 ml-1.5" aria-hidden="true" />
            </Link>
          </Button>
        </div>
      </div>

      {/* KPIs del Taller */}
      <section aria-labelledby="taller-kpi-heading">
        <h2 id="taller-kpi-heading" className="sr-only">
          Resumen operativo de tu taller
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <KpiMetricCard
            label="Órdenes activas"
            value={String(activas)}
            delta={sinAsignar > 0 ? `${sinAsignar} por asignar` : "Todo asignado"}
            positive={sinAsignar === 0}
            subtitle="Servicios en curso de tu sucursal"
          />
          <KpiMetricCard
            label="Facturación del taller"
            value={`$${ingresos.toLocaleString("es-MX", { maximumFractionDigits: 0 })}`}
            subtitle="Importe acumulado en órdenes (MXN)"
            positive
          />
          <KpiMetricCard
            label="Alcance publicitario"
            value={String(vistasTotales)}
            delta={`${clicsTotales} clics`}
            positive={visibilidadActiva}
            subtitle="Vistas generadas a tus anuncios"
          />
          <KpiMetricCard
            label="Plantilla técnica"
            value={String(tecnicos.length)}
            delta={
              solicitudesPendientes > 0
                ? `${solicitudesPendientes} solicitud${solicitudesPendientes > 1 ? "es" : ""}`
                : "Equipo listo"
            }
            positive
            subtitle="Especialistas vinculados a tu local"
          />
        </div>
      </section>

      {/* Órdenes del Taller + Asignación */}
      <section className="rounded-2xl border border-border bg-card shadow-2xs overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-border flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-foreground">
              Órdenes de servicio de {tallerNombre}
            </h2>
            <p className="text-xs text-muted-foreground">
              Asigna técnicos de tu propio taller a cada equipo recibido.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <div
              role="tablist"
              aria-label="Filtrar órdenes del taller"
              className="flex flex-wrap items-center gap-1 rounded-xl bg-muted/70 p-1"
            >
              {(
                [
                  { id: "ALL", label: "Todas", count: ordenes.length },
                  { id: "UNASSIGNED", label: "Sin asignar", count: sinAsignar },
                  { id: "ACTIVE", label: "Activas", count: activas },
                  { id: "DONE", label: "Cerradas", count: ordenes.length - activas },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={filter === t.id}
                  onClick={() => setFilter(t.id)}
                  className={cn(
                    "h-9 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer inline-flex items-center gap-1.5",
                    filter === t.id
                      ? "bg-card text-foreground shadow-2xs border border-border"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {t.label}
                  <span className="font-mono text-[11px] opacity-75 tabular-nums">
                    {t.count}
                  </span>
                </button>
              ))}
            </div>

            <label className="relative sm:w-56">
              <span className="sr-only">Buscar órdenes del taller</span>
              <Search
                className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Buscar #folio, cliente..."
                className="w-full h-10 rounded-xl border border-input bg-background pl-9 pr-3 text-xs text-foreground outline-none focus:border-primary"
              />
            </label>
          </div>
        </div>

        <div className="divide-y divide-border">
          {filtered.length === 0 ? (
            <div className="py-14 px-6 text-center text-sm text-muted-foreground">
              No hay órdenes en esta categoría.
            </div>
          ) : (
            filtered.map((ord) => {
              const isClosed =
                ord.estadoActual === "FINALIZADO" ||
                ord.estadoActual === "COMPLETADO" ||
                ord.estadoActual === "CANCELADO";

              return (
                <div
                  key={ord.id_service}
                  className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-muted/20 transition-colors"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-primary">
                        #{ord.id_service}
                      </span>
                      <Badge
                        variant="outline"
                        className={cn(
                          "font-mono text-[10px] uppercase",
                          getStatusClasses(ord.estadoActual)
                        )}
                      >
                        {ord.estadoActual}
                      </Badge>
                      <span className="font-mono text-[11px] text-muted-foreground">
                        {ord.modalidad}
                      </span>
                    </div>
                    <p className="text-sm font-bold text-foreground">
                      {ord.marca}{" "}
                      <span className="font-normal text-muted-foreground">{ord.modelo}</span>
                      <span className="text-xs font-medium text-muted-foreground ml-2">
                        · Cliente: {ord.clienteNombre}
                      </span>
                    </p>
                    <p className="text-xs text-muted-foreground line-clamp-1">
                      &ldquo;{ord.problema}&rdquo;
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 shrink-0">
                    {ord.costoTotal > 0 && (
                      <div className="text-right">
                        <p className="font-mono text-xs font-bold text-foreground tabular-nums">
                          ${ord.costoTotal.toLocaleString("es-MX", { minimumFractionDigits: 2 })} MXN
                        </p>
                        <p className="font-mono text-[10px] text-muted-foreground">
                          {ord.pagado ? "Liquidado" : "Pendiente pago"}
                        </p>
                      </div>
                    )}

                    {isClosed ? (
                      <span className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-muted/50 px-3 h-10 text-xs font-medium text-muted-foreground">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" aria-hidden="true" />
                        {ord.tecnicoNombre || "Cerrada"}
                      </span>
                    ) : (
                      <div className="flex items-center gap-2">
                        <Wrench className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
                        <select
                          aria-label={`Asignar técnico a orden #${ord.id_service}`}
                          disabled={assigningId === ord.id_service}
                          value={ord.idTecnico ? String(ord.idTecnico) : ""}
                          onChange={(e) => handleAssignTech(ord.id_service, e.target.value)}
                          className="h-10 rounded-xl border border-input bg-background px-3 text-xs font-semibold text-foreground outline-none focus:border-primary min-w-[180px]"
                        >
                          <option value="">Sin técnico — Asignar...</option>
                          {tecnicos.map((tec) => (
                            <option key={tec.id_tecnico} value={tec.id_tecnico}>
                              {tec.nombre} {tec.disponible ? "(Disponible)" : "(Ocupado)"}
                            </option>
                          ))}
                        </select>
                        {assigningId === ord.id_service && (
                          <Loader2 className="w-4 h-4 animate-spin text-primary" aria-hidden="true" />
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>
    </div>
  );
}
