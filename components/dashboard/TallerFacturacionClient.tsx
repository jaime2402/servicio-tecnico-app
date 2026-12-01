"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  CreditCard,
  Crown,
  Download,
  FileText,
  Landmark,
  Loader2,
  Receipt,
  RefreshCw,
  Rocket,
  ShieldCheck,
  Sparkles,
  Wallet,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/ToastProvider";
import { cn } from "@/lib/utils";

interface TallerFacturacionClientProps {
  tallerNombre: string;
  rfc: string;
  initialPlan: "FREE" | "PRO" | "PARTNER";
  initialPeriodo: "MENSUAL" | "ANUAL";
  initialPrecioMensual: number;
  initialRenovacionAuto: boolean;
  initialVisibilidad: boolean;
  initialFechaInicio: string | null;
  initialFechaFin: string | null;
  checkoutPlan: "PRO" | "PARTNER" | null;
  checkoutPeriodo: "MENSUAL" | "ANUAL";
}

const PLAN_DETAILS: Record<
  "PRO" | "PARTNER",
  {
    name: string;
    mensual: number;
    anualMes: number;
    features: string[];
  }
> = {
  PRO: {
    name: "Impulso Pro",
    mensual: 499,
    anualMes: 399,
    features: [
      "Insignia Destacado y prioridad en /cliente/talleres y mapa",
      "Hasta 2 anuncios activos con foto y reseñas verificadas",
      "Botón directo 'Solicitar reparación' con preselección",
    ],
  },
  PARTNER: {
    name: "Partner Máxima Visibilidad",
    mensual: 999,
    anualMes: 799,
    features: [
      "Hero Spotlight VIP y carrusel patrocinado para clientes",
      "Anuncios y promociones ilimitadas con reseñas 5★",
      "Prioridad #1 en mapa y embudo de conversión completo",
    ],
  },
};

