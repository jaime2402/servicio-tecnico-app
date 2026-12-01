"use client";

import { useState, useMemo, useRef, useEffect, useSyncExternalStore } from "react";
import { useFormStatus } from "react-dom";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { QRCodeSVG } from "qrcode.react";
import {
  AlertCircle,
  BarChart3,
  CheckCircle2,
  Columns3,
  Crown,
  Download,
  LifeBuoy,
  Loader2,
  QrCode,
  RefreshCw,
  Search,
  Store,
  Table2,
  UserCheck,
  Users,
  Wrench,
  X,
} from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import KpiMetricCard from "@/components/dashboard/KpiMetricCard";
import { AdminKanbanBoard } from "@/components/dashboard/AdminKanbanBoard";
import {
  buildVerificationPath,
  buildVerificationUrl,
  generateOrderQrToken,
} from "@/lib/qr-links";
import { cn } from "@/lib/utils";

export interface AdminOrderRow {
  id_service: number;
  id_taller: number | null;
  id_tecnico: number | null;
  clienteNombre: string;
  tallerNombre: string | null;
  marca: string;
  modelo: string;
  tipoEquipo: string;
  problema: string;
  estadoActual: string;
  tecnicoNombre: string | null;
  costoTotal: number;
  fechaIso: string;
  codigoQrEquipo?: string;
  codigoQrOrden?: string;
  pagado?: boolean;
}

export interface AdminPlatformSummary {
  talleresCount: number;
  talleresProPartner: number;
  mrrTotal: number;
  clientesCount: number;
  ingresosPagados: number;
  ingresosPendientes: number;
  ticketsAbiertos: number;
  solicitudesTechPendientes: number;
}

export interface AdminTechOption {
  id_tecnico: number;
  id_taller: number | null;
  nombre: string;
  carga: number;
}

interface AdminDashboardClientProps {
  ordenes: AdminOrderRow[];
  tecnicos: AdminTechOption[];
  platformSummary: AdminPlatformSummary;
  asignarTecnico: (formData: FormData) => Promise<void>;
}

type StatusFilter = "ALL" | "PENDING" | "ACTIVE" | "DONE";

function AssignSubmitButton({ label = "Asignar", fullWidth = false }: { label?: string; fullWidth?: boolean }) {
  const { pending } = useFormStatus();
  return (
    <Button
      type="submit"
      size="sm"
      disabled={pending}
      className={cn(
        "rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-semibold",
        fullWidth ? "flex-1 h-10 rounded-xl" : "h-8 px-3"
      )}
    >
      {pending ? (
        <Loader2 className="w-3.5 h-3.5 animate-spin mr-1" aria-hidden="true" />
      ) : (
        <Wrench className="w-3 h-3 mr-1" aria-hidden="true" />
      )}
      {pending ? "Guardando..." : label}
    </Button>
  );
}

