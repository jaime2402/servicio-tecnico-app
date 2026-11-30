"use client";

import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  MapPin,
  Phone,
  Quote,
  ShieldCheck,
  Sparkles,
  Star,
  Store,
  Truck,
  X,
} from "lucide-react";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  buildPromoVoucherCode,
  CouponPeelButton,
  LiveOfferCountdown,
} from "@/components/ui/promo-primitives";
import { useToast } from "@/components/ui/ToastProvider";
import type { PublicAnuncioItem } from "@/components/ads/AdShowcaseCard";

export default function PromoDetailModal({
  ad,
  open,
  onOpenChange,
  onRedeem,
}: {
  ad: PublicAnuncioItem | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onRedeem: (ad: PublicAnuncioItem) => void;
}) {
  const toast = useToast();

  if (!ad) return null;

  const voucherCode = buildPromoVoucherCode(ad);
  const isPartner = ad.taller.plan === "PARTNER";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="flex flex-col w-[calc(100%-1.5rem)] sm:max-w-2xl max-h-[90dvh] p-0 sm:p-0 gap-0 overflow-hidden rounded-2xl border border-border bg-card shadow-2xl"
      >
        {/* Cabecera fotográfica edge-to-edge */}
        <div className="relative h-44 sm:h-52 shrink-0 bg-slate-950 overflow-hidden">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={ad.imagen_url || "/images/nosotros/tecnico_reparando.png"}
            alt={ad.titulo}
            className="w-full h-full object-cover"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/45 to-slate-950/25"
          />

          {/* Badges superiores + botón de cierre de alto contraste */}
          <div className="absolute top-3.5 left-4 right-3.5 z-20 flex items-start justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <span className="rounded-lg bg-amber-400 text-slate-950 px-3 py-1 font-mono text-xs font-extrabold uppercase tracking-wider shadow-md">
                {ad.etiqueta_promo}
              </span>
              <span className="inline-flex items-center gap-1 rounded-lg bg-slate-950/75 backdrop-blur-md border border-white/15 px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-wider text-white">
                <Sparkles className="w-3 h-3 text-amber-400" aria-hidden="true" />
                {isPartner ? "Taller Partner Oficial" : "Taller Pro Verificado"}
              </span>
            </div>

            <DialogClose asChild>
              <button
                type="button"
                aria-label="Cerrar detalles de promoción"
                className="size-9 rounded-full bg-slate-950/75 hover:bg-slate-950 text-white border border-white/20 backdrop-blur-md inline-flex items-center justify-center transition-colors cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </DialogClose>
          </div>

          <div className="absolute bottom-4 left-4 right-4 z-20 text-white space-y-1.5">
            <Badge className="bg-white/15 hover:bg-white/20 text-white border-white/20 backdrop-blur-xs font-mono text-[10px] uppercase">
              {ad.categoria}
            </Badge>
            <DialogHeader className="text-left space-y-0">
              <DialogTitle className="text-lg sm:text-xl font-extrabold tracking-tight text-white leading-snug">
                {ad.titulo}
              </DialogTitle>
              <DialogDescription className="sr-only">
                Detalles y condiciones de la promoción publicada por {ad.taller.razon_social}
              </DialogDescription>
            </DialogHeader>
          </div>
        </div>

        {/* Cuerpo con scroll vertical único y sin desbordamiento horizontal */}
        <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-contain p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2.5 pb-3.5 border-b border-border">
            <LiveOfferCountdown targetIso={ad.vigencia_hasta} showSeconds />
            <CouponPeelButton
              code={voucherCode}
              onCopied={(c) =>
                toast.success(
                  `Cupón ${c} copiado`,
                  "También se aplicará en automático al abrir tu solicitud."
                )
              }
            />
          </div>

          <p className="text-sm text-foreground/90 leading-relaxed">
            {ad.descripcion}
          </p>

          {/* Tarjeta del Taller Emisor */}
          <div className="rounded-xl border border-border bg-muted/35 p-4 space-y-2.5">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <span className="size-10 rounded-xl bg-primary/12 text-primary flex items-center justify-center shrink-0">
                  <Store className="w-4 h-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-foreground">
                    {ad.taller.razon_social}
                  </p>
                  <p className="text-xs text-muted-foreground flex items-start gap-1 mt-0.5">
                    <MapPin className="w-3.5 h-3.5 text-primary shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{ad.taller.direccion}</span>
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 rounded-lg bg-amber-500/15 px-2.5 py-1 font-mono text-xs font-bold text-amber-700 dark:text-amber-400 shrink-0 tabular-nums">
                <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" aria-hidden="true" />
                {ad.taller.rating.toFixed(1)}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-1 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-primary shrink-0" aria-hidden="true" />
                {ad.taller.horario}
              </span>
              {ad.taller.telefono && (
                <span className="inline-flex items-center gap-1.5 font-mono">
                  <Phone className="w-3.5 h-3.5 text-primary shrink-0" aria-hidden="true" />
                  {ad.taller.telefono}
                </span>
              )}
              {ad.taller.servicio_domicilio && (
                <span className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400 font-medium">
                  <Truck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  Recolección / domicilio
                </span>
              )}
            </div>
          </div>

          {/* Reseña verificada de cliente */}
          {ad.resenaDestacada && (
            <div className="rounded-xl border border-border border-l-2 border-l-amber-500 bg-amber-500/[0.05] p-4 space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400">
                  <Quote className="w-3 h-3 shrink-0" aria-hidden="true" />
                  Cliente verificado en este taller
                </span>
                <span className="font-mono text-xs font-bold text-amber-500">
                  {"★".repeat(ad.resenaDestacada.estrellas)}
                </span>
              </div>
              <p className="text-xs sm:text-sm text-foreground italic leading-relaxed">
                &ldquo;{ad.resenaDestacada.comentario}&rdquo;
              </p>
              <p className="text-[11px] text-muted-foreground font-medium">
                — {ad.resenaDestacada.cliente} · {ad.resenaDestacada.equipo}
              </p>
            </div>
          )}

          {/* Cómo funciona */}
          <div className="space-y-2.5">
            <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
              Cómo funciona al aplicarla
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
              <div className="rounded-xl border border-border bg-background p-3.5 space-y-1">
                <CheckCircle2 className="w-4 h-4 text-primary" aria-hidden="true" />
                <p className="font-semibold text-foreground">1. Preselección en 1 clic</p>
                <p className="text-[11px] text-muted-foreground leading-relaxed">
                  El taller, equipo sugerido y promoción quedan cargados en tu orden.
                </p>
              </div>
              <div className="rounded-xl border border-border bg-background p-3.5 space-y-1">
                <Clock className="w-4 h-4 text-primary" aria-hidden="true" />
                <p className="font-semibold text-foreground">2. Sin pago anticipado</p>
                <p className="text-[11px] text-muted-foreground leading-relaxed">
                  Agenda tu visita en sucursal o domicilio sin pagar nada hoy.
                </p>
              </div>
              <div className="rounded-xl border border-border bg-background p-3.5 space-y-1">
                <ShieldCheck className="w-4 h-4 text-emerald-500" aria-hidden="true" />
                <p className="font-semibold text-foreground">3. Garantía de 90 días</p>
                <p className="text-[11px] text-muted-foreground leading-relaxed">
                  Respaldo digital LinkFix con QR y presupuesto desglosado.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Footer fijo con acciones siempre visibles y sin recortes */}
        <div className="shrink-0 border-t border-border bg-muted/35 px-5 sm:px-6 py-3.5 flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
          <Button
            asChild
            variant="outline"
            className="h-11 px-4 rounded-xl text-xs font-semibold shrink-0"
          >
            <Link href="/cliente/talleres" onClick={() => onOpenChange(false)}>
              <MapPin className="w-4 h-4 mr-1.5 text-primary" aria-hidden="true" />
              Ubicar taller en mapa
            </Link>
          </Button>

          <Button
            type="button"
            onClick={() => {
              onOpenChange(false);
              onRedeem(ad);
            }}
            className="flex-1 h-11 px-5 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-bold cursor-pointer"
          >
            Solicitar reparación con esta promoción
            <ArrowRight className="w-4 h-4 ml-1.5 shrink-0" aria-hidden="true" />
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
