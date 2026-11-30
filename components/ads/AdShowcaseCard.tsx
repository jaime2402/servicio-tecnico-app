"use client";

import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Bookmark,
  Eye,
  MapPin,
  Megaphone,
  Quote,
  ShieldCheck,
  Sparkles,
  Star,
  Store,
  Truck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  buildPromoVoucherCode,
  CouponPeelButton,
  LiveOfferCountdown,
  SpotlightSurface,
} from "@/components/ui/promo-primitives";
import { useToast } from "@/components/ui/ToastProvider";
import { cn } from "@/lib/utils";

export interface PublicAnuncioItem {
  id_anuncio: number;
  id_taller: number;
  titulo: string;
  descripcion: string;
  etiqueta_promo: string;
  categoria: string;
  imagen_url: string;
  vigencia_hasta: string;
  vistas: number;
  clics: number;
  solicitudes: number;
  creado_en: string;
  taller: {
    id_taller: number;
    razon_social: string;
    rating: number;
    plan: "FREE" | "PRO" | "PARTNER";
    horario: string;
    telefono: string | null;
    servicio_domicilio: boolean;
    direccion: string;
  };
  resenaDestacada: {
    id_resena: number;
    estrellas: number;
    comentario: string;
    cliente: string;
    equipo: string;
  } | null;
}

export async function claimAnuncioAndNavigate(
  ad: PublicAnuncioItem,
  push: (href: string) => void
) {
  try {
    await fetch("/api/anuncios", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "REGISTRAR_CLIC",
        id_anuncio: ad.id_anuncio,
      }),
    });
  } catch {
    // continuar navegación
  }
  const params = new URLSearchParams({
    taller_id: String(ad.id_taller),
    modalidad: "TALLER",
    promo: `${ad.etiqueta_promo} · ${ad.titulo}`,
    anuncio_id: String(ad.id_anuncio),
    categoria: ad.categoria,
  });
  push(`/nuevo-servicio?${params.toString()}`);
}