export default function TallerFacturacionClient({
  tallerNombre,
  rfc,
  initialPlan,
  initialPeriodo,
  initialPrecioMensual,
  initialRenovacionAuto,
  initialVisibilidad,
  initialFechaInicio,
  initialFechaFin,
  checkoutPlan,
  checkoutPeriodo,
}: TallerFacturacionClientProps) {
  const router = useRouter();
  const toast = useToast();

  const [plan, setPlan] = useState<"FREE" | "PRO" | "PARTNER">(initialPlan);
  const [visibilidadActiva, setVisibilidadActiva] = useState(initialVisibilidad);
  const [periodo, setPeriodo] = useState<"MENSUAL" | "ANUAL">(initialPeriodo);
  const [precioMensual, setPrecioMensual] = useState(initialPrecioMensual);
  const [renovacionAuto, setRenovacionAuto] = useState(initialRenovacionAuto);
  const [fechaInicio, setFechaInicio] = useState<string | null>(initialFechaInicio);
  const [fechaFin, setFechaFin] = useState<string | null>(initialFechaFin);

  const [pendingPlan, setPendingPlan] = useState<"PRO" | "PARTNER" | null>(checkoutPlan);
  const [payPeriodo, setPayPeriodo] = useState<"MENSUAL" | "ANUAL">(checkoutPeriodo);
  const [payMethod, setPayMethod] = useState<"Tarjeta" | "Transferencia" | "Efectivo">("Tarjeta");
  const [paying, setPaying] = useState(false);
  const [togglingRenew, setTogglingRenew] = useState(false);

  const handleConfirmPayment = async () => {
    if (!pendingPlan || paying) return;
    setPaying(true);
    try {
      const res = await fetch("/api/taller/suscripcion", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "ACTIVAR_PLAN",
          plan: pendingPlan,
          periodo: payPeriodo,
          metodo_pago: payMethod,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error("No se pudo procesar el pago", data.error || "Intenta nuevamente.");
        return;
      }
      setPlan(data.suscripcion.plan);
      setVisibilidadActiva(Boolean(data.visibilidadActiva));
      setPeriodo(data.suscripcion.periodo || payPeriodo);
      setPrecioMensual(Number(data.suscripcion.precio_mensual || 0));
      setRenovacionAuto(Boolean(data.suscripcion.renovacion_auto));
      setFechaInicio(data.suscripcion.fecha_inicio || null);
      setFechaFin(data.suscripcion.fecha_fin || null);
      setPendingPlan(null);
      toast.success("Pago confirmado y plan activado", data.message);
      router.replace("/taller/facturacion");
      router.refresh();
    } catch {
      toast.error("Error de red", "No se pudo conectar con el servidor.");
    } finally {
      setPaying(false);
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
        toast.info(next ? "Renovación activada" : "Renovación pausada", data.message);
        router.refresh();
      }
    } finally {
      setTogglingRenew(false);
    }
  };

  const handleDownloadStatement = () => {
    const lines = [
      "Concepto,Plan,RFC,Periodo,Importe MXN,Estado,Vigencia",
      `"Suscripción LinkFix Visibilidad - ${tallerNombre}","${plan}","${rfc}","${periodo}","${precioMensual.toFixed(2)}","${visibilidadActiva ? "ACTIVA" : "INACTIVA"}","${fechaFin ? new Date(fechaFin).toLocaleDateString("es-MX") : "Sin cargo"}"`,
    ].join("\n");
    const blob = new Blob([lines], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `linkfix-facturacion-${tallerNombre.toLowerCase().replace(/\s+/g, "-")}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const checkoutInfo = pendingPlan ? PLAN_DETAILS[pendingPlan] : null;
  const checkoutPrice = checkoutInfo
    ? payPeriodo === "ANUAL"
      ? checkoutInfo.anualMes
      : checkoutInfo.mensual
    : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            Pagos y Facturación
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
            Administra el pago de tu suscripción, preferencias fiscales CFDI y comprobantes de {tallerNombre}.
          </p>
        </div>
        <Button asChild variant="outline" size="sm" className="h-9 rounded-xl text-xs font-semibold">
          <Link href="/taller/suscripcion">
            <ArrowLeft className="w-3.5 h-3.5 mr-1.5" aria-hidden="true" />
            Ver planes y suscripciones
          </Link>
        </Button>
      </div>

      {/* Checkout de Suscripción (cuando el taller selecciona Pro o Partner) */}
      {pendingPlan && checkoutInfo && (
        <section className="rounded-2xl border-2 border-primary/40 bg-card p-6 shadow-sm space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-border">
            <div className="flex items-center gap-3">
              <div className="size-11 rounded-xl bg-primary/15 text-primary flex items-center justify-center shrink-0">
                {pendingPlan === "PARTNER" ? (
                  <Crown className="w-5 h-5" aria-hidden="true" />
                ) : (
                  <Rocket className="w-5 h-5" aria-hidden="true" />
                )}
              </div>
              <div>
                <Badge className="mb-1 bg-primary/15 text-primary border-primary/30 text-[10px] font-bold uppercase">
                  Pago de Suscripción
                </Badge>
                <h2 className="text-lg font-bold text-foreground">
                  {checkoutInfo.name} · {payPeriodo === "ANUAL" ? "Ciclo Anual" : "Ciclo Mensual"}
                </h2>
              </div>
            </div>
            <div className="text-right font-mono tabular-nums">
              <span className="text-2xl font-extrabold text-foreground">
                ${checkoutPrice.toLocaleString("es-MX")}
              </span>
              <span className="text-xs text-muted-foreground block">MXN / mes</span>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-6 space-y-3">
              <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                Beneficios que se activarán de inmediato
              </p>
              <ul className="space-y-2 text-xs text-foreground">
                {checkoutInfo.features.map((feat) => (
                  <li key={feat} className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>
              <div className="pt-2 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPayPeriodo("MENSUAL")}
                  className={cn(
                    "px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer transition-colors",
                    payPeriodo === "MENSUAL"
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-border text-muted-foreground hover:text-foreground"
                  )}
                >
                  Mensual (${checkoutInfo.mensual}/mes)
                </button>
                <button
                  type="button"
                  onClick={() => setPayPeriodo("ANUAL")}
                  className={cn(
                    "px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer transition-colors",
                    payPeriodo === "ANUAL"
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-border text-muted-foreground hover:text-foreground"
                  )}
                >
                  Anual (${checkoutInfo.anualMes}/mes · -20%)
                </button>
              </div>
            </div>

            <div className="lg:col-span-6 space-y-3">
              <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                Método de pago
              </p>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: "Tarjeta", label: "Tarjeta", icon: CreditCard },
                    { id: "Transferencia", label: "SPEI", icon: Landmark },
                    { id: "Efectivo", label: "Efectivo", icon: Wallet },
                  ] as const
                ).map((m) => {
                  const Icon = m.icon;
                  const active = payMethod === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setPayMethod(m.id)}
                      className={cn(
                        "flex flex-col items-center justify-center gap-1.5 rounded-xl border p-3 text-xs font-semibold cursor-pointer transition-colors",
                        active
                          ? "border-primary bg-primary/10 text-primary"
                          : "border-border bg-background text-muted-foreground hover:text-foreground"
                      )}
                    >
                      <Icon className="w-4 h-4" aria-hidden="true" />
                      <span>{m.label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setPendingPlan(null);
                    router.replace("/taller/facturacion");
                  }}
                  className="h-10 rounded-xl text-xs font-semibold"
                >
                  Cancelar
                </Button>
                <Button
                  type="button"
                  disabled={paying}
                  onClick={handleConfirmPayment}
                  className="h-10 px-5 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-semibold cursor-pointer"
                >
                  {paying ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" aria-hidden="true" />
                      Procesando pago...
                    </>
                  ) : (
                    <>
                      <CreditCard className="w-4 h-4 mr-2" aria-hidden="true" />
                      Pagar ${checkoutPrice.toLocaleString("es-MX")} MXN y activar
                    </>
                  )}
                </Button>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Preferencias fiscales y comprobantes */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-6 rounded-2xl border border-border bg-card p-5 space-y-4 shadow-2xs">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-border">
            <h2 className="text-sm font-bold text-foreground flex items-center gap-2">
              <FileText className="w-4 h-4 text-primary" aria-hidden="true" />
              Preferencias de facturación
            </h2>
            <span className="font-mono text-[11px] font-semibold text-muted-foreground">
              RFC: {rfc}
            </span>
          </div>

          <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-muted/35 p-3.5">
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
              {tallerNombre}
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
                  LinkFix Plan {plan} ({periodo})
                </p>
                <p className="text-muted-foreground flex items-center gap-1.5 font-mono text-[11px]">
                  <Calendar className="w-3 h-3" aria-hidden="true" />
                  Inicio:{" "}
                  {fechaInicio
                    ? new Date(fechaInicio).toLocaleDateString("es-MX")
                    : "Vigente"}
                  {fechaFin
                    ? ` · Vence: ${new Date(fechaFin).toLocaleDateString("es-MX")}`
                    : ""}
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
            <div className="rounded-xl border border-dashed border-border p-4 text-center space-y-2">
              <p className="text-xs text-muted-foreground">
                Actualmente estás en el Plan Básico ($0 MXN). Selecciona Pro o Partner en Suscripciones para realizar tu pago aquí.
              </p>
              <Button asChild size="sm" variant="outline" className="h-8 rounded-lg text-xs font-semibold">
                <Link href="/taller/suscripcion">Elegir suscripción</Link>
              </Button>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
