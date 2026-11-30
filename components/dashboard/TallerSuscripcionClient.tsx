"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  CreditCard,
  Crown,
  Download,
  Megaphone,
  Receipt,
  RefreshCw,
  Rocket,
  ShieldCheck,
  Sparkles,
  Store,
  TrendingUp,
  Users,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import MinimalPricingPlan, {
  type MinimalPricingTier,
} from "@/components/ui/minimal-pricing-plan";
import { useToast } from "@/components/ui/ToastProvider";
import { cn } from "@/lib/utils";

interface TallerSuscripcionClientProps {
  tallerNombre: string;
  rfc: string;
  initialPlan: "FREE" | "PRO" | "PARTNER";
  initialEstado: "ACTIVA" | "CANCELADA" | "VENCIDA";
  initialPeriodo: "MENSUAL" | "ANUAL";
  initialPrecioMensual: number;
  initialRenovacionAuto: boolean;
  initialVisibilidad: boolean;
  initialFechaInicio: string | null;
  initialFechaFin: string | null;
  usage: {
    anunciosActivos: number;
    totalAnuncios: number;
    totalVistas: number;
    totalClics: number;
    totalSolicitudes: number;
    tecnicosCount: number;
  };
}

export default function TallerSuscripcionClient({
  tallerNombre,
  rfc,
  initialPlan,
  initialPeriodo,
  initialPrecioMensual,
  initialRenovacionAuto,
  initialVisibilidad,
  initialFechaInicio,
  initialFechaFin,
  usage,
}: TallerSuscripcionClientProps) {
  const router = useRouter();
  const toast = useToast();

  const [plan, setPlan] = useState<"FREE" | "PRO" | "PARTNER">(initialPlan);
  const [visibilidadActiva, setVisibilidadActiva] = useState(initialVisibilidad);
  const [billingCycle, setBillingCycle] = useState<"MENSUAL" | "ANUAL">(initialPeriodo);
  const [precioMensual, setPrecioMensual] = useState(initialPrecioMensual);
  const [renovacionAuto, setRenovacionAuto] = useState(initialRenovacionAuto);
  const [fechaInicio, setFechaInicio] = useState<string | null>(initialFechaInicio);
  const [fechaFin, setFechaFin] = useState<string | null>(initialFechaFin);
  const [updatingPlan, setUpdatingPlan] = useState<string | null>(null);
  const [togglingRenew, setTogglingRenew] = useState(false);
  const [confirmCancelOpen, setConfirmCancelOpen] = useState(false);

  const handleSelectPlan = async (targetPlan: "FREE" | "PRO" | "PARTNER") => {
    if (targetPlan === "FREE") {
      if (visibilidadActiva) setConfirmCancelOpen(true);
      return;
    }
    setUpdatingPlan(targetPlan);
    try {
      const res = await fetch("/api/taller/suscripcion", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "ACTIVAR_PLAN",
          plan: targetPlan,
          periodo: billingCycle,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setPlan(data.suscripcion.plan);
        setVisibilidadActiva(Boolean(data.visibilidadActiva));
        setPrecioMensual(Number(data.suscripcion.precio_mensual || 0));
        setRenovacionAuto(Boolean(data.suscripcion.renovacion_auto));
        setFechaInicio(data.suscripcion.fecha_inicio || null);
        setFechaFin(data.suscripcion.fecha_fin || null);
        toast.success("Plan actualizado", data.message);
        router.refresh();
      } else {
        toast.error("Error al activar plan", data.error || "Intenta nuevamente.");
      }
    } catch {
      toast.error("Error de red", "No se pudo conectar con el servidor.");
    } finally {
      setUpdatingPlan(null);
    }
  };

  const handleCancelSubscription = async () => {
    setUpdatingPlan("FREE");
    try {
      const res = await fetch("/api/taller/suscripcion", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "CANCELAR_PLAN" }),
      });
      const data = await res.json();
      if (res.ok) {
        setPlan("FREE");
        setVisibilidadActiva(false);
        setPrecioMensual(0);
        setRenovacionAuto(false);
        setFechaFin(null);
        setConfirmCancelOpen(false);
        toast.info("Suscripción cancelada", data.message);
        router.refresh();
      }
    } finally {
      setUpdatingPlan(null);
    }
  };

  const handleToggleAutoRenew = async () => {
    if (!visibilidadActiva || togglingRenew) return;
    setTogglingRenew(true);
    try {
      const next = !renovacionAuto;
      const res = await fetch("/api/taller/suscripcion", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "TOGGLE_RENOVACION",
          renovacion_auto: next,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setRenovacionAuto(next);
        toast.info(
          next ? "Renovación activada" : "Renovación pausada",
          data.message
        );
        router.refresh();
      }
    } finally {
      setTogglingRenew(false);
    }
  };

  const handleDownloadStatement = () => {
    const lines = [
      "Concepto,Plan,RFC,Periodo,Importe MXN,Estado,Vigencia",
      `"Suscripción LinkFix Visibilidad - ${tallerNombre}","${plan}","${rfc}","${billingCycle}","${precioMensual.toFixed(2)}","${visibilidadActiva ? "ACTIVA" : "INACTIVA"}","${fechaFin ? new Date(fechaFin).toLocaleDateString("es-MX") : "Sin cargo"}"`,
    ].join("\n");
    const blob = new Blob(["\uFEFF" + lines], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `linkfix-estado-suscripcion-${tallerNombre.toLowerCase().replace(/\s+/g, "-")}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Comprobante descargado", "Archivo CSV listo para tu contabilidad.");
  };

  // Medidores de uso estilo 21st.dev Usage Meter
  const adLimit = !visibilidadActiva ? 0 : plan === "PARTNER" ? null : 2;
  const adUsagePct =
    !visibilidadActiva
      ? 0
      : adLimit === null
        ? Math.min(100, Math.max(18, usage.anunciosActivos * 22))
        : Math.min(100, Math.round((usage.anunciosActivos / adLimit) * 100));
  const ctrPct =
    usage.totalVistas > 0
      ? Number(((usage.totalClics / usage.totalVistas) * 100).toFixed(1))
      : 0;

  const pricingTiers: MinimalPricingTier[] = [
    {
      id: "FREE",
      name: "Básico (Orgánico)",
      quote: "Tu taller siempre está en el mapa y recibe pedidos/citas sin costo.",
      icon: Store,
      price: 0,
      period: "/mes",
      current: !visibilidadActiva || plan === "FREE",
      features: [
        "Presencia permanente en el mapa de clientes",
        "Recepción directa de reparaciones y citas",
        "Gestión de técnicos, agenda e inventario local",
        "Sin publicaciones activas en el apartado de Anuncios",
      ],
      cta: {
        label: !visibilidadActiva || plan === "FREE" ? "Plan actual" : "Cambiar a Básico",
        variant: "outline",
        disabled: !visibilidadActiva || plan === "FREE",
        loading: updatingPlan === "FREE",
        onClick: () => handleSelectPlan("FREE"),
      },
    },
    {
      id: "PRO",
      name: "Impulso Pro",
      quote: "Ideal para lanzar promociones, destacar en el mapa y captar más órdenes.",
      icon: Rocket,
      price: billingCycle === "ANUAL" ? 399 : 499,
      period: "/mes MXN",
      popular: true,
      badgeText: "Más elegido",
      current: visibilidadActiva && plan === "PRO",
      features: [
        "Todo lo incluido en Básico",
        "Insignia Destacado y prioridad en /cliente/talleres",
        "Hasta 2 anuncios activos con foto y reseñas verificadas",
        "Botón directo 'Solicitar reparación' con preselección",
      ],
      cta: {
        label: visibilidadActiva && plan === "PRO" ? "Plan activo" : "Activar Plan Pro",
        variant: visibilidadActiva && plan === "PRO" ? "outline" : "solid",
        disabled: visibilidadActiva && plan === "PRO",
        loading: updatingPlan === "PRO",
        onClick: () => handleSelectPlan("PRO"),
      },
    },
    {
      id: "PARTNER",
      name: "Partner Máxima Visibilidad",
      quote: "Exposición prioritaria en el escaparate VIP del Cliente + campañas ilimitadas.",
      icon: Crown,
      price: billingCycle === "ANUAL" ? 799 : 999,
      period: "/mes MXN",
      badgeText: "Máximo alcance",
      current: visibilidadActiva && plan === "PARTNER",
      features: [
        "Todo lo incluido en Impulso Pro",
        "Hero Spotlight VIP y carrusel patrocinado para clientes",
        "Anuncios y promociones ilimitadas con reseñas 5★",
        "Pin dorado en el mapa + embudo de conversión completo",
      ],
      cta: {
        label: visibilidadActiva && plan === "PARTNER" ? "Plan activo" : "Activar Partner",
        variant: visibilidadActiva && plan === "PARTNER" ? "outline" : "solid",
        disabled: visibilidadActiva && plan === "PARTNER",
        loading: updatingPlan === "PARTNER",
        onClick: () => handleSelectPlan("PARTNER"),
      },
    },
  ];

  return (
    <div className="space-y-8 pb-10">
      {/* Cabecera de Suscripción y Facturación */}
      <section className="rounded-2xl border border-border bg-card p-5 sm:p-6 shadow-2xs space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-primary">
                Facturación y Membresía · {tallerNombre}
              </span>
              <Badge
                variant="outline"
                className={cn(
                  "font-mono text-[10px] uppercase",
                  visibilidadActiva
                    ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                    : "border-amber-500/35 bg-amber-500/10 text-amber-700 dark:text-amber-300"
                )}
              >
                {visibilidadActiva ? `Plan ${plan} · Vigente` : "Plan Básico (Sin cargo)"}
              </Badge>
            </div>
            <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-foreground">
              Suscripción y Plan de Visibilidad
            </h1>
            <p className="text-sm text-muted-foreground max-w-2xl">
              {visibilidadActiva && fechaFin
                ? `Tu membresía ${plan} ($${precioMensual.toLocaleString("es-MX")} MXN/mes) está activa hasta el ${new Date(fechaFin).toLocaleDateString("es-MX", { day: "2-digit", month: "long", year: "numeric" })}.`
                : "Tu sucursal siempre aparece en el mapa orgánico gratis. Activa Pro o Partner cuando quieras impulsar tus anuncios hacia los clientes."}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Button
              asChild
              variant="outline"
              className="h-10 rounded-xl text-xs font-semibold"
            >
              <Link href="/taller/anuncios">
                <Megaphone className="w-3.5 h-3.5 mr-1.5 text-primary" aria-hidden="true" />
                Ir a Mis Anuncios
                <ArrowRight className="w-3.5 h-3.5 ml-1" aria-hidden="true" />
              </Link>
            </Button>
            {visibilidadActiva && (
              <Button
                type="button"
                variant="outline"
                onClick={() => setConfirmCancelOpen(true)}
                className="h-10 rounded-xl border-destructive/30 text-destructive hover:bg-destructive/10 text-xs font-semibold cursor-pointer"
              >
                Cancelar plan
              </Button>
            )}
          </div>
        </div>

        {/* Medidores de uso estilo 21st.dev Usage Meter */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-4 border-t border-border">
          <div className="rounded-xl border border-border bg-muted/35 p-4 space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-foreground inline-flex items-center gap-1.5">
                <Megaphone className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
                Cupo de anuncios activos
              </span>
              <span className="font-mono font-bold text-primary tabular-nums">
                {usage.anunciosActivos} / {adLimit === null ? "∞" : adLimit}
              </span>
            </div>
            <div className="h-2 rounded-full bg-muted overflow-hidden">
              <div
                className="h-full rounded-full bg-primary transition-all duration-300"
                style={{ width: `${adUsagePct}%` }}
              />
            </div>
            <p className="text-[11px] text-muted-foreground">
              {!visibilidadActiva
                ? `${usage.totalAnuncios} borrador${usage.totalAnuncios === 1 ? "" : "es"} esperando plan activo`
                : adLimit === null
                  ? "Publicaciones ilimitadas con Partner VIP"
                  : `Puedes mantener hasta ${adLimit} campañas simultáneas`}
            </p>
          </div>

          <div className="rounded-xl border border-border bg-muted/35 p-4 space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-foreground inline-flex items-center gap-1.5">
                <TrendingUp className="w-3.5 h-3.5 text-emerald-500" aria-hidden="true" />
                Efectividad de anuncios (CTR)
              </span>
              <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                {ctrPct}%
              </span>
            </div>
            <div className="h-2 rounded-full bg-muted overflow-hidden">
              <div
                className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                style={{ width: `${Math.min(100, Math.max(8, ctrPct * 4))}%` }}
              />
            </div>
            <p className="text-[11px] text-muted-foreground tabular-nums">
              {usage.totalVistas} vistas · {usage.totalClics} clics · {usage.totalSolicitudes} solicitudes
            </p>
          </div>

          <div className="rounded-xl border border-border bg-muted/35 p-4 space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-foreground inline-flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
                Plantilla vinculada
              </span>
              <span className="font-mono font-bold text-foreground tabular-nums">
                {usage.tecnicosCount} técnico{usage.tecnicosCount === 1 ? "" : "s"}
              </span>
            </div>
            <div className="h-2 rounded-full bg-muted overflow-hidden">
              <div
                className="h-full rounded-full bg-primary/80 transition-all duration-300"
                style={{ width: `${Math.min(100, Math.max(15, usage.tecnicosCount * 25))}%` }}
              />
            </div>
            <p className="text-[11px] text-muted-foreground">
              Sin límite de técnicos en ninguno de los planes LinkFix
            </p>
          </div>
        </div>
      </section>

      {/* Selector de Planes 21st.dev MinimalPricingPlan */}
      <MinimalPricingPlan
        tiers={pricingTiers}
        billingCycle={billingCycle}
        onBillingCycleChange={setBillingCycle}
        footerNote={
          <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" aria-hidden="true" />
            Sin plazos forzosos: si cambias a Básico, tu taller sigue en el mapa orgánico y tus anuncios se conservan pausados para cuando quieras reactivarlos.
          </p>
        }
      />

      {/* Renovación, Método de Cobro y Comprobantes */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-6 rounded-2xl border border-border bg-card p-5 space-y-4 shadow-2xs">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-border">
            <h2 className="text-sm font-bold text-foreground flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-primary" aria-hidden="true" />
              Preferencias de facturación
            </h2>
            <span className="font-mono text-[10px] text-muted-foreground">RFC: {rfc}</span>
          </div>

          <div className="flex items-center justify-between gap-4 rounded-xl border border-border bg-muted/35 p-3.5">
            <div className="space-y-0.5">
              <p className="text-xs font-bold text-foreground flex items-center gap-1.5">
                <RefreshCw className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
                Renovación automática
              </p>
              <p className="text-[11px] text-muted-foreground">
                Evita que tus anuncios se pausen al llegar tu fecha de corte mensual.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={renovacionAuto}
              disabled={!visibilidadActiva || togglingRenew}
              onClick={handleToggleAutoRenew}
              className={cn(
                "relative inline-flex h-6 w-11 shrink-0 rounded-full transition-colors cursor-pointer disabled:opacity-40",
                renovacionAuto ? "bg-primary" : "bg-muted-foreground/35"
              )}
            >
              <span
                className={cn(
                  "inline-block size-5 transform rounded-full bg-white shadow-sm transition-transform mt-0.5",
                  renovacionAuto ? "translate-x-5.5" : "translate-x-0.5"
                )}
              />
            </button>
          </div>

          <div className="flex items-center justify-between gap-3 text-xs text-muted-foreground pt-1">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0" aria-hidden="true" />
              Comprobante fiscal CFDI disponible cada ciclo
            </span>
            <span className="font-mono font-semibold text-foreground">
              Visa •••• 4821
            </span>
          </div>
        </div>

        <div className="lg:col-span-6 rounded-2xl border border-border bg-card p-5 space-y-4 shadow-2xs">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-border">
            <h2 className="text-sm font-bold text-foreground flex items-center gap-2">
              <Receipt className="w-4 h-4 text-primary" aria-hidden="true" />
              Último comprobante de suscripción
            </h2>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={handleDownloadStatement}
              className="h-8 rounded-lg text-xs font-semibold cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 mr-1 text-primary" aria-hidden="true" />
              Descargar CSV
            </Button>
          </div>

          {visibilidadActiva ? (
            <div className="rounded-xl border border-border bg-muted/35 p-4 flex items-center justify-between gap-3 text-xs">
              <div className="space-y-1">
                <p className="font-bold text-foreground flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
                  LinkFix Plan {plan} ({billingCycle})
                </p>
                <p className="text-muted-foreground flex items-center gap-1.5 font-mono text-[11px]">
                  <Calendar className="w-3 h-3" aria-hidden="true" />
                  Inicio:{" "}
                  {fechaInicio
                    ? new Date(fechaInicio).toLocaleDateString("es-MX")
                    : "Vigente"}
                </p>
              </div>
              <div className="text-right font-mono tabular-nums">
                <span className="block text-sm font-bold text-foreground">
                  ${precioMensual.toLocaleString("es-MX")} MXN
                </span>
                <span className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                  PAGADO
                </span>
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-border p-4 text-center text-xs text-muted-foreground">
              Actualmente estás en el Plan Básico ($0 MXN). Al activar Pro o Partner aquí aparecerán tus recibos.
            </div>
          )}
        </div>
      </section>

      <ConfirmDialog
        open={confirmCancelOpen}
        onOpenChange={setConfirmCancelOpen}
        title="¿Cancelar tu suscripción de visibilidad?"
        description="Tu taller seguirá apareciendo normalmente en el mapa para recibir citas y reparaciones, pero todos tus anuncios promocionales y tu insignia Destacado se ocultarán del Portal Cliente de inmediato."
        confirmLabel="Sí, cancelar suscripción"
        cancelLabel="Conservar visibilidad"
        variant="destructive"
        loading={updatingPlan === "FREE"}
        onConfirm={handleCancelSubscription}
      />
    </div>
  );
}
