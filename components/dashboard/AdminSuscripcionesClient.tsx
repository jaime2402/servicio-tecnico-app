"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  CheckCircle2,
  Crown,
  DollarSign,
  Download,
  Eye,
  EyeOff,
  Loader2,
  Megaphone,
  MousePointerClick,
  RefreshCw,
  Search,
  Sparkles,
  Store,
  Trash2,
  TrendingUp,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/ToastProvider";
import { cn } from "@/lib/utils";
import type { PlanTaller } from "@/lib/mock-data";

export interface AdminBranchBillingItem {
  id_taller: number;
  razon_social: string;
  rfc: string;
  email_dueno: string;
  plan: PlanTaller;
  estado: string;
  visibilidad_activa: boolean;
  precio_mensual: number;
  periodo: "MENSUAL" | "ANUAL";
  renovacion_auto: boolean;
  fecha_fin: string | null;
  ordenes_totales: number;
  gmv_liquidado: number;
  anuncios_activos: number;
  anuncios_totales: number;
}

export interface AdminAdModerationItem {
  id_anuncio: number;
  id_taller: number;
  tallerNombre: string;
  planTaller: PlanTaller;
  suscripcionActiva: boolean;
  titulo: string;
  descripcion: string;
  etiqueta_promo: string;
  categoria: string;
  imagen_url: string;
  activo: boolean;
  visibleEnPortal: boolean;
  vistas: number;
  clics: number;
  solicitudes: number;
  vigencia_hasta: string;
  creado_en: string;
}

type RevenueTab = "PLANES" | "ANUNCIOS";

