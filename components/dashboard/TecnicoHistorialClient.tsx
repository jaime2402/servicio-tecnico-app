"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Ban,
  Calendar,
  CheckCircle2,
  Download,
  MapPin,
  QrCode,
  Search,
  Star,
} from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import KpiMetricCard from "@/components/dashboard/KpiMetricCard";
import { buildVerificationPath } from "@/lib/qr-links";
import { cn } from "@/lib/utils";

export interface TecnicoHistorialItem {
  id_service: number;
  marca: string;
  modelo: string;
  clienteNombre: string;
  direccion: string;
  problemaReportado: string;
  diagnosticoTecnico: string | null;
  costoTotal: number;
  pagado: boolean;
  esGarantia: boolean;
  estadoActual: string;
  fechaCierreIso: string | null;
  codigoQrEquipo: string;
  estrellas: number | null;
  comentarioResena: string | null;
}

type HistoryFilter = "FINALIZADOS" | "CANCELADOS" | "TODOS";
type SortOrder = "RECIENTES" | "MONTO" | "RATING";

export default function TecnicoHistorialClient({
  items,
  baseCommissionPct = 30,
  bonusCommissionPct = 35,
}: {
  items: TecnicoHistorialItem[];
  baseCommissionPct?: number;
  bonusCommissionPct?: number;
}) {
  const [filter, setFilter] = useState<HistoryFilter>("FINALIZADOS");
  const [sortBy, setSortBy] = useState<SortOrder>("RECIENTES");
  const [query, setQuery] = useState("");

  const finalizados = useMemo(
    () =>
      items.filter(
        (i) => i.estadoActual === "FINALIZADO" || i.estadoActual === "COMPLETADO"
      ),
    [items]
  );
  const cancelados = useMemo(
    () => items.filter((i) => i.estadoActual === "CANCELADO"),
    [items]
  );

  const facturacionTotal = useMemo(
    () => finalizados.reduce((acc, i) => acc + (i.esGarantia ? 0 : i.costoTotal), 0),
    [finalizados]
  );

  const conResena = useMemo(
    () => items.filter((i) => typeof i.estrellas === "number" && i.estrellas > 0),
    [items]
  );
  const promedioRatingNum = useMemo(() => {
    if (conResena.length === 0) return 0;
    return (
      conResena.reduce((acc, i) => acc + Number(i.estrellas || 0), 0) / conResena.length
    );
  }, [conResena]);

  const promedioRating = useMemo(() => {
    if (conResena.length === 0) return "—";
    return `${promedioRatingNum.toFixed(1)} ★`;
  }, [conResena, promedioRatingNum]);

  // Comisión estimada conectada a Políticas Globales de LinkFix HQ
  const bonoCalidadActivo = promedioRatingNum >= 4.8 && conResena.length > 0;
  const comisionEstimada = useMemo(() => {
    const pct = bonoCalidadActivo ? bonusCommissionPct : baseCommissionPct;
    return Math.round(facturacionTotal * (pct / 100));
  }, [facturacionTotal, bonoCalidadActivo, baseCommissionPct, bonusCommissionPct]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = items.filter((item) => {
      const isFin =
        item.estadoActual === "FINALIZADO" || item.estadoActual === "COMPLETADO";
      if (filter === "FINALIZADOS" && !isFin) return false;
      if (filter === "CANCELADOS" && item.estadoActual !== "CANCELADO") return false;
      if (q) {
        const hay = [
          `#${item.id_service}`,
          String(item.id_service),
          item.marca,
          item.modelo,
          item.clienteNombre,
          item.diagnosticoTecnico || "",
          item.problemaReportado,
        ]
          .join(" ")
          .toLowerCase();
        return hay.includes(q);
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === "MONTO") return b.costoTotal - a.costoTotal;
      if (sortBy === "RATING") return (b.estrellas || 0) - (a.estrellas || 0);
      return (
        new Date(b.fechaCierreIso || 0).getTime() -
        new Date(a.fechaCierreIso || 0).getTime()
      );
    });
  }, [items, filter, query, sortBy]);

  const handleExportCsv = () => {
    const header = [
      "Folio",
      "Estado",
      "Cliente",
      "Dispositivo",
      "Diagnostico Aplicado",
      "Monto MXN",
      "Pagado",
      "Rating",
      "Fecha Cierre",
    ];
    const rows = filtered.map((item) => [
      `#${item.id_service}`,
      item.estadoActual,
      item.clienteNombre,
      `${item.marca} ${item.modelo}`,
      (item.diagnosticoTecnico || item.problemaReportado).replace(/"/g, '""'),
      item.esGarantia ? "0.00" : item.costoTotal.toFixed(2),
      item.esGarantia ? "Garantia" : item.pagado ? "Si" : "Pendiente",
      item.estrellas ? `${item.estrellas}/5` : "Sin calificar",
      item.fechaCierreIso
        ? new Date(item.fechaCierreIso).toLocaleDateString("es-MX")
        : "",
    ]);
    const csv = [
      header.join(","),
      ...rows.map((r) => r.map((v) => `"${v}"`).join(",")),
    ].join("\n");

    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `linkfix-mis-reparaciones-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6 pb-8">
      {/* Cabecera */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-primary">
            Historial Operativo y Liquidaciones
          </p>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-foreground mt-1">
            Mis Reparaciones Completadas
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Consulta diagnósticos ejecutados, montos facturados, calificaciones y certificados QR.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 h-10 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
            <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
            <span className="font-mono tabular-nums">{finalizados.length}</span>{" "}
            {finalizados.length === 1 ? "entrega" : "entregas"}
          </div>
          <Button
            type="button"
            variant="outline"
            disabled={filtered.length === 0}
            onClick={handleExportCsv}
            className="h-10 rounded-xl text-xs font-semibold"
          >
            <Download className="w-3.5 h-3.5 mr-1.5 text-primary" aria-hidden="true" />
            Exportar CSV
          </Button>
        </div>
      </div>

      {/* KPIs */}
      <section aria-labelledby="hist-kpi-heading">
        <h2 id="hist-kpi-heading" className="sr-only">
          Métricas de reparaciones completadas
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <KpiMetricCard
            label="Servicios cerrados"
            value={String(finalizados.length)}
            delta={cancelados.length > 0 ? `${cancelados.length} canc.` : "100% éxito"}
            positive={cancelados.length === 0}
            subtitle="Entregas finalizadas con garantía digital"
          />
          <KpiMetricCard
            label="Facturación gestionada"
            value={`$${facturacionTotal.toLocaleString("es-MX", { maximumFractionDigits: 0 })}`}
            subtitle="Importe acumulado en servicios cerrados (MXN)"
            positive
          />
          <KpiMetricCard
            label="Comisión estimada"
            value={`$${comisionEstimada.toLocaleString("es-MX", { maximumFractionDigits: 0 })}`}
            delta={bonoCalidadActivo ? "35% (Bono ★)" : "30% base"}
            subtitle={
              bonoCalidadActivo
                ? "Incluye +5% bono por calificación ≥ 4.8★"
                : "30% sobre servicios liquidados (MXN)"
            }
            positive
          />
          <KpiMetricCard
            label="Calificación promedio"
            value={promedioRating}
            subtitle={
              conResena.length === 1
                ? "Basado en 1 evaluación verificada"
                : `Basado en ${conResena.length} evaluaciones verificadas`
            }
            positive
          />
        </div>
      </section>

      {/* Filtros y búsqueda */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Filtrar historial por estado"
          className="flex flex-wrap items-center gap-1 rounded-xl bg-muted/70 p-1 w-fit"
        >
          {(
            [
              { id: "FINALIZADOS", label: "Finalizados", count: finalizados.length },
              { id: "CANCELADOS", label: "Cancelados", count: cancelados.length },
              { id: "TODOS", label: "Todos", count: items.length },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={filter === t.id}
              onClick={() => setFilter(t.id)}
              className={cn(
                "h-10 sm:h-9 px-3.5 rounded-lg text-xs font-semibold transition-all cursor-pointer inline-flex items-center gap-1.5",
                filter === t.id
                  ? "bg-card text-foreground shadow-2xs border border-border"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              {t.label}
              <span className="font-mono text-[11px] opacity-75 tabular-nums">{t.count}</span>
            </button>
          ))}
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
          <label className="relative flex-1 sm:w-64">
            <span className="sr-only">Buscar en historial de reparaciones</span>
            <Search
              className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar #folio, cliente o diagnóstico..."
              className="w-full h-10 rounded-xl border border-input bg-card pl-9 pr-3 text-xs text-foreground placeholder:text-muted-foreground outline-none focus:border-primary"
            />
          </label>

          <select
            aria-label="Ordenar historial"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortOrder)}
            className="h-10 rounded-xl border border-input bg-card px-3 text-xs font-medium text-foreground outline-none focus:border-primary"
          >
            <option value="RECIENTES">Más recientes</option>
            <option value="MONTO">Mayor monto</option>
            <option value="RATING">Mejor calificación</option>
          </select>
        </div>
      </div>

      {/* Vista móvil en tarjetas */}
      <div className="md:hidden space-y-3">
        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-border bg-card py-14 px-6 text-center space-y-2">
            <p className="text-sm font-semibold text-foreground">Sin registros en este filtro</p>
            <p className="text-xs text-muted-foreground">
              Ajusta el filtro o regresa a tu ruta operativa para cerrar servicios activos.
            </p>
            <Button asChild variant="outline" size="sm" className="mt-2 h-9 rounded-xl text-xs">
              <Link href="/tecnico">Ir a Ruta de Servicios</Link>
            </Button>
          </div>
        ) : (
          filtered.map((servicio) => {
            const isCancel = servicio.estadoActual === "CANCELADO";
            return (
              <article
                key={servicio.id_service}
                className="rounded-2xl border border-border bg-card p-4 shadow-2xs space-y-3"
              >
                <div className="flex items-start justify-between gap-2.5">
                  <div className="min-w-0">
                    <span className="font-mono text-xs font-semibold text-primary tabular-nums">
                      #{servicio.id_service}
                    </span>
                    <h2 className="text-sm font-bold text-foreground truncate mt-0.5">
                      {servicio.marca}{" "}
                      <span className="font-normal text-muted-foreground">{servicio.modelo}</span>
                    </h2>
                  </div>
                  <Badge
                    variant="outline"
                    className={cn(
                      "font-mono text-[10px] uppercase shrink-0",
                      isCancel
                        ? "border-destructive/30 bg-destructive/10 text-destructive"
                        : "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                    )}
                  >
                    {isCancel ? "Cancelado" : "Terminado"}
                  </Badge>
                </div>

                <div className="rounded-xl border border-border bg-muted/30 p-2.5 text-xs">
                  <p className="font-mono text-[10px] uppercase text-muted-foreground">
                    Diagnóstico aplicado
                  </p>
                  <p className="text-foreground/90 mt-0.5 line-clamp-2">
                    {servicio.diagnosticoTecnico || servicio.problemaReportado}
                  </p>
                </div>

                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-mono font-bold text-foreground tabular-nums">
                    {servicio.esGarantia
                      ? "$0.00 (Garantía)"
                      : `$${servicio.costoTotal.toLocaleString("es-MX", { minimumFractionDigits: 2 })} MXN`}
                  </span>
                  {servicio.estrellas ? (
                    <span className="inline-flex items-center gap-1 rounded-md bg-amber-500/10 px-2 py-0.5 font-mono text-xs font-bold text-amber-600 dark:text-amber-400">
                      <Star className="w-3 h-3 fill-amber-400 text-amber-400" aria-hidden="true" />
                      {servicio.estrellas}.0
                    </span>
                  ) : (
                    <span className="text-[11px] text-muted-foreground">Sin reseña</span>
                  )}
                </div>

                <div className="pt-2 border-t border-border flex items-center justify-between gap-2 text-xs text-muted-foreground">
                  <div className="min-w-0">
                    <p className="font-semibold text-foreground truncate">
                      {servicio.clienteNombre}
                    </p>
                    <p className="flex items-center gap-1 truncate mt-0.5">
                      <MapPin className="w-3 h-3 shrink-0" aria-hidden="true" />
                      <span className="truncate">{servicio.direccion}</span>
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <Button asChild size="sm" variant="outline" className="h-9 rounded-lg text-xs">
                      <Link href={`/tecnico/servicio/${servicio.id_service}`}>
                        Expediente
                        <ArrowUpRight className="w-3.5 h-3.5 ml-1" aria-hidden="true" />
                      </Link>
                    </Button>
                  </div>
                </div>
              </article>
            );
          })
        )}
      </div>

      {/* Vista escritorio en tabla */}
      <div className="hidden md:block rounded-2xl border border-border bg-card shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <Table>
            <caption className="sr-only">
              Historial de reparaciones cerradas y canceladas del especialista
            </caption>
            <TableHeader className="bg-muted/40">
              <TableRow className="border-border hover:bg-transparent">
                <TableHead scope="col" className="w-[88px] pl-5 font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                  Folio
                </TableHead>
                <TableHead scope="col" className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                  Cliente y Equipo
                </TableHead>
                <TableHead scope="col" className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                  Diagnóstico aplicado
                </TableHead>
                <TableHead scope="col" className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground text-right">
                  Monto
                </TableHead>
                <TableHead scope="col" className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground text-center">
                  Rating
                </TableHead>
                <TableHead scope="col" className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground text-center">
                  Cierre
                </TableHead>
                <TableHead scope="col" className="pr-5 font-mono text-[11px] uppercase tracking-wider text-muted-foreground text-right">
                  Acciones
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="py-16 text-center text-sm text-muted-foreground">
                    No se encontraron reparaciones con los filtros actuales.
                  </TableCell>
                </TableRow>
              ) : (
                filtered.map((servicio) => {
                  const isCancel = servicio.estadoActual === "CANCELADO";
                  return (
                    <TableRow key={servicio.id_service} className="border-border hover:bg-muted/35">
                      <TableCell className="pl-5">
                        <span className="font-mono text-xs font-semibold text-primary tabular-nums block">
                          #{servicio.id_service}
                        </span>
                        <Badge
                          variant="outline"
                          className={cn(
                            "mt-1 font-mono text-[10px] uppercase",
                            isCancel
                              ? "border-destructive/30 bg-destructive/10 text-destructive"
                              : "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                          )}
                        >
                          {isCancel ? (
                            <Ban className="w-2.5 h-2.5 mr-1" aria-hidden="true" />
                          ) : null}
                          {isCancel ? "Cancelado" : "Entregado"}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <p className="text-sm font-semibold text-foreground">
                          {servicio.marca}{" "}
                          <span className="font-normal text-muted-foreground">
                            {servicio.modelo}
                          </span>
                        </p>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          {servicio.clienteNombre}
                        </p>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground max-w-[260px]">
                        <p className="line-clamp-2 text-foreground/85">
                          {servicio.diagnosticoTecnico || servicio.problemaReportado}
                        </p>
                      </TableCell>
                      <TableCell className="text-right">
                        <p className="font-mono text-xs font-bold text-foreground tabular-nums">
                          {servicio.esGarantia
                            ? "$0.00"
                            : `$${servicio.costoTotal.toLocaleString("es-MX", { minimumFractionDigits: 2 })}`}
                        </p>
                        <span className="font-mono text-[10px] text-muted-foreground">
                          {servicio.esGarantia
                            ? "Garantía"
                            : servicio.pagado
                              ? "Liquidado"
                              : "Pendiente"}
                        </span>
                      </TableCell>
                      <TableCell className="text-center">
                        {servicio.estrellas ? (
                          <div
                            className="inline-flex flex-col items-center gap-0.5"
                            title={servicio.comentarioResena || undefined}
                          >
                            <span className="inline-flex items-center gap-1 rounded-md bg-amber-500/10 px-2 py-0.5 font-mono text-xs font-bold text-amber-600 dark:text-amber-400">
                              <Star
                                className="w-3 h-3 fill-amber-400 text-amber-400"
                                aria-hidden="true"
                              />
                              {servicio.estrellas}.0
                            </span>
                            {servicio.comentarioResena && (
                              <span className="text-[10px] text-muted-foreground max-w-[120px] truncate">
                                &ldquo;{servicio.comentarioResena}&rdquo;
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="text-xs text-muted-foreground">—</span>
                        )}
                      </TableCell>
                      <TableCell className="text-center text-xs text-muted-foreground tabular-nums">
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                          {servicio.fechaCierreIso
                            ? new Date(servicio.fechaCierreIso).toLocaleDateString("es-MX", {
                                day: "2-digit",
                                month: "short",
                              })
                            : "---"}
                        </span>
                      </TableCell>
                      <TableCell className="pr-5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <Button
                            asChild
                            variant="ghost"
                            size="icon-sm"
                            title="Ver certificado QR"
                          >
                            <Link
                              href={buildVerificationPath(servicio.codigoQrEquipo)}
                              aria-label={`Abrir certificado QR de la orden #${servicio.id_service}`}
                            >
                              <QrCode className="w-4 h-4 text-primary" aria-hidden="true" />
                            </Link>
                          </Button>
                          <Button
                            asChild
                            variant="outline"
                            size="sm"
                            className="h-8 rounded-lg text-xs font-semibold"
                          >
                            <Link href={`/tecnico/servicio/${servicio.id_service}`}>
                              Expediente
                              <ArrowUpRight className="w-3.5 h-3.5 ml-1" aria-hidden="true" />
                            </Link>
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </div>
      </div>
    </div>
  );
}