export default function AdShowcaseCard({
  ad,
  compact = false,
  previewOnly = false,
  saved = false,
  onToggleSave,
  onQuickView,
  className,
}: {
  ad: PublicAnuncioItem;
  compact?: boolean;
  previewOnly?: boolean;
  saved?: boolean;
  onToggleSave?: (idAnuncio: number) => void;
  onQuickView?: (ad: PublicAnuncioItem) => void;
  className?: string;
}) {
  const router = useRouter();
  const toast = useToast();
  const isPartner = ad.taller.plan === "PARTNER";
  const voucherCode = buildPromoVoucherCode(ad);

  const handleClaimOffer = () => {
    if (previewOnly) return;
    claimAnuncioAndNavigate(ad, (href) => router.push(href));
  };

  return (
    <SpotlightSurface
      accent={isPartner ? "amber" : "primary"}
      className={cn(
        "group rounded-2xl border bg-card flex flex-col justify-between transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg",
        isPartner
          ? "border-amber-500/35 shadow-sm"
          : "border-border shadow-2xs",
        className
      )}
    >
      <div>
        {/* Cabecera fotográfica tipo Uber Eats / Booksy */}
        <div
          className={cn(
            "relative overflow-hidden bg-slate-950",
            compact ? "h-40" : "h-48"
          )}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={ad.imagen_url || "/images/nosotros/tecnico_reparando.png"}
            alt={ad.titulo}
            className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/25 to-slate-950/25"
          />

          {/* Fila superior: Value Badge de alto contraste + Insignia + Guardar */}
          <div className="absolute top-3 left-3 right-3 z-20 flex items-start justify-between gap-2">
            <span className="rounded-lg bg-amber-400 text-slate-950 px-2.5 py-1 font-mono text-[11px] font-extrabold uppercase tracking-wider shadow-md">
              {ad.etiqueta_promo}
            </span>

            <div className="flex items-center gap-1.5">
              <span
                className={cn(
                  "inline-flex items-center gap-1 rounded-lg px-2 py-1 font-mono text-[10px] font-bold uppercase tracking-wider backdrop-blur-md border",
                  isPartner
                    ? "bg-primary/95 text-primary-foreground border-primary-foreground/20"
                    : "bg-slate-950/75 text-white border-white/15"
                )}
              >
                {isPartner ? (
                  <Sparkles className="w-3 h-3" aria-hidden="true" />
                ) : (
                  <Megaphone className="w-3 h-3" aria-hidden="true" />
                )}
                {isPartner ? "Partner" : "Verificado"}
              </span>

              {!previewOnly && onToggleSave && (
                <button
                  type="button"
                  aria-pressed={saved}
                  aria-label={
                    saved
                      ? "Quitar promoción de guardadas"
                      : "Guardar promoción"
                  }
                  onClick={() => onToggleSave(ad.id_anuncio)}
                  className={cn(
                    "size-8 rounded-lg border backdrop-blur-md inline-flex items-center justify-center transition-colors cursor-pointer",
                    saved
                      ? "bg-amber-400 border-amber-300 text-slate-950"
                      : "bg-slate-950/70 border-white/15 text-white hover:bg-slate-950/90"
                  )}
                >
                  <Bookmark
                    className={cn("w-3.5 h-3.5", saved && "fill-current")}
                    aria-hidden="true"
                  />
                </button>
              )}
            </div>
          </div>

          {/* Identidad del taller sobre la imagen */}
          <div className="absolute bottom-3 left-3.5 right-3.5 z-20 flex items-end justify-between gap-2 text-white">
            <div className="min-w-0">
              <p className="inline-flex items-center gap-1.5 text-xs font-bold truncate max-w-full">
                <Store className="w-3.5 h-3.5 text-amber-300 shrink-0" aria-hidden="true" />
                <span className="truncate">{ad.taller.razon_social}</span>
              </p>
              <p className="text-[11px] text-white/80 flex items-center gap-1 truncate mt-0.5">
                <MapPin className="w-3 h-3 shrink-0" aria-hidden="true" />
                <span className="truncate">{ad.taller.direccion}</span>
              </p>
            </div>
            <span className="inline-flex items-center gap-1 rounded-lg bg-slate-950/80 backdrop-blur-xs border border-white/15 px-2 py-0.5 font-mono text-[11px] font-bold text-amber-300 shrink-0 tabular-nums">
              <Star className="w-3 h-3 fill-amber-400 text-amber-400" aria-hidden="true" />
              {ad.taller.rating.toFixed(1)}
            </span>
          </div>
        </div>

        {/* Cuerpo editorial */}
        <div className={cn("relative z-20 space-y-3", compact ? "p-4" : "p-5")}>
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge variant="outline" className="font-mono text-[10px] uppercase">
                {ad.categoria}
              </Badge>
              {ad.taller.servicio_domicilio && (
                <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-400">
                  <Truck className="w-3 h-3" aria-hidden="true" />
                  Domicilio
                </span>
              )}
              <span className="inline-flex items-center gap-1 rounded-md bg-primary/8 px-2 py-0.5 text-[10px] font-semibold text-primary">
                <ShieldCheck className="w-3 h-3" aria-hidden="true" />
                Garantía 90d
              </span>
            </div>
          </div>

          <div className="space-y-1.5">
            <h3
              className={cn(
                "font-bold text-foreground tracking-tight leading-snug",
                compact ? "text-sm line-clamp-2" : "text-base"
              )}
            >
              {ad.titulo}
            </h3>
            <p
              className={cn(
                "text-xs text-muted-foreground leading-relaxed",
                compact ? "line-clamp-2" : "line-clamp-3"
              )}
            >
              {ad.descripcion}
            </p>
          </div>

          {/* Reseña real verificada estilo Booksy */}
          {ad.resenaDestacada && (
            <div className="rounded-xl border border-border border-l-2 border-l-amber-500 bg-muted/35 p-3 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1 font-mono text-[10px] font-semibold uppercase text-amber-700 dark:text-amber-400">
                  <Quote className="w-3 h-3" aria-hidden="true" />
                  Reseña verificada
                </span>
                <span className="font-mono text-[11px] font-bold text-amber-500">
                  {"★".repeat(ad.resenaDestacada.estrellas)}
                </span>
              </div>
              <p className="text-xs text-foreground/90 italic leading-snug line-clamp-2">
                &ldquo;{ad.resenaDestacada.comentario}&rdquo;
              </p>
              <p className="text-[11px] text-muted-foreground">
                — {ad.resenaDestacada.cliente} · {ad.resenaDestacada.equipo}
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Talón de boleto perforado (21st.dev Ticket Card + Coupon Peel) */}
      <div className="relative z-20 bg-muted/30">
        {/* Línea punteada y muescas semicirculares laterales */}
        <div className="relative flex items-center" aria-hidden="true">
          <span className="absolute -left-2.5 size-5 rounded-full bg-background border border-border" />
          <div className="w-full border-t-2 border-dashed border-border" />
          <span className="absolute -right-2.5 size-5 rounded-full bg-background border border-border" />
        </div>

        <div className={cn("space-y-3", compact ? "px-4 py-3" : "px-5 py-4")}>
          {!compact && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              {!previewOnly ? (
                <CouponPeelButton
                  code={voucherCode}
                  onCopied={(c) =>
                    toast.success(
                      `Cupón ${c} copiado`,
                      "Haz clic en 'Usar promoción' para aplicarlo directo en tu orden."
                    )
                  }
                />
              ) : (
                <span className="rounded-lg border border-dashed border-amber-500/40 bg-amber-500/10 px-2.5 py-1 font-mono text-[11px] font-bold text-amber-700 dark:text-amber-300">
                  Cupón: {voucherCode}
                </span>
              )}

              <LiveOfferCountdown targetIso={ad.vigencia_hasta} />
            </div>
          )}

          <div className="flex items-center justify-between gap-2">
            {compact ? (
              <LiveOfferCountdown targetIso={ad.vigencia_hasta} />
            ) : !previewOnly && onQuickView ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onQuickView(ad)}
                className="h-10 px-3 rounded-xl text-xs font-semibold cursor-pointer shrink-0"
              >
                <Eye className="w-3.5 h-3.5 mr-1.5 text-muted-foreground" aria-hidden="true" />
                Detalles
              </Button>
            ) : (
              <span className="text-[11px] text-muted-foreground font-medium">
                Aplicación directa
              </span>
            )}

            <div className={cn("flex items-center gap-1.5", !compact && "flex-1")}>
              {compact && !previewOnly && onQuickView && (
                <button
                  type="button"
                  onClick={() => onQuickView(ad)}
                  aria-label={`Ver detalles de ${ad.titulo}`}
                  title="Ver detalles y condiciones"
                  className="size-9 rounded-xl border border-border bg-card hover:bg-muted text-muted-foreground hover:text-foreground inline-flex items-center justify-center transition-colors cursor-pointer shrink-0"
                >
                  <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              )}

              <Button
                type="button"
                size="sm"
                disabled={previewOnly}
                onClick={handleClaimOffer}
                className={cn(
                  "rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-bold cursor-pointer active:scale-[0.98] transition-all",
                  compact ? "h-9 px-3.5 shrink-0" : "flex-1 h-10 px-4"
                )}
              >
                {compact ? "Aplicar" : "Usar promoción"}
                <ArrowRight className="w-3.5 h-3.5 ml-1.5" aria-hidden="true" />
              </Button>
            </div>
          </div>
        </div>
      </div>
    </SpotlightSurface>
  );
}
