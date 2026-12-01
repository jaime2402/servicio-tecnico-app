"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  AlertCircle,
  ArrowRight,
  Box,
  CalendarClock,
  CreditCard,
  Laptop,
  MapPin,
  MessageSquare,
  Plus,
  Receipt,
  Search,
  ShieldCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import KpiMetricCard from "@/components/dashboard/KpiMetricCard";
import SponsoredAdsCarousel from "@/components/ads/SponsoredAdsCarousel";
import type { PublicAnuncioItem } from "@/components/ads/AdShowcaseCard";
import { cn } from "@/lib/utils";

export interface ClienteOrderRow {
  id_service: number;
  marca: string;
  modelo: string;
  problema: string;
  estado: string;
  tallerNombre?: string | null;
  tecnico: string | null;
  costoTotal: number;
  pagado: boolean;
  modalidad?: "TALLER" | "DOMICILIO" | "ENVIO";
  citaFecha?: string | null;
  citaHora?: string | null;
  esGarantia?: boolean;
  garantiaDiasRestantes?: number;
  fechaIso: string;
}

interface ClienteDashboardClientProps {
  userName: string;
  pedidos: ClienteOrderRow[];
  citasConfirmadasCount?: number;
  anunciosDestacados?: PublicAnuncioItem[];
}

type ClientFilter = "ALL" | "ACTIVE" | "QUOTE" | "DONE";

function getStatusBadgeClasses(estado: string) {
  switch (estado) {
    case "FINALIZADO":
    case "COMPLETADO":
      return "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400";
    case "ESPERANDO COTIZACIÓN":
      return "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400";
    case "CANCELADO":
      return "border-destructive/30 bg-destructive/10 text-destructive";
    default:
      return "border-primary/30 bg-primary/10 text-primary";
  }
}