export default function AdminSuscripcionesClient({
  branches,
  anuncios,
  gmvGlobal,
}: {
  branches: AdminBranchBillingItem[];
  anuncios: AdminAdModerationItem[];
  gmvGlobal: number;
}) {
  const router = useRouter();
  const toast = useToast();
  const [tab, setTab] = useState<RevenueTab>("PLANES");
  const [query, setQuery] = useState("");
  const [busyBranchId, setBusyBranchId] = useState<number | null>(null);
  const [busyAdId, setBusyAdId] = useState<number | null>(null);

  const mrr = useMemo(
    () => branches.reduce((acc, b) => acc + (b.visibilidad_activa ? b.precio_mensual : 0), 0),
    [branches]
  );
  const arr = mrr * 12;
  const paidBranches = branches.filter((b) => b.visibilidad_activa);
  const partnerCount = paidBranches.filter((b) => b.plan === "PARTNER").length;
  const proCount = paidBranches.filter((b) => b.plan === "PRO").length;
  const freeCount = branches.length - paidBranches.length;

  const totalViews = anuncios.reduce((acc, a) => acc + a.vistas, 0);
  const totalClicks = anuncios.reduce((acc, a) => acc + a.clics, 0);
  const totalLeads = anuncios.reduce((acc, a) => acc + a.solicitudes, 0);
  const globalCtr = totalViews > 0 ? ((totalClicks / totalViews) * 100).toFixed(1) : "0.0";

  const filteredBranches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return branches;
    return branches.filter((b) =>
      [b.razon_social, b.rfc, b.email_dueno, b.plan].join(" ").toLowerCase().includes(q)
    );
  }, [branches, query]);

  const filteredAds = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return anuncios;
    return anuncios.filter((a) =>
      [a.titulo, a.descripcion, a.tallerNombre, a.categoria, a.etiqueta_promo]
        .join(" ")
        .toLowerCase()
        .includes(q)
    );
  }, [anuncios, query]);

  const handlePlanChange = async (idTaller: number, nextPlan: PlanTaller) => {
    setBusyBranchId(idTaller);
    try {
      const res = await fetch("/api/taller/suscripcion", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id_taller: idTaller,
          plan: nextPlan,
          action: nextPlan === "FREE" ? "CANCELAR_PLAN" : "CAMBIAR_PLAN",
        }),
      });
      const data = await res.json();
      if (res.ok) {
        toast.success("Plan actualizado por HQ", data.message);
        router.refresh();
      } else {
        toast.error("No se pudo actualizar", data.error || "Intenta nuevamente.");
      }
    } catch {
      toast.error("Error de conexión", "No fue posible contactar el servidor.");
    } finally {
      setBusyBranchId(null);
    }
  };

  const handleToggleAutoRenew = async (branch: AdminBranchBillingItem) => {
    if (!branch.visibilidad_activa) return;
    setBusyBranchId(branch.id_taller);
    try {
      const res = await fetch("/api/taller/suscripcion", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id_taller: branch.id_taller,
          action: "TOGGLE_RENOVACION",
          renovacion_auto: !branch.renovacion_auto,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        toast.info("Renovación actualizada", data.message);
        router.refresh();
      } else {
        toast.error("Error", data.error || "No se pudo cambiar renovación.");
      }
    } finally {
      setBusyBranchId(null);
    }
  };

  const handleToggleAd = async (ad: AdminAdModerationItem) => {
    setBusyAdId(ad.id_anuncio);
    try {
      const res = await fetch("/api/anuncios", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id_anuncio: ad.id_anuncio,
          action: "TOGGLE_ACTIVO",
        }),
      });
      const data = await res.json();
      if (res.ok) {
        toast.success(
          ad.activo ? "Anuncio pausado por moderación" : "Anuncio habilitado",
          `${ad.titulo} (${ad.tallerNombre})`
        );
        router.refresh();
      } else {
        toast.error("Error", data.error || "No se pudo cambiar estado del anuncio.");
      }
    } finally {
      setBusyAdId(null);
    }
  };

  const handleDeleteAd = async (ad: AdminAdModerationItem) => {
    setBusyAdId(ad.id_anuncio);
    try {
      const res = await fetch(`/api/anuncios?id=${ad.id_anuncio}`, {
        method: "DELETE",
      });
      if (res.ok) {
        toast.info(
          "Anuncio retirado",
          `Se eliminó "${ad.titulo}" del catálogo promocional.`
        );
        router.refresh();
      } else {
        const data = await res.json().catch(() => ({}));
        toast.error("Error", data.error || "No se pudo retirar el anuncio.");
      }
    } finally {
      setBusyAdId(null);
    }
  };

  const exportRevenueCsv = () => {
    const header = [
      "ID_Taller",
      "Sucursal",
      "RFC",
      "Correo_Titular",
      "Plan",
      "Visibilidad_Activa",
      "MRR_MXN",
      "Ordenes",
      "GMV_Liquidado_MXN",
      "Anuncios_Activos",
    ];
    const rows = branches.map((b) => [
      b.id_taller,
      `"${b.razon_social.replace(/"/g, '""')}"`,
      b.rfc,
      b.email_dueno,
      b.plan,
      b.visibilidad_activa ? "SI" : "NO",
      b.precio_mensual,
      b.ordenes_totales,
      b.gmv_liquidado,
      b.anuncios_activos,
    ]);
    const csv = "\uFEFF" + [header.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `linkfix-hq-suscripciones-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Reporte financiero exportado", "Archivo CSV descargado correctamente.");
  };

  return (
    <div className="space-y-6 pb-8">
      {/* Cabecera ejecutiva */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <p className="font-mono text-[11px] font-semibold uppercase tracking-widest text-primary">
            Monetización SaaS · Planes de Talleres y Escaparate Comercial
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
            Suscripciones, MRR y moderación de anuncios
          </h1>
          <p className="text-sm text-muted-foreground max-w-2xl">
            Controla los ingresos recurrentes por visibilidad (Pro y Partner), ajusta planes por sucursal y audita las campañas publicadas en el Portal Cliente.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button
            type="button"
            variant="outline"
            onClick={exportRevenueCsv}
            className="h-10 rounded-xl border-border bg-card hover:bg-muted text-xs font-semibold cursor-pointer"
          >
            <Download className="w-4 h-4 mr-1.5 text-primary" aria-hidden="true" />
            Exportar CSV
          </Button>
          <Button
            asChild
            variant="outline"
            className="h-10 rounded-xl border-border bg-card hover:bg-muted text-xs font-semibold"
          >
            <Link href="/admin/talleres">
              <Store className="w-4 h-4 mr-1.5 text-primary" aria-hidden="true" />
              Supervisar sucursales
            </Link>
          </Button>
        </div>
      </div>

      {/* KPIs estilo 21st.dev Revenue Velocity + Billing Overview */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-border bg-card p-5 space-y-2 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
            <span>MRR SaaS Activo</span>
            <span className="size-8 rounded-lg bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <TrendingUp className="w-4 h-4" aria-hidden="true" />
            </span>
          </div>
          <p className="text-2xl font-bold tracking-tight text-foreground font-mono tabular-nums">
            ${mrr.toLocaleString("es-MX")}{" "}
            <span className="text-xs font-sans font-normal text-muted-foreground">MXN/mes</span>
          </p>
          <p className="text-xs text-muted-foreground font-mono tabular-nums">
            ARR proyectado: ${arr.toLocaleString("es-MX")} MXN/año
          </p>
        </div>

        <div className="rounded-2xl border border-border bg-card p-5 space-y-2 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
            <span>GMV Liquidado en Red</span>
            <span className="size-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
              <DollarSign className="w-4 h-4" aria-hidden="true" />
            </span>
          </div>
          <p className="text-2xl font-bold tracking-tight text-foreground font-mono tabular-nums">
            ${gmvGlobal.toLocaleString("es-MX")}{" "}
            <span className="text-xs font-sans font-normal text-muted-foreground">MXN</span>
          </p>
          <p className="text-xs text-muted-foreground">
            Volumen transaccionado en reparaciones pagadas
          </p>
        </div>

        <div className="rounded-2xl border border-border bg-card p-5 space-y-2.5 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
            <span>Adopción de Planes Pagados</span>
            <span className="size-8 rounded-lg bg-amber-500/12 text-amber-600 dark:text-amber-400 flex items-center justify-center">
              <Crown className="w-4 h-4" aria-hidden="true" />
            </span>
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <p className="text-2xl font-bold tracking-tight text-foreground tabular-nums">
              {paidBranches.length} / {branches.length}
            </p>
            <span className="font-mono text-[11px] font-semibold text-primary">
              {partnerCount} Partner · {proCount} Pro · {freeCount} Free
            </span>
          </div>
          <div className="h-2 w-full rounded-full bg-muted overflow-hidden flex">
            {branches.length > 0 && (
              <>
                <div
                  className="bg-primary h-full transition-all"
                  style={{ width: `${(partnerCount / branches.length) * 100}%` }}
                  title={`Partner: ${partnerCount}`}
                />
                <div
                  className="bg-amber-500 h-full transition-all"
                  style={{ width: `${(proCount / branches.length) * 100}%` }}
                  title={`Pro: ${proCount}`}
                />
              </>
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-border bg-card p-5 space-y-2 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
            <span>Embudo Global de Anuncios</span>
            <span className="size-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
              <MousePointerClick className="w-4 h-4" aria-hidden="true" />
            </span>
          </div>
          <p className="text-2xl font-bold tracking-tight text-foreground tabular-nums">
            {globalCtr}%{" "}
            <span className="text-xs font-normal text-muted-foreground">CTR medio</span>
          </p>
          <p className="text-xs text-muted-foreground font-mono tabular-nums">
            {totalViews.toLocaleString("es-MX")} vistas · {totalClicks} clics · {totalLeads} órdenes
          </p>
        </div>
      </div>

      {/* Selector de pestañas + Buscador */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Secciones de ingresos y moderación comercial"
          className="inline-flex items-center gap-1 rounded-xl bg-muted/70 p-1 w-fit border border-border/60"
        >
          {(
            [
              {
                id: "PLANES",
                label: "Planes por Sucursal",
                count: branches.length,
                icon: Crown,
              },
              {
                id: "ANUNCIOS",
                label: "Moderación de Anuncios",
                count: anuncios.length,
                icon: Megaphone,
              },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(item.id)}
                className={cn(
                  "relative h-9 px-3.5 rounded-lg text-xs font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer",
                  active ? "text-foreground" : "text-muted-foreground hover:text-foreground"
                )}
              >
                {active && (
                  <motion.span
                    layoutId="admin-revenue-tab-pill"
                    transition={{ type: "spring", stiffness: 420, damping: 34 }}
                    aria-hidden="true"
                    className="absolute inset-0 rounded-lg bg-card border border-border shadow-2xs"
                  />
                )}
                <Icon className="w-3.5 h-3.5 relative z-10 text-primary" aria-hidden="true" />
                <span className="relative z-10">{item.label}</span>
                <span className="relative z-10 rounded-md bg-muted px-1.5 py-0.5 font-mono text-[10px] tabular-nums">
                  {item.count}
                </span>
              </button>
            );
          })}
        </div>

        <label className="relative w-full sm:w-72">
          <span className="sr-only">Filtrar sucursales o campañas</span>
          <Search
            className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              tab === "PLANES"
                ? "Buscar sucursal, RFC o plan..."
                : "Buscar anuncio, categoría o taller..."
            }
            className="w-full h-10 rounded-xl border border-input bg-card pl-9 pr-3 text-xs text-foreground placeholder:text-muted-foreground outline-none focus:border-primary"
          />
        </label>
      </div>

      {/* CONTENIDO PESTAÑA 1: PLANES POR SUCURSAL */}
      {tab === "PLANES" ? (
        <div className="rounded-2xl border border-border bg-card shadow-2xs overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-border flex flex-wrap items-center justify-between gap-2 bg-muted/25">
            <div>
              <h2 className="text-sm font-bold text-foreground">
                Facturación SaaS y nivel de visibilidad por sucursal
              </h2>
              <p className="text-xs text-muted-foreground">
                Todas las sucursales aparecen en el mapa; los planes Pro ($499/mes) y Partner ($999/mes) desbloquean prioridad y anuncios en el Portal Cliente.
              </p>
            </div>
            <Badge
              variant="outline"
              className="border-primary/30 bg-primary/10 text-primary font-mono text-[10px]"
            >
              CONTROL ADMIN EN TIEMPO REAL
            </Badge>
          </div>

          <div className="divide-y divide-border">
            {filteredBranches.length === 0 ? (
              <div className="p-12 text-center text-sm text-muted-foreground">
                No se encontraron sucursales con ese criterio.
              </div>
            ) : (
              filteredBranches.map((branch) => {
                const isBusy = busyBranchId === branch.id_taller;
                return (
                  <div
                    key={branch.id_taller}
                    className="p-4 sm:p-5 flex flex-col xl:flex-row xl:items-center justify-between gap-4 hover:bg-muted/25 transition-colors"
                  >
                    <div className="space-y-1.5 min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-base font-bold text-foreground">
                          {branch.razon_social}
                        </span>
                        <span
                          className={cn(
                            "inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-mono text-[10px] font-bold uppercase",
                            branch.plan === "PARTNER" && branch.visibilidad_activa
                              ? "border-primary/35 bg-primary/12 text-primary"
                              : branch.plan === "PRO" && branch.visibilidad_activa
                                ? "border-amber-500/35 bg-amber-500/12 text-amber-700 dark:text-amber-300"
                                : "border-border bg-muted text-muted-foreground"
                          )}
                        >
                          {branch.visibilidad_activa && (
                            <Sparkles className="w-2.5 h-2.5" aria-hidden="true" />
                          )}
                          {branch.visibilidad_activa ? branch.plan : "FREE · ORGÁNICO"}
                        </span>
                        <span className="font-mono text-xs text-muted-foreground">
                          RFC: {branch.rfc}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                        <span>Titular: {branch.email_dueno}</span>
                        <span className="font-mono tabular-nums">
                          Órdenes: <strong className="text-foreground">{branch.ordenes_totales}</strong>
                        </span>
                        <span className="font-mono tabular-nums">
                          GMV:{" "}
                          <strong className="text-emerald-600 dark:text-emerald-400">
                            ${branch.gmv_liquidado.toLocaleString("es-MX")} MXN
                          </strong>
                        </span>
                        <span className="font-mono tabular-nums">
                          Anuncios activos:{" "}
                          <strong className="text-foreground">
                            {branch.anuncios_activos}/{branch.anuncios_totales}
                          </strong>
                        </span>
                        {branch.fecha_fin && branch.visibilidad_activa && (
                          <span>
                            Corte:{" "}
                            {new Date(branch.fecha_fin).toLocaleDateString("es-MX", {
                              day: "2-digit",
                              month: "short",
                              year: "numeric",
                            })}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                      <div className="rounded-xl border border-border bg-background px-3 py-1.5 text-right min-w-[116px]">
                        <span className="block font-mono text-[9.5px] uppercase text-muted-foreground">
                          Cuota mensual
                        </span>
                        <span className="font-mono text-sm font-bold text-foreground tabular-nums">
                          ${branch.precio_mensual.toLocaleString("es-MX")} MXN
                        </span>
                      </div>

                      {branch.visibilidad_activa && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleToggleAutoRenew(branch)}
                          className={cn(
                            "h-10 px-3 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer",
                            branch.renovacion_auto
                              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                              : "border-border bg-card text-muted-foreground hover:text-foreground"
                          )}
                          title="Alternar renovación automática"
                        >
                          <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                          {branch.renovacion_auto ? "Auto-renovación" : "Manual"}
                        </button>
                      )}

                      <div className="flex items-center gap-1.5">
                        <label htmlFor={`plan-sel-${branch.id_taller}`} className="sr-only">
                          Cambiar plan de {branch.razon_social}
                        </label>
                        <select
                          id={`plan-sel-${branch.id_taller}`}
                          disabled={isBusy}
                          value={branch.visibilidad_activa ? branch.plan : "FREE"}
                          onChange={(e) =>
                            handlePlanChange(branch.id_taller, e.target.value as PlanTaller)
                          }
                          className="h-10 rounded-xl border border-input bg-background px-3 text-xs font-semibold text-foreground outline-none focus:border-primary cursor-pointer"
                        >
                          <option value="FREE">Plan Orgánico ($0)</option>
                          <option value="PRO">Plan Pro ($499/mes)</option>
                          <option value="PARTNER">Plan Partner ($999/mes)</option>
                        </select>
                        {isBusy && (
                          <Loader2 className="w-4 h-4 animate-spin text-primary" aria-hidden="true" />
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      ) : (
        /* CONTENIDO PESTAÑA 2: MODERACIÓN GLOBAL DE ANUNCIOS */
        <div className="space-y-4">
          {filteredAds.length === 0 ? (
            <div className="rounded-2xl border border-border bg-card p-12 text-center space-y-2">
              <Megaphone className="w-8 h-8 text-muted-foreground mx-auto" aria-hidden="true" />
              <p className="text-sm font-bold text-foreground">No hay campañas para mostrar</p>
              <p className="text-xs text-muted-foreground">
                Los anuncios creados por los talleres aparecerán aquí para revisión y auditoría.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {filteredAds.map((ad) => {
                const ctr = ad.vistas > 0 ? ((ad.clics / ad.vistas) * 100).toFixed(1) : "0.0";
                const isBusy = busyAdId === ad.id_anuncio;
                return (
                  <article
                    key={ad.id_anuncio}
                    className="rounded-2xl border border-border bg-card shadow-2xs overflow-hidden flex flex-col justify-between"
                  >
                    <div>
                      <div className="relative h-40 w-full bg-muted overflow-hidden border-b border-border">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={ad.imagen_url}
                          alt={ad.titulo}
                          className="w-full h-full object-cover"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent" />
                        <div className="absolute top-3 left-3 flex flex-wrap items-center gap-1.5">
                          <span className="rounded-md bg-amber-400 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase text-slate-950">
                            {ad.etiqueta_promo}
                          </span>
                          <span className="rounded-md bg-black/65 backdrop-blur-xs px-2 py-0.5 font-mono text-[10px] font-semibold uppercase text-white">
                            {ad.categoria}
                          </span>
                        </div>
                        <div className="absolute top-3 right-3">
                          <span
                            className={cn(
                              "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-bold uppercase backdrop-blur-xs",
                              ad.visibleEnPortal
                                ? "bg-emerald-500/90 text-white"
                                : "bg-slate-900/85 text-amber-300 border border-amber-400/30"
                            )}
                          >
                            {ad.visibleEnPortal ? (
                              <>
                                <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                                En vivo
                              </>
                            ) : ad.suscripcionActiva ? (
                              "Pausado"
                            ) : (
                              "Sin plan activo"
                            )}
                          </span>
                        </div>
                        <div className="absolute bottom-3 inset-x-3 text-white">
                          <p className="font-mono text-[10px] uppercase tracking-wider text-white/80">
                            {ad.tallerNombre} · Plan {ad.planTaller}
                          </p>
                          <h3 className="text-base font-bold leading-snug line-clamp-1">
                            {ad.titulo}
                          </h3>
                        </div>
                      </div>

                      <div className="p-4 space-y-3">
                        <p className="text-xs text-muted-foreground line-clamp-2 leading-relaxed">
                          {ad.descripcion}
                        </p>

                        <div className="grid grid-cols-4 gap-2 rounded-xl border border-border bg-muted/30 p-2.5 text-center">
                          <div>
                            <span className="block font-mono text-[9.5px] uppercase text-muted-foreground">
                              Vistas
                            </span>
                            <span className="font-mono text-xs font-bold text-foreground tabular-nums">
                              {ad.vistas.toLocaleString("es-MX")}
                            </span>
                          </div>
                          <div>
                            <span className="block font-mono text-[9.5px] uppercase text-muted-foreground">
                              Clics
                            </span>
                            <span className="font-mono text-xs font-bold text-foreground tabular-nums">
                              {ad.clics}
                            </span>
                          </div>
                          <div>
                            <span className="block font-mono text-[9.5px] uppercase text-muted-foreground">
                              Órdenes
                            </span>
                            <span className="font-mono text-xs font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                              {ad.solicitudes}
                            </span>
                          </div>
                          <div>
                            <span className="block font-mono text-[9.5px] uppercase text-muted-foreground">
                              CTR
                            </span>
                            <span className="font-mono text-xs font-bold text-primary tabular-nums">
                              {ctr}%
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="px-4 py-3 border-t border-border bg-muted/20 flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] text-muted-foreground">
                        Vigencia:{" "}
                        {new Date(ad.vigencia_hasta).toLocaleDateString("es-MX", {
                          day: "2-digit",
                          month: "short",
                        })}
                      </span>

                      <div className="flex items-center gap-2">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={isBusy}
                          onClick={() => handleToggleAd(ad)}
                          className="h-8 rounded-lg text-xs font-semibold cursor-pointer"
                        >
                          {isBusy ? (
                            <Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" />
                          ) : ad.activo ? (
                            <EyeOff className="w-3.5 h-3.5 mr-1 text-amber-500" aria-hidden="true" />
                          ) : (
                            <Eye className="w-3.5 h-3.5 mr-1 text-emerald-500" aria-hidden="true" />
                          )}
                          {ad.activo ? "Pausar" : "Activar"}
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={isBusy}
                          onClick={() => handleDeleteAd(ad)}
                          className="h-8 rounded-lg border-destructive/30 text-destructive hover:bg-destructive/10 text-xs font-semibold cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5 mr-1" aria-hidden="true" />
                          Retirar
                        </Button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