export default function AdminDashboardClient({
  ordenes,
  tecnicos,
  platformSummary,
  asignarTecnico,
}: AdminDashboardClientProps) {
  const router = useRouter();
  const [filter, setFilter] = useState<StatusFilter>("ALL");
  const [dispatchView, setDispatchView] = useState<"table" | "kanban">("table");
  const [query, setQuery] = useState("");
  const [chartView, setChartView] = useState<"chart" | "table">("chart");
  const [qrOrder, setQrOrder] = useState<AdminOrderRow | null>(null);
  const [reassignOrderId, setReassignOrderId] = useState<number | null>(null);
  const origin = useSyncExternalStore(
    () => () => {},
    () => window.location.origin,
    () => "http://localhost:3000"
  );
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "/" || e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target as HTMLElement;
      if (target.closest("input, textarea, select")) return;
      e.preventDefault();
      searchInputRef.current?.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        router.refresh();
      }
    }, 10000);
    const onFocus = () => router.refresh();
    window.addEventListener("focus", onFocus);
    return () => {
      window.clearInterval(id);
      window.removeEventListener("focus", onFocus);
    };
  }, [router]);

  const totalOrdenes = ordenes.length;
  const pendientes = ordenes.filter((o) => !o.id_tecnico).length;
  const finalizadas = ordenes.filter(
    (o) => o.estadoActual === "FINALIZADO" || o.estadoActual === "COMPLETADO"
  ).length;
  const enProceso = totalOrdenes - pendientes - finalizadas;

  const tecnicosOcupados = tecnicos.filter((t) => t.carga > 0).length;
  const porcentajeCarga =
    tecnicos.length > 0 ? Math.round((tecnicosOcupados / tecnicos.length) * 100) : 0;

  const ingresosTotales = ordenes.reduce((sum, o) => sum + o.costoTotal, 0);

  const weeklyActivity = useMemo(() => {
    const dayNames = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
    const today = new Date();
    const buckets: { key: string; dia: string; ordenes: number; ingresos: number }[] = [];
    for (let offset = 6; offset >= 0; offset -= 1) {
      const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - offset);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      buckets.push({
        key,
        dia: offset === 0 ? "Hoy" : dayNames[d.getDay()],
        ordenes: 0,
        ingresos: 0,
      });
    }
    const bucketMap = new Map(buckets.map((b) => [b.key, b]));
    for (const o of ordenes) {
      const d = new Date(o.fechaIso);
      if (isNaN(d.getTime())) continue;
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      const b = bucketMap.get(key);
      if (b) {
        b.ordenes += 1;
        b.ingresos += Number(o.costoTotal || 0);
      }
    }
    return buckets.map(({ dia, ordenes: count, ingresos }) => ({
      dia,
      ordenes: count,
      ingresos,
    }));
  }, [ordenes]);

  const hardwareBreakdown = useMemo(() => {
    const counts = new Map<string, number>();
    for (const o of ordenes) {
      const key = o.tipoEquipo || "Otro";
      counts.set(key, (counts.get(key) || 0) + 1);
    }
    return Array.from(counts.entries()).map(([tipo, cantidad]) => ({
      tipo,
      cantidad,
    }));
  }, [ordenes]);

  const filteredOrders = useMemo(() => {
    const q = query.trim().toLowerCase();
    return ordenes.filter((o) => {
      const isDone =
        o.estadoActual === "FINALIZADO" || o.estadoActual === "COMPLETADO";
      if (filter === "PENDING" && o.id_tecnico) return false;
      if (filter === "DONE" && !isDone) return false;
      if (filter === "ACTIVE" && (!o.id_tecnico || isDone)) return false;

      if (!q) return true;
      return (
        String(o.id_service).includes(q) ||
        o.clienteNombre.toLowerCase().includes(q) ||
        o.marca.toLowerCase().includes(q) ||
        o.modelo.toLowerCase().includes(q) ||
        o.problema.toLowerCase().includes(q) ||
        (o.tallerNombre || "").toLowerCase().includes(q)
      );
    });
  }, [ordenes, filter, query]);

  const filterTabs: { id: StatusFilter; label: string; count: number }[] = [
    { id: "ALL", label: "Todas", count: totalOrdenes },
    { id: "PENDING", label: "Sin asignar", count: pendientes },
    { id: "ACTIVE", label: "En proceso", count: enProceso },
    { id: "DONE", label: "Finalizadas", count: finalizadas },
  ];

  return (
    <div className="space-y-6">
      {/* Cabecera Operativa */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-primary">
            Centro de Operaciones LinkFix
          </p>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-foreground mt-1">
            Panel Principal
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Supervisa la red de talleres, ingresos reales, asignaciones técnicas y rendimiento semanal en tiempo real.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              const header = "Folio,Cliente,Taller,Equipo,Estado,Tecnico,Total MXN,Pagado,Fecha";
              const rows = filteredOrders.map(
                (o) =>
                  `"${o.id_service}","${o.clienteNombre}","${o.tallerNombre || "Sin taller"}","${o.marca} ${o.modelo}","${o.estadoActual}","${o.tecnicoNombre || "Sin asignar"}","${o.costoTotal.toFixed(2)}","${o.pagado ? "SI" : "NO"}","${new Date(o.fechaIso).toLocaleDateString("es-MX")}"`
              );
              const blob = new Blob([[header, ...rows].join("\n")], {
                type: "text/csv;charset=utf-8;",
              });
              const url = URL.createObjectURL(blob);
              const a = document.createElement("a");
              a.href = url;
              a.download = "linkfix-ordenes-admin.csv";
              a.click();
              URL.revokeObjectURL(url);
            }}
            className="rounded-xl h-9 text-xs font-semibold cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 mr-1.5 text-primary" aria-hidden="true" />
            Exportar CSV
          </Button>
          <Button asChild variant="outline" size="sm" className="rounded-xl h-9 text-xs font-semibold">
            <Link href="/admin/auditoria">Auditoría y alertas</Link>
          </Button>
          <Button asChild variant="outline" size="sm" className="rounded-xl h-9 text-xs font-semibold">
            <Link href="/admin/suscripciones">MRR y anuncios</Link>
          </Button>
          <Button asChild variant="outline" size="sm" className="rounded-xl h-9 text-xs font-semibold">
            <Link href="/admin/tecnicos">
              <UserCheck className="w-3.5 h-3.5 mr-1.5" aria-hidden="true" />
              Ver Técnicos ({tecnicos.length})
            </Link>
          </Button>
          <Button asChild size="sm" className="rounded-xl h-9 text-xs font-semibold bg-primary text-primary-foreground hover:bg-primary/90">
            <Link href="/admin/talleres">
              <Store className="w-3.5 h-3.5 mr-1.5" aria-hidden="true" />
              Mapa Centros
            </Link>
          </Button>
        </div>
      </div>

      {/* KPI Row (21st.dev sparkline model) */}
      <section aria-label="Indicadores clave" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiMetricCard
          label="Órdenes registradas"
          value={String(totalOrdenes)}
          delta={`${finalizadas} cerradas`}
          positive
          subtitle={`${enProceso} activas · ${pendientes} sin asignar`}
          spark={weeklyActivity.map((d) => d.ordenes)}
        />
        <KpiMetricCard
          label="Pendientes de asignar"
          value={String(pendientes)}
          delta={pendientes > 0 ? "Atención" : "Al día"}
          positive={pendientes === 0}
          subtitle={pendientes > 0 ? "Requieren técnico asignado" : "Sin cola de espera"}
          spark={[0, 0, 0, 0, 0, 0, pendientes]}
        />
        <KpiMetricCard
          label="Carga técnica"
          value={`${porcentajeCarga}%`}
          delta={`${tecnicosOcupados}/${tecnicos.length}`}
          positive
          subtitle="Especialistas con orden activa"
          spark={[0, 0, 0, 0, 0, 0, porcentajeCarga]}
        />
        <KpiMetricCard
          label="Volumen cotizado"
          value={`$${ingresosTotales.toLocaleString("es-MX")}`}
          delta={`$${platformSummary.ingresosPagados.toLocaleString("es-MX")} cobrado`}
          positive
          subtitle={
            platformSummary.ingresosPendientes > 0
              ? `$${platformSummary.ingresosPendientes.toLocaleString("es-MX")} MXN por cobrar`
              : "100% liquidado en órdenes activas"
          }
          spark={weeklyActivity.map((d) => d.ingresos)}
        />
      </section>

      {/* Resumen de Red, Suscripciones y Soporte */}
      <section
        aria-label="Resumen de plataforma"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3"
      >
        <Link
          href="/admin/talleres"
          className="rounded-2xl border border-border bg-card p-4 hover:border-primary/40 transition-colors flex items-center justify-between gap-3"
        >
          <div className="space-y-0.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Centros LinkFix
            </p>
            <p className="text-lg font-bold text-foreground tabular-nums">
              {platformSummary.talleresCount} sucursales
            </p>
            <p className="text-[11px] text-muted-foreground">
              {platformSummary.talleresProPartner} con plan Pro / Partner
            </p>
          </div>
          <div className="size-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
            <Store className="w-5 h-5" aria-hidden="true" />
          </div>
        </Link>

        <Link
          href="/admin/suscripciones"
          className="rounded-2xl border border-border bg-card p-4 hover:border-primary/40 transition-colors flex items-center justify-between gap-3"
        >
          <div className="space-y-0.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              MRR Suscripciones
            </p>
            <p className="text-lg font-bold text-foreground tabular-nums">
              ${platformSummary.mrrTotal.toLocaleString("es-MX")} MXN
            </p>
            <p className="text-[11px] text-muted-foreground">
              Ingreso mensual recurrente
            </p>
          </div>
          <div className="size-10 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
            <Crown className="w-5 h-5" aria-hidden="true" />
          </div>
        </Link>

        <Link
          href="/admin/usuarios"
          className="rounded-2xl border border-border bg-card p-4 hover:border-primary/40 transition-colors flex items-center justify-between gap-3"
        >
          <div className="space-y-0.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Clientes registrados
            </p>
            <p className="text-lg font-bold text-foreground tabular-nums">
              {platformSummary.clientesCount} usuarios
            </p>
            <p className="text-[11px] text-muted-foreground">
              Cuentas activas en plataforma
            </p>
          </div>
          <div className="size-10 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <Users className="w-5 h-5" aria-hidden="true" />
          </div>
        </Link>

        <Link
          href="/admin/mensajes"
          className="rounded-2xl border border-border bg-card p-4 hover:border-primary/40 transition-colors flex items-center justify-between gap-3"
        >
          <div className="space-y-0.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Soporte y Solicitudes
            </p>
            <p className="text-lg font-bold text-foreground tabular-nums">
              {platformSummary.ticketsAbiertos} tickets
            </p>
            <p className="text-[11px] text-muted-foreground">
              {platformSummary.solicitudesTechPendientes} ingresos técnicos pendientes
            </p>
          </div>
          <div className="size-10 rounded-xl bg-sky-500/10 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
            <LifeBuoy className="w-5 h-5" aria-hidden="true" />
          </div>
        </Link>
      </section>

      {/* PANEL DE DESPACHO (Filtrable + Buscable con '/' + QR Ticket) */}
      <section className="rounded-2xl border border-border bg-card shadow-2xs overflow-hidden">
        <div className="p-4 md:p-5 border-b border-border flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-1.5 rounded-xl bg-muted/70 p-1 w-fit">
            {filterTabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={cn(
                  "h-8 px-3 rounded-lg text-xs font-semibold transition-all cursor-pointer inline-flex items-center gap-1.5",
                  filter === tab.id
                    ? "bg-card text-foreground shadow-2xs border border-border"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                {tab.label}
                <span className="font-mono text-[10px] opacity-70 tabular-nums">
                  {tab.count}
                </span>
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2.5 w-full lg:w-auto">
            <div
              role="tablist"
              aria-label="Modo de visualización del despacho"
              className="flex items-center gap-1 rounded-xl bg-muted/70 p-1 shrink-0"
            >
              <button
                type="button"
                role="tab"
                aria-selected={dispatchView === "table"}
                onClick={() => setDispatchView("table")}
                className={cn(
                  "h-8 px-2.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-all cursor-pointer",
                  dispatchView === "table"
                    ? "bg-card text-foreground shadow-2xs border border-border"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <Table2 className="w-3.5 h-3.5" aria-hidden="true" />
                Tabla
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={dispatchView === "kanban"}
                onClick={() => setDispatchView("kanban")}
                className={cn(
                  "h-8 px-2.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-all cursor-pointer",
                  dispatchView === "kanban"
                    ? "bg-card text-foreground shadow-2xs border border-border"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <Columns3 className="w-3.5 h-3.5" aria-hidden="true" />
                Kanban
              </button>
            </div>

            <label className="relative flex items-center flex-1 lg:w-64">
              <span className="sr-only">Buscar órdenes</span>
              <Search
                className="w-4 h-4 text-muted-foreground absolute left-3 pointer-events-none"
                aria-hidden="true"
              />
              <input
                ref={searchInputRef}
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Buscar folio, cliente o equipo..."
                className="w-full h-9 rounded-xl border border-input bg-background pl-9 pr-8 text-xs text-foreground placeholder:text-muted-foreground outline-none focus:border-primary focus:ring-3 focus:ring-primary/15"
              />
              <kbd className="hidden sm:inline-block pointer-events-none absolute right-2.5 rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
                /
              </kbd>
            </label>
          </div>
        </div>

        {dispatchView === "kanban" ? (
          <AdminKanbanBoard ordenes={filteredOrders} onOpenQr={setQrOrder} />
        ) : (
        <>
        {/* Vista móvil en tarjetas */}
        <div className="md:hidden divide-y divide-border">
          {filteredOrders.length === 0 ? (
            <div className="py-14 px-6 text-center text-sm text-muted-foreground">
              No se encontraron órdenes con ese filtro.
            </div>
          ) : (
            filteredOrders.map((orden) => {
              const sinAsignar = !orden.id_tecnico;
              const isDone =
                orden.estadoActual === "FINALIZADO" ||
                orden.estadoActual === "COMPLETADO";
              const tecnicosDelTaller = orden.id_taller
                ? tecnicos.filter((t) => t.id_taller === orden.id_taller)
                : tecnicos;
              const opcionesTecnico =
                tecnicosDelTaller.length > 0 ? tecnicosDelTaller : tecnicos;

              return (
                <article key={orden.id_service} className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="min-w-0">
                      <span className="font-mono text-xs font-semibold text-primary tabular-nums">
                        #{orden.id_service}
                      </span>
                      <p className="text-sm font-bold text-foreground truncate mt-0.5">
                        {orden.marca}{" "}
                        <span className="font-normal text-muted-foreground">
                          {orden.modelo}
                        </span>
                      </p>
                      <p className="text-xs text-muted-foreground mt-0.5 truncate">
                        {orden.clienteNombre} · {orden.tallerNombre || "Sin sucursal"}
                      </p>
                    </div>
                    <Badge
                      variant="outline"
                      className={cn(
                        "font-mono text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-md shrink-0",
                        sinAsignar
                          ? "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400"
                          : isDone
                            ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                            : "border-primary/30 bg-primary/10 text-primary"
                      )}
                    >
                      {sinAsignar ? "PENDIENTE" : orden.estadoActual}
                    </Badge>
                  </div>

                  <p className="text-xs text-muted-foreground line-clamp-2 flex items-start gap-1.5">
                    <AlertCircle className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{orden.problema}</span>
                  </p>

                  {orden.tecnicoNombre && reassignOrderId !== orden.id_service ? (
                    <div className="flex items-center justify-between gap-2 pt-1">
                      <div className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400 min-w-0 truncate">
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span className="truncate">{orden.tecnicoNombre}</span>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {!isDone && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => setReassignOrderId(orden.id_service)}
                            className="h-9 px-2.5 rounded-xl text-xs text-muted-foreground hover:text-foreground"
                          >
                            <RefreshCw className="w-3.5 h-3.5 mr-1" aria-hidden="true" />
                            Cambiar
                          </Button>
                        )}
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setQrOrder(orden)}
                          className="h-9 px-3 rounded-xl text-xs font-semibold"
                        >
                          <QrCode className="w-4 h-4 mr-1.5 text-primary" aria-hidden="true" />
                          QR
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <form
                      action={async (fd) => {
                        await asignarTecnico(fd);
                        setReassignOrderId(null);
                      }}
                      className="space-y-2 pt-1"
                    >
                      <input type="hidden" name="id_servicio" value={orden.id_service} />
                      <select
                        name="id_tecnico"
                        defaultValue={orden.id_tecnico ? String(orden.id_tecnico) : ""}
                        required
                        aria-label={`Seleccionar técnico para orden ${orden.id_service}`}
                        className="w-full h-10 rounded-xl border border-input bg-background px-3 text-xs font-medium text-foreground outline-none focus:border-primary"
                      >
                        <option value="">Elegir técnico...</option>
                        {opcionesTecnico.map((tec) => (
                          <option key={tec.id_tecnico} value={tec.id_tecnico}>
                            {tec.nombre} ({tec.carga} activas)
                          </option>
                        ))}
                      </select>
                      <div className="flex items-center gap-2">
                        <AssignSubmitButton
                          label={orden.tecnicoNombre ? "Reasignar" : "Asignar técnico"}
                          fullWidth
                        />
                        {reassignOrderId === orden.id_service && (
                          <Button
                            type="button"
                            variant="outline"
                            size="icon-lg"
                            onClick={() => setReassignOrderId(null)}
                            aria-label="Cancelar reasignación"
                          >
                            <X className="w-4 h-4" aria-hidden="true" />
                          </Button>
                        )}
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => setQrOrder(orden)}
                          className="h-10 px-3 rounded-xl text-xs font-semibold shrink-0"
                        >
                          <QrCode className="w-4 h-4 mr-1 text-primary" aria-hidden="true" />
                          QR
                        </Button>
                      </div>
                    </form>
                  )}
                </article>
              );
            })
          )}
        </div>

        {/* Vista escritorio en tabla */}
        <div className="hidden md:block overflow-x-auto">
          <Table>
            <TableHeader className="bg-muted/40">
              <TableRow className="hover:bg-transparent border-border">
                <TableHead className="w-[84px] pl-5 font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                  Folio
                </TableHead>
                <TableHead className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                  Cliente y Taller
                </TableHead>
                <TableHead className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                  Equipo y Falla
                </TableHead>
                <TableHead className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground text-center">
                  Estado
                </TableHead>
                <TableHead className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                  Asignación Técnica
                </TableHead>
                <TableHead className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground text-right pr-5">
                  Ticket
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredOrders.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={6}
                    className="py-16 text-center text-sm text-muted-foreground"
                  >
                    No se encontraron órdenes con ese filtro.
                  </TableCell>
                </TableRow>
              ) : (
                filteredOrders.map((orden) => {
                  const sinAsignar = !orden.id_tecnico;
                  const isDone =
                    orden.estadoActual === "FINALIZADO" ||
                    orden.estadoActual === "COMPLETADO";
                  const tecnicosDelTaller = orden.id_taller
                    ? tecnicos.filter((t) => t.id_taller === orden.id_taller)
                    : tecnicos;
                  const opcionesTecnico =
                    tecnicosDelTaller.length > 0 ? tecnicosDelTaller : tecnicos;

                  return (
                    <TableRow
                      key={orden.id_service}
                      className="border-border hover:bg-muted/35 transition-colors"
                    >
                      <TableCell className="pl-5 font-mono text-xs font-semibold text-muted-foreground tabular-nums">
                        #{orden.id_service}
                      </TableCell>

                      <TableCell>
                        <div className="space-y-1">
                          <p className="text-sm font-semibold text-foreground leading-none">
                            {orden.clienteNombre}
                          </p>
                          <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                            <Store className="w-3 h-3 text-primary" aria-hidden="true" />
                            {orden.tallerNombre || "Sin sucursal"}
                          </span>
                        </div>
                      </TableCell>

                      <TableCell>
                        <div className="space-y-1 max-w-[260px]">
                          <p className="text-sm font-semibold text-foreground leading-none">
                            {orden.marca}{" "}
                            <span className="font-normal text-muted-foreground">
                              {orden.modelo}
                            </span>
                          </p>
                          <p className="text-xs text-muted-foreground truncate flex items-center gap-1">
                            <AlertCircle className="w-3 h-3 text-amber-500 shrink-0" aria-hidden="true" />
                            {orden.problema}
                          </p>
                        </div>
                      </TableCell>

                      <TableCell className="text-center">
                        <Badge
                          variant="outline"
                          className={cn(
                            "font-mono text-[10px] font-semibold uppercase tracking-wider px-2.5 py-1 rounded-md",
                            sinAsignar
                              ? "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400"
                              : isDone
                                ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                                : "border-primary/30 bg-primary/10 text-primary"
                          )}
                        >
                          {sinAsignar ? "PENDIENTE" : orden.estadoActual}
                        </Badge>
                      </TableCell>

                      <TableCell>
                        {orden.tecnicoNombre && reassignOrderId !== orden.id_service ? (
                          <div className="flex items-center gap-2">
                            <div className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                              {orden.tecnicoNombre}
                            </div>
                            {!isDone && (
                              <Button
                                type="button"
                                variant="ghost"
                                size="xs"
                                onClick={() => setReassignOrderId(orden.id_service)}
                                className="text-muted-foreground hover:text-foreground"
                                title="Reasignar especialista"
                              >
                                <RefreshCw className="w-3 h-3 mr-1" aria-hidden="true" />
                                Cambiar
                              </Button>
                            )}
                          </div>
                        ) : (
                          <form
                            action={async (fd) => {
                              await asignarTecnico(fd);
                              setReassignOrderId(null);
                            }}
                            className="flex items-center gap-2"
                          >
                            <input
                              type="hidden"
                              name="id_servicio"
                              value={orden.id_service}
                            />
                            <select
                              name="id_tecnico"
                              defaultValue={orden.id_tecnico ? String(orden.id_tecnico) : ""}
                              required
                              aria-label={`Seleccionar técnico para orden ${orden.id_service}`}
                              className="h-8 w-[180px] rounded-lg border border-input bg-background px-2.5 text-xs font-medium text-foreground outline-none focus:border-primary"
                            >
                              <option value="">Elegir técnico...</option>
                              {opcionesTecnico.map((tec) => (
                                <option
                                  key={tec.id_tecnico}
                                  value={tec.id_tecnico}
                                >
                                  {tec.nombre} ({tec.carga} activas)
                                </option>
                              ))}
                            </select>
                            <AssignSubmitButton
                              label={orden.tecnicoNombre ? "Guardar" : "Asignar"}
                            />
                            {reassignOrderId === orden.id_service && (
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon-sm"
                                onClick={() => setReassignOrderId(null)}
                                aria-label="Cancelar reasignación"
                              >
                                <X className="w-3.5 h-3.5" aria-hidden="true" />
                              </Button>
                            )}
                          </form>
                        )}
                      </TableCell>

                      <TableCell className="text-right pr-5">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => setQrOrder(orden)}
                          className="h-8 rounded-lg text-xs text-muted-foreground hover:text-primary cursor-pointer"
                        >
                          <QrCode className="w-4 h-4 mr-1" aria-hidden="true" />
                          QR
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </div>
        </>
        )}
      </section>

      {/* ANALÍTICA CON RECHARTS + TOGGLE GRÁFICA/TABLA (21st.dev model) */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-8 rounded-2xl border border-border bg-card p-5 shadow-2xs">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <div>
              <h2 className="text-base font-semibold text-foreground">
                Actividad semanal e ingresos estimados
              </h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                Evolución operativa de órdenes atendidas en los últimos 7 días
              </p>
            </div>

            <div className="inline-flex rounded-lg border border-border bg-muted/60 p-0.5">
              <button
                type="button"
                onClick={() => setChartView("chart")}
                className={cn(
                  "inline-flex items-center gap-1.5 h-7 px-2.5 rounded-md text-xs font-semibold transition-colors cursor-pointer",
                  chartView === "chart"
                    ? "bg-card text-foreground shadow-2xs"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <BarChart3 className="w-3.5 h-3.5" aria-hidden="true" />
                Gráfica
              </button>
              <button
                type="button"
                onClick={() => setChartView("table")}
                className={cn(
                  "inline-flex items-center gap-1.5 h-7 px-2.5 rounded-md text-xs font-semibold transition-colors cursor-pointer",
                  chartView === "table"
                    ? "bg-card text-foreground shadow-2xs"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <Table2 className="w-3.5 h-3.5" aria-hidden="true" />
                Tabla
              </button>
            </div>
          </div>

          {chartView === "chart" ? (
            <div className="h-[240px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={weeklyActivity}
                  margin={{ top: 8, right: 12, left: -12, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id="linkfixRevGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="var(--primary)" stopOpacity={0.28} />
                      <stop offset="95%" stopColor="var(--primary)" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                  <XAxis
                    dataKey="dia"
                    tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "var(--card)",
                      borderColor: "var(--border)",
                      borderRadius: "12px",
                      fontSize: "12px",
                      color: "var(--foreground)",
                    }}
                    formatter={(val) => [`$${Number(val).toLocaleString("es-MX")} MXN`, "Cotizado"]}
                  />
                  <Area
                    type="monotone"
                    dataKey="ingresos"
                    stroke="var(--primary)"
                    strokeWidth={2.2}
                    fillOpacity={1}
                    fill="url(#linkfixRevGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="border-border">
                    <TableHead className="text-xs">Día</TableHead>
                    <TableHead className="text-xs text-right">Órdenes</TableHead>
                    <TableHead className="text-xs text-right">Volumen MXN</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {weeklyActivity.map((row) => (
                    <TableRow key={row.dia} className="border-border">
                      <TableCell className="font-medium text-xs">{row.dia}</TableCell>
                      <TableCell className="text-right font-mono text-xs tabular-nums">
                        {row.ordenes}
                      </TableCell>
                      <TableCell className="text-right font-mono text-xs tabular-nums font-semibold">
                        ${row.ingresos.toLocaleString("es-MX")}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </div>

        {/* Distribución por Hardware (Recharts BarChart) */}
        <div className="lg:col-span-4 rounded-2xl border border-border bg-card p-5 shadow-2xs flex flex-col justify-between">
          <div>
            <h2 className="text-base font-semibold text-foreground">
              Hardware en soporte
            </h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              Órdenes por categoría de dispositivo
            </p>
          </div>

          <div className="h-[220px] w-full mt-4">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={hardwareBreakdown}
                layout="vertical"
                margin={{ top: 4, right: 16, left: 0, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" horizontal={false} />
                <XAxis
                  type="number"
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  type="category"
                  dataKey="tipo"
                  width={82}
                  tick={{ fontSize: 11, fill: "var(--foreground)" }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: "var(--muted)", opacity: 0.5 }}
                  contentStyle={{
                    backgroundColor: "var(--card)",
                    borderColor: "var(--border)",
                    borderRadius: "10px",
                    fontSize: "12px",
                  }}
                />
                <Bar
                  dataKey="cantidad"
                  name="Equipos"
                  fill="var(--primary)"
                  radius={[0, 6, 6, 0]}
                  barSize={20}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* Modal Etiqueta QR de Orden (qrcode.react) */}
      <Dialog open={!!qrOrder} onOpenChange={(open) => !open && setQrOrder(null)}>
        <DialogContent className="sm:max-w-[380px] rounded-2xl bg-card border-border">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold text-foreground">
              Etiqueta de Orden #{qrOrder?.id_service}
            </DialogTitle>
            <DialogDescription>
              Imprime o verifica el pase QR único vinculado al dispositivo y su orden de taller.
            </DialogDescription>
          </DialogHeader>
          {qrOrder && (
            <div className="flex flex-col items-center text-center gap-4 py-2">
              <Link
                href={buildVerificationPath(
                  qrOrder.codigoQrEquipo ||
                    qrOrder.codigoQrOrden ||
                    generateOrderQrToken(qrOrder.id_service, 1)
                )}
                className="p-4 rounded-2xl bg-white border border-slate-200 hover:border-primary transition-colors shadow-xs"
                title="Abrir verificador oficial QR"
              >
                <QRCodeSVG
                  value={buildVerificationUrl(
                    qrOrder.codigoQrEquipo ||
                      qrOrder.codigoQrOrden ||
                      generateOrderQrToken(qrOrder.id_service, 1),
                    origin
                  )}
                  size={168}
                  level="M"
                />
              </Link>
              <div className="space-y-1">
                <p className="text-sm font-bold text-foreground">
                  {qrOrder.marca} {qrOrder.modelo}
                </p>
                {qrOrder.codigoQrEquipo && (
                  <p className="font-mono text-[11px] font-semibold text-primary">
                    {qrOrder.codigoQrEquipo}
                  </p>
                )}
                <p className="text-xs text-muted-foreground">
                  Cliente: {qrOrder.clienteNombre}
                </p>
                <p className="font-mono text-[11px] text-primary font-semibold">
                  Estado: {qrOrder.estadoActual}
                </p>
              </div>
              <div className="grid grid-cols-2 gap-2 w-full">
                <Button
                  asChild
                  className="w-full rounded-xl h-10 bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-semibold"
                >
                  <Link
                    href={buildVerificationPath(
                      qrOrder.codigoQrEquipo ||
                        qrOrder.codigoQrOrden ||
                        generateOrderQrToken(qrOrder.id_service, 1)
                    )}
                  >
                    Verificar QR
                  </Link>
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => window.print()}
                  className="w-full rounded-xl h-10 text-xs font-semibold cursor-pointer"
                >
                  Imprimir etiqueta
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