export default function ClienteDashboardClient({
  userName,
  pedidos,
  citasConfirmadasCount = 0,
  anunciosDestacados = [],
}: ClienteDashboardClientProps) {
  const [filter, setFilter] = useState<ClientFilter>("ALL");
  const [query, setQuery] = useState("");

  const porAprobarItems = pedidos.filter((p) => p.estado === "ESPERANDO COTIZACIÓN");
  const porPagarItems = pedidos.filter(
    (p) =>
      p.costoTotal > 0 &&
      !p.pagado &&
      p.estado !== "CANCELADO" &&
      p.estado !== "ESPERANDO COTIZACIÓN"
  );
  const actionItems = [...porAprobarItems, ...porPagarItems];

  const porAprobar = porAprobarItems.length;
  const completados = pedidos.filter(
    (p) => p.estado === "FINALIZADO" || p.estado === "COMPLETADO"
  ).length;
  const cancelados = pedidos.filter((p) => p.estado === "CANCELADO").length;
  const activos = Math.max(0, pedidos.length - completados - cancelados);
  const garantiasVigentes = pedidos.filter((p) => (p.garantiaDiasRestantes || 0) > 0).length;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return pedidos.filter((p) => {
      const isDone =
        p.estado === "FINALIZADO" || p.estado === "COMPLETADO" || p.estado === "CANCELADO";
      if (filter === "QUOTE" && p.estado !== "ESPERANDO COTIZACIÓN") return false;
      if (filter === "DONE" && !isDone) return false;
      if (filter === "ACTIVE" && isDone) return false;
      if (!q) return true;
      return (
        String(p.id_service).includes(q) ||
        p.marca.toLowerCase().includes(q) ||
        p.modelo.toLowerCase().includes(q) ||
        p.problema.toLowerCase().includes(q) ||
        p.estado.toLowerCase().includes(q)
      );
    });
  }, [pedidos, filter, query]);

  const tabs: { id: ClientFilter; label: string; count: number }[] = [
    { id: "ALL", label: "Todas", count: pedidos.length },
    { id: "ACTIVE", label: "Activas", count: activos },
    { id: "QUOTE", label: "Por aprobar", count: porAprobar },
    { id: "DONE", label: "Finalizadas", count: completados + cancelados },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-primary">
            Portal del Cliente
          </p>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-foreground mt-1">
            Hola, {userName}
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Supervisa tus equipos en taller, aprueba presupuestos desglosados y chatea con tu técnico.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            asChild
            variant="outline"
            size="sm"
            className="rounded-xl h-10 px-4 text-xs font-semibold cursor-pointer"
          >
            <Link href="/cliente/talleres">
              <MapPin className="w-4 h-4 mr-1.5 text-primary" aria-hidden="true" />
              Talleres cercanos
            </Link>
          </Button>
          <Button
            asChild
            size="sm"
            className="rounded-xl h-10 px-4 text-xs font-semibold bg-primary text-primary-foreground hover:bg-primary/90 cursor-pointer"
          >
            <Link href="/nuevo-servicio">
              <Plus className="w-4 h-4 mr-1.5" aria-hidden="true" />
              Solicitar reparación
            </Link>
          </Button>
        </div>
      </div>

      {/* Centro de Acción Requerida (estilo Apple Support / Mercado Libre) */}
      {actionItems.length > 0 && (
        <section
          aria-label="Acciones pendientes"
          className="rounded-2xl border border-amber-500/35 bg-amber-500/8 p-4 sm:p-5 space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" aria-hidden="true" />
              <h2 className="font-mono text-[11px] font-bold uppercase tracking-wider text-amber-800 dark:text-amber-300">
                Acción requerida ({actionItems.length})
              </h2>
            </div>
            <span className="text-[11px] text-muted-foreground hidden sm:inline">
              Responde para agilizar la entrega de tu equipo
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            {actionItems.map((item) => {
              const isQuote = item.estado === "ESPERANDO COTIZACIÓN";
              return (
                <div
                  key={item.id_service}
                  className="rounded-xl border border-border bg-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div
                      className={cn(
                        "size-10 rounded-xl flex items-center justify-center shrink-0",
                        isQuote
                          ? "bg-amber-500/15 text-amber-600 dark:text-amber-400"
                          : "bg-primary/10 text-primary"
                      )}
                    >
                      {isQuote ? (
                        <Receipt className="w-5 h-5" aria-hidden="true" />
                      ) : (
                        <CreditCard className="w-5 h-5" aria-hidden="true" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="font-mono text-[11px] font-semibold text-primary">
                        ORDEN #{item.id_service} · {isQuote ? "COTIZACIÓN LISTA" : "PAGO PENDIENTE"}
                      </p>
                      <p className="text-sm font-bold text-foreground truncate">
                        {item.marca} {item.modelo}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {isQuote
                          ? `Presupuesto por $${item.costoTotal.toLocaleString("es-MX", { minimumFractionDigits: 2 })} MXN`
                          : `Saldo por liquidar: $${item.costoTotal.toLocaleString("es-MX", { minimumFractionDigits: 2 })} MXN`}
                      </p>
                    </div>
                  </div>

                  <Button
                    asChild
                    size="sm"
                    className={cn(
                      "h-10 px-4 rounded-xl text-xs font-semibold shrink-0",
                      isQuote
                        ? "bg-amber-600 hover:bg-amber-700 text-white"
                        : "bg-primary hover:bg-primary/90 text-primary-foreground"
                    )}
                  >
                    <Link href={`/cliente/servicio/${item.id_service}`}>
                      {isQuote ? "Revisar y aprobar" : "Pagar ahora"}
                      <ArrowRight className="w-3.5 h-3.5 ml-1.5" aria-hidden="true" />
                    </Link>
                  </Button>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* KPIs accionables (sin "Total invertido") */}
      <section
        aria-label="Resumen de tus servicios"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4"
      >
        <KpiMetricCard
          label="Órdenes activas"
          value={String(activos)}
          subtitle="Equipos en diagnóstico o taller"
          positive
        />
        <KpiMetricCard
          label="Acciones pendientes"
          value={String(actionItems.length)}
          delta={actionItems.length > 0 ? "Revisar" : "Al día"}
          positive={actionItems.length === 0}
          subtitle={
            actionItems.length > 0
              ? "Cotizaciones o pagos por confirmar"
              : "Sin aprobaciones pendientes"
          }
        />
        <KpiMetricCard
          label="Garantías vigentes"
          value={String(garantiasVigentes)}
          subtitle="Equipos cubiertos (90 días LinkFix)"
          positive
        />
        <KpiMetricCard
          label="Citas programadas"
          value={String(citasConfirmadasCount)}
          subtitle="Visitas en taller o a domicilio"
          positive
        />
      </section>

      {/* Carrusel patrocinado exclusivo para Clientes (talleres Plan Partner activos) */}
      <SponsoredAdsCarousel anuncios={anunciosDestacados} />

      {/* Tabla / Listado interactivo */}
      <section className="rounded-2xl border border-border bg-card shadow-2xs overflow-hidden">
        <div className="p-4 md:p-5 border-b border-border flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div
            role="tablist"
            aria-label="Filtrar órdenes por estado"
            className="flex flex-wrap items-center gap-1.5 rounded-xl bg-muted/70 p-1 w-fit"
          >
            {tabs.map((tab) => {
              const active = filter === tab.id;
              return (
                <button
                  key={tab.id}
                  role="tab"
                  type="button"
                  aria-selected={active}
                  onClick={() => setFilter(tab.id)}
                  className={cn(
                    "relative h-9 sm:h-8 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer inline-flex items-center gap-1.5",
                    active
                      ? "text-foreground"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {active && (
                    <motion.span
                      layoutId="cliente-orders-filter-pill"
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

          <label className="relative flex items-center w-full lg:w-72">
            <span className="sr-only">Buscar en mis órdenes</span>
            <Search
              className="w-4 h-4 text-muted-foreground absolute left-3 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar folio, marca o falla..."
              className="w-full h-9 rounded-xl border border-input bg-background pl-9 pr-4 text-xs text-foreground placeholder:text-muted-foreground outline-none focus:border-primary focus:ring-3 focus:ring-primary/15"
            />
          </label>
        </div>

        {filtered.length === 0 ? (
          <div className="py-16 text-center px-6 space-y-3">
            <div className="w-14 h-14 bg-muted rounded-2xl flex items-center justify-center mx-auto">
              <Laptop className="w-7 h-7 text-muted-foreground" aria-hidden="true" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-foreground">
                {pedidos.length === 0
                  ? "Aún no tienes órdenes registradas"
                  : "No hay servicios que coincidan con este filtro"}
              </h3>
              <p className="text-xs text-muted-foreground mt-1 max-w-sm mx-auto">
                {pedidos.length === 0
                  ? "Registra tu primer equipo para recibir diagnóstico verificado y trazabilidad en vivo."
                  : "Prueba limpiando la búsqueda o cambiando a la pestaña de todas las órdenes."}
              </p>
            </div>
            {pedidos.length === 0 ? (
              <Button
                asChild
                size="sm"
                className="rounded-xl h-10 px-5 text-xs font-semibold bg-primary text-primary-foreground hover:bg-primary/90"
              >
                <Link href="/nuevo-servicio">
                  <Plus className="w-4 h-4 mr-1.5" aria-hidden="true" />
                  Solicitar mi primera reparación
                </Link>
              </Button>
            ) : (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setFilter("ALL");
                  setQuery("");
                }}
                className="rounded-xl h-9 px-4 text-xs font-semibold"
              >
                Restablecer filtros
              </Button>
            )}
          </div>
        ) : (
          <>
            {/* Vista móvil en tarjetas */}
            <div className="md:hidden divide-y divide-border">
              {filtered.map((pedido) => (
                <article key={pedido.id_service} className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono text-xs font-semibold text-primary tabular-nums">
                          #{pedido.id_service}
                        </span>
                        {pedido.esGarantia && (
                          <Badge className="bg-emerald-600 text-white text-[10px] px-1.5 py-0">
                            Garantía $0
                          </Badge>
                        )}
                      </div>
                      <h3 className="text-sm font-bold text-foreground truncate mt-0.5">
                        {pedido.marca}{" "}
                        <span className="font-normal text-muted-foreground">
                          {pedido.modelo}
                        </span>
                      </h3>
                    </div>
                    <Badge
                      variant="outline"
                      className={cn(
                        "font-mono text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-md shrink-0",
                        getStatusBadgeClasses(pedido.estado)
                      )}
                    >
                      {pedido.estado}
                    </Badge>
                  </div>

                  <p className="text-xs text-muted-foreground line-clamp-2">
                    {pedido.problema}
                  </p>

                  {pedido.citaFecha && (
                    <p className="inline-flex items-center gap-1.5 font-mono text-[11px] text-primary">
                      <CalendarClock className="w-3.5 h-3.5" aria-hidden="true" />
                      Cita: {pedido.citaFecha} · {pedido.citaHora} h
                    </p>
                  )}

                  <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                    <span className="truncate">
                      {pedido.tallerNombre ? `${pedido.tallerNombre} · ` : ""}
                      {pedido.tecnico ? `Técnico: ${pedido.tecnico}` : "Técnico por asignar"}
                    </span>
                    <span className="font-mono tabular-nums shrink-0">
                      {new Date(pedido.fechaIso).toLocaleDateString("es-MX", {
                        day: "2-digit",
                        month: "short",
                      })}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <Button
                      asChild
                      variant="outline"
                      className="h-10 rounded-xl text-xs font-semibold"
                    >
                      <Link href={`/cliente/mensajes?orden=${pedido.id_service}`}>
                        <MessageSquare className="w-3.5 h-3.5 mr-1.5 text-primary" aria-hidden="true" />
                        Chat
                      </Link>
                    </Button>
                    <Button
                      asChild
                      className="h-10 rounded-xl text-xs font-semibold bg-primary text-primary-foreground hover:bg-primary/90"
                    >
                      <Link href={`/cliente/servicio/${pedido.id_service}`}>
                        {pedido.estado === "ESPERANDO COTIZACIÓN" ? "Aprobar" : "Ver orden"}
                        <ArrowRight className="w-3.5 h-3.5 ml-1" aria-hidden="true" />
                      </Link>
                    </Button>
                  </div>
                </article>
              ))}
            </div>

            {/* Vista escritorio en tabla */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full min-w-[760px]">
                <thead className="bg-muted/40 border-b border-border">
                  <tr className="text-left">
                    <th className="px-5 py-3.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Ticket
                    </th>
                    <th className="px-5 py-3.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Equipo
                    </th>
                    <th className="px-5 py-3.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Problema / Cita
                    </th>
                    <th className="px-5 py-3.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Estado
                    </th>
                    <th className="px-5 py-3.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Técnico
                    </th>
                    <th className="px-5 py-3.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Fecha
                    </th>
                    <th className="px-5 py-3.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-muted-foreground text-right">
                      Detalle
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filtered.map((pedido) => (
                    <tr
                      key={pedido.id_service}
                      className="hover:bg-muted/35 transition-colors"
                    >
                      <td className="px-5 py-4 font-mono text-xs font-semibold text-primary tabular-nums">
                        <div className="flex items-center gap-1.5">
                          <span>#{pedido.id_service}</span>
                          {pedido.esGarantia && (
                            <Badge className="bg-emerald-600 text-white text-[10px] px-1.5 py-0">
                              Garantía
                            </Badge>
                          )}
                        </div>
                      </td>
                      <td className="px-5 py-4">
                        <span className="text-sm font-semibold text-foreground">
                          {pedido.marca}{" "}
                          <span className="font-normal text-muted-foreground">
                            {pedido.modelo}
                          </span>
                        </span>
                      </td>
                      <td className="px-5 py-4">
                        <p className="max-w-[230px] truncate text-xs text-muted-foreground">
                          {pedido.problema}
                        </p>
                        {pedido.citaFecha && (
                          <span className="inline-flex items-center gap-1 font-mono text-[10px] text-primary mt-0.5">
                            <CalendarClock className="w-3 h-3" aria-hidden="true" />
                            {pedido.citaFecha} · {pedido.citaHora} h
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-4">
                        <Badge
                          variant="outline"
                          className={cn(
                            "font-mono text-[10px] font-semibold uppercase tracking-wider px-2.5 py-1 rounded-md",
                            getStatusBadgeClasses(pedido.estado)
                          )}
                        >
                          {pedido.estado}
                        </Badge>
                      </td>
                      <td className="px-5 py-4 text-xs font-medium text-foreground">
                        <div className="space-y-0.5">
                          <div>
                            {pedido.tecnico || (
                              <span className="text-muted-foreground">Por asignar</span>
                            )}
                          </div>
                          {pedido.tallerNombre && (
                            <div className="text-[11px] text-muted-foreground truncate max-w-[180px]">
                              {pedido.tallerNombre}
                            </div>
                          )}
                        </div>
                      </td>
                      <td className="px-5 py-4 text-xs text-muted-foreground tabular-nums">
                        {new Date(pedido.fechaIso).toLocaleDateString("es-MX", {
                          day: "2-digit",
                          month: "short",
                          year: "numeric",
                        })}
                      </td>
                      <td className="px-5 py-4 text-right">
                        <div className="inline-flex items-center justify-end gap-1">
                          <Button
                            asChild
                            variant="ghost"
                            size="icon-sm"
                            className="rounded-lg text-muted-foreground hover:text-primary hover:bg-primary/10"
                          >
                            <Link
                              href={`/cliente/mensajes?orden=${pedido.id_service}`}
                              title="Abrir chat de esta orden en pantalla completa"
                              aria-label={`Abrir chat de la orden #${pedido.id_service}`}
                            >
                              <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
                            </Link>
                          </Button>
                          <Button
                            asChild
                            variant={pedido.estado === "ESPERANDO COTIZACIÓN" ? "default" : "ghost"}
                            size="sm"
                            className={cn(
                              "h-8 rounded-lg text-xs font-semibold",
                              pedido.estado === "ESPERANDO COTIZACIÓN"
                                ? "bg-amber-600 hover:bg-amber-700 text-white"
                                : "text-primary hover:bg-primary/10"
                            )}
                          >
                            <Link href={`/cliente/servicio/${pedido.id_service}`}>
                              {pedido.estado === "ESPERANDO COTIZACIÓN"
                                ? "Aprobar"
                                : "Ver"}
                              <ArrowRight className="w-3.5 h-3.5 ml-1" aria-hidden="true" />
                            </Link>
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>

      {/* Banner Garantía con acceso rápido a Equipos y Garantías */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 rounded-2xl border border-border bg-card p-5">
        <div className="flex items-center gap-3.5">
          <div className="p-2.5 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
            <ShieldCheck className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <p className="text-sm font-semibold text-foreground">
              Garantía Digital LinkFix (90 días)
            </p>
            <p className="text-xs text-muted-foreground">
              Cada reparación aprobada cuenta con respaldo en refacciones y mano de obra, activable en 1 clic.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-muted-foreground">
            <Box className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
            {pedidos.length} órdenes
          </span>
          <Button asChild variant="outline" size="sm" className="h-9 rounded-xl text-xs font-semibold">
            <Link href="/cliente/equipos">Ver garantías</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
