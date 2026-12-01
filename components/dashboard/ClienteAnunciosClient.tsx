"use client";

import { useState, useEffect, useRef, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { BorderBeam } from "border-beam";
import {
  ArrowRight,
  Bookmark,
  CheckCircle2,
  Eye,
  Flame,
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
  useReducedMotionSafe,
} from "@/components/ui/promo-primitives";
import { useToast } from "@/components/ui/ToastProvider";
import AdShowcaseCard, {
  claimAnuncioAndNavigate,
  type PublicAnuncioItem,
} from "@/components/ads/AdShowcaseCard";
import PromoDetailModal from "@/components/ads/PromoDetailModal";
import { isDarkTheme } from "@/lib/themes";
import { cn } from "@/lib/utils";

const SAVED_STORAGE_KEY = "linkfix_saved_promos_v1";

export default function ClienteAnunciosClient({
  anuncios,
}: {
  anuncios: PublicAnuncioItem[];
}) {
  const router = useRouter();
  const toast = useToast();
  const { resolvedTheme } = useTheme();
  const reducedMotion = useReducedMotionSafe();
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );

  const [savedIds, setSavedIds] = useState<number[]>([]);
  const [onlySaved, setOnlySaved] = useState(false);
  const [quickViewAd, setQuickViewAd] = useState<PublicAnuncioItem | null>(null);

  const trackedViewsRef = useRef<Set<number>>(new Set());

  useEffect(() => {
    const unseen = anuncios
      .map((a) => a.id_anuncio)
      .filter((id) => !trackedViewsRef.current.has(id));
    if (unseen.length === 0) return;
    unseen.forEach((id) => trackedViewsRef.current.add(id));
    fetch("/api/anuncios", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "REGISTRAR_VISTAS", ids: unseen }),
    }).catch(() => {});
  }, [anuncios]);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(SAVED_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          // eslint-disable-next-line react-hooks/set-state-in-effect
          setSavedIds(parsed.filter((x) => typeof x === "number"));
        }
      }
    } catch {
      // ignorar modo privado
    }
  }, []);

  const handleToggleSave = (idAnuncio: number) => {
    setSavedIds((prev) => {
      const exists = prev.includes(idAnuncio);
      const next = exists
        ? prev.filter((id) => id !== idAnuncio)
        : [...prev, idAnuncio];
      try {
        window.localStorage.setItem(SAVED_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignorar
      }
      toast.info(
        exists ? "Quitada de guardadas" : "Promoción guardada",
        exists
          ? "Se eliminó de tus promociones favoritas."
          : "Puedes consultarla rápido en tus promociones guardadas."
      );
      if (exists && next.length === 0) setOnlySaved(false);
      return next;
    });
  };

  const handleRedeem = (ad: PublicAnuncioItem) => {
    claimAnuncioAndNavigate(ad, (href) => router.push(href));
  };

  const validSavedCount = anuncios.filter((a) =>
    savedIds.includes(a.id_anuncio)
  ).length;
  const visibleAds = onlySaved
    ? anuncios.filter((a) => savedIds.includes(a.id_anuncio))
    : anuncios;

  const heroAd = !onlySaved && visibleAds.length > 0 ? visibleAds[0] : null;
  const secondaryAds = heroAd ? visibleAds.slice(1) : visibleAds;
  const beamTheme = mounted && isDarkTheme(resolvedTheme) ? "dark" : "light";

  return (
    <div className="space-y-7 pb-10">
      {/* Cabecera limpia de escaparate */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-amber-600 dark:text-amber-400">
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            Beneficios Exclusivos · Talleres Certificados
          </p>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-foreground mt-1">
            Anuncios y Promociones
          </h1>
          <p className="text-sm text-muted-foreground mt-1 max-w-2xl">
            Elige cualquier oferta verificada y al continuar a solicitar tu reparación ya tendrás el taller, equipo sugerido y promoción seleccionados en automático.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {validSavedCount > 0 && (
            <button
              type="button"
              aria-pressed={onlySaved}
              onClick={() => setOnlySaved((v) => !v)}
              className={cn(
                "inline-flex items-center gap-1.5 h-10 px-3.5 rounded-xl border text-xs font-semibold transition-colors cursor-pointer",
                onlySaved
                  ? "border-amber-500 bg-amber-500/12 text-amber-800 dark:text-amber-300"
                  : "border-border bg-card text-foreground hover:bg-muted"
              )}
            >
              <Bookmark
                className={cn(
                  "w-3.5 h-3.5 text-amber-500",
                  onlySaved && "fill-amber-500"
                )}
                aria-hidden="true"
              />
              Guardadas ({validSavedCount})
            </button>
          )}

          <Button
            asChild
            variant="outline"
            size="sm"
            className="h-10 px-4 rounded-xl text-xs font-semibold"
          >
            <Link href="/cliente/talleres">
              <MapPin className="w-4 h-4 mr-1.5 text-primary" aria-hidden="true" />
              Mapa de talleres
            </Link>
          </Button>
        </div>
      </div>

      {visibleAds.length === 0 ? (
        <div className="rounded-2xl border border-border bg-card py-16 px-6 text-center space-y-3">
          <div className="size-14 rounded-2xl bg-muted flex items-center justify-center mx-auto">
            <Megaphone className="w-7 h-7 text-muted-foreground" aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <h2 className="text-base font-bold text-foreground">
              No hay promociones activas en este momento
            </h2>
            <p className="text-xs text-muted-foreground max-w-md mx-auto">
              Todos los talleres certificados siguen disponibles en el mapa para agendar citas y solicitar diagnósticos.
            </p>
          </div>
          <Button
            asChild
            size="sm"
            className="h-10 px-5 rounded-xl bg-primary text-primary-foreground text-xs font-semibold"
          >
            <Link href="/cliente/talleres">
              <MapPin className="w-4 h-4 mr-1.5" aria-hidden="true" />
              Explorar talleres cercanos
            </Link>
          </Button>
        </div>
      ) : (
        <>
          {/* HERO SPOTLIGHT INSIGNIA (estilo Apple Store / Uber Eats Featured + BorderBeam Sunset) */}
          {heroAd && (
            <div className="p-0.5">
              <BorderBeam
                size="pulse-outside"
                colorVariant="sunset"
                theme={beamTheme}
                active={mounted && !reducedMotion}
                strength={0.65}
              >
                <SpotlightSurface
                  accent="amber"
                  className="rounded-2xl border border-amber-500/40 bg-card shadow-md"
                >
                  <div className="grid grid-cols-1 lg:grid-cols-12">
                    {/* Mitad visual inmersiva */}
                    <div className="lg:col-span-5 relative min-h-[260px] sm:min-h-[320px] bg-slate-950 overflow-hidden group">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={
                          heroAd.imagen_url ||
                          "/images/nosotros/tecnico_reparando.png"
                        }
                        alt={heroAd.titulo}
                        className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03]"
                      />
                      <div
                        aria-hidden="true"
                        className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/30 to-slate-950/20"
                      />

                      {/* Etiqueta superior de oferta insignia */}
                      <div className="absolute top-4 left-4 right-4 z-20 flex items-start justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-xl bg-amber-400 text-slate-950 px-3 py-1.5 font-mono text-xs font-extrabold uppercase tracking-wider shadow-lg">
                            {heroAd.etiqueta_promo}
                          </span>
                          <span className="inline-flex items-center gap-1 rounded-xl bg-slate-950/80 backdrop-blur-md border border-white/15 px-2.5 py-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-amber-300">
                            <Flame className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
                            Promoción Destacada
                          </span>
                        </div>

                        <button
                          type="button"
                          aria-pressed={savedIds.includes(heroAd.id_anuncio)}
                          aria-label={
                            savedIds.includes(heroAd.id_anuncio)
                              ? "Quitar promoción de guardadas"
                              : "Guardar promoción"
                          }
                          onClick={() => handleToggleSave(heroAd.id_anuncio)}
                          className={cn(
                            "size-9 rounded-xl border backdrop-blur-md inline-flex items-center justify-center transition-colors cursor-pointer shrink-0",
                            savedIds.includes(heroAd.id_anuncio)
                              ? "bg-amber-400 border-amber-300 text-slate-950"
                              : "bg-slate-950/75 border-white/15 text-white hover:bg-slate-950/90"
                          )}
                        >
                          <Bookmark
                            className={cn(
                              "w-4 h-4",
                              savedIds.includes(heroAd.id_anuncio) && "fill-current"
                            )}
                            aria-hidden="true"
                          />
                        </button>
                      </div>

                      {/* Tarjeta flotante del taller en la base de la foto */}
                      <div className="absolute bottom-4 left-4 right-4 z-20 rounded-xl bg-slate-950/80 backdrop-blur-md border border-white/15 p-3.5 flex items-center justify-between gap-3 text-white">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="size-9 rounded-lg bg-amber-400 text-slate-950 flex items-center justify-center shrink-0">
                            <Store className="w-4 h-4" aria-hidden="true" />
                          </span>
                          <div className="min-w-0">
                            <p className="text-xs sm:text-sm font-bold truncate">
                              {heroAd.taller.razon_social}
                            </p>
                            <p className="text-[11px] text-white/75 flex items-center gap-1 truncate">
                              <MapPin className="w-3 h-3 text-amber-300 shrink-0" aria-hidden="true" />
                              <span className="truncate">{heroAd.taller.direccion}</span>
                            </p>
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <span className="inline-flex items-center gap-1 font-mono text-xs font-bold text-amber-300 tabular-nums">
                            <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" aria-hidden="true" />
                            {heroAd.taller.rating.toFixed(1)}
                          </span>
                          <p className="font-mono text-[10px] text-white/65">
                            {heroAd.taller.plan === "PARTNER" ? "Partner VIP" : "Taller Pro"}
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Mitad editorial + talón de canje */}
                    <div className="lg:col-span-7 relative z-20 flex flex-col justify-between">
                      <div className="p-5 sm:p-7 space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Badge
                              variant="outline"
                              className="font-mono text-[10px] uppercase border-primary/30 text-primary bg-primary/5"
                            >
                              {heroAd.categoria}
                            </Badge>
                            {heroAd.taller.servicio_domicilio && (
                              <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                                <Truck className="w-3 h-3" aria-hidden="true" />
                                A domicilio o en taller
                              </span>
                            )}
                          </div>

                          <LiveOfferCountdown
                            targetIso={heroAd.vigencia_hasta}
                            showSeconds
                          />
                        </div>

                        <div className="space-y-2">
                          <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-foreground leading-snug">
                            {heroAd.titulo}
                          </h2>
                          <p className="text-sm text-muted-foreground leading-relaxed">
                            {heroAd.descripcion}
                          </p>
                        </div>

                        {/* Sello triple de confianza LinkFix */}
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-foreground/85 pt-0.5">
                          <span className="inline-flex items-center gap-1.5 font-medium">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" aria-hidden="true" />
                            Sin pago anticipado
                          </span>
                          <span className="inline-flex items-center gap-1.5 font-medium">
                            <ShieldCheck className="w-3.5 h-3.5 text-primary shrink-0" aria-hidden="true" />
                            Garantía digital 90 días
                          </span>
                          <span className="inline-flex items-center gap-1.5 font-medium">
                            <Sparkles className="w-3.5 h-3.5 text-amber-500 shrink-0" aria-hidden="true" />
                            Se aplica sola en tu orden
                          </span>
                        </div>

                        {/* Reseña real destacada */}
                        {heroAd.resenaDestacada && (
                          <div className="rounded-xl border border-border border-l-2 border-l-amber-500 bg-muted/35 p-3.5 space-y-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="inline-flex items-center gap-1 font-mono text-[10px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400">
                                <Quote className="w-3 h-3" aria-hidden="true" />
                                Experiencia real en {heroAd.taller.razon_social}
                              </span>
                              <span className="font-mono text-xs font-bold text-amber-500">
                                {"★".repeat(heroAd.resenaDestacada.estrellas)}
                              </span>
                            </div>
                            <p className="text-xs sm:text-sm text-foreground/90 italic leading-snug">
                              &ldquo;{heroAd.resenaDestacada.comentario}&rdquo;
                            </p>
                            <p className="text-[11px] text-muted-foreground font-medium">
                              — {heroAd.resenaDestacada.cliente} ·{" "}
                              {heroAd.resenaDestacada.equipo}
                            </p>
                          </div>
                        )}
                      </div>

                      {/* Talón perforado horizontal del Hero */}
                      <div className="bg-muted/30">
                        <div className="relative flex items-center" aria-hidden="true">
                          <span className="lg:hidden absolute -left-2.5 size-5 rounded-full bg-background border border-border" />
                          <div className="w-full border-t-2 border-dashed border-border" />
                          <span className="absolute -right-2.5 size-5 rounded-full bg-background border border-border" />
                        </div>

                        <div className="px-5 sm:px-7 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <CouponPeelButton
                            code={buildPromoVoucherCode(heroAd)}
                            onCopied={(c) =>
                              toast.success(
                                `Cupón ${c} copiado`,
                                "Haz clic en 'Aprovechar promoción ahora' para abrir tu solicitud con el beneficio cargado."
                              )
                            }
                          />

                          <div className="flex items-center gap-2">
                            <Button
                              type="button"
                              variant="outline"
                              onClick={() => setQuickViewAd(heroAd)}
                              className="h-11 px-4 rounded-xl text-xs font-semibold cursor-pointer"
                            >
                              <Eye className="w-4 h-4 mr-1.5 text-muted-foreground" aria-hidden="true" />
                              Condiciones
                            </Button>

                            <Button
                              type="button"
                              onClick={() => handleRedeem(heroAd)}
                              className="flex-1 sm:flex-initial h-11 px-5 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-bold cursor-pointer active:scale-[0.98] transition-all shadow-sm"
                            >
                              Aprovechar promoción ahora
                              <ArrowRight className="w-4 h-4 ml-1.5" aria-hidden="true" />
                            </Button>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </SpotlightSurface>
              </BorderBeam>
            </div>
          )}

          {/* GRID DE BOLETOS / PROMOCIONES ADICIONALES */}
          {secondaryAds.length > 0 && (
            <section className="space-y-4" aria-label="Más promociones disponibles">
              {heroAd && (
                <div className="flex items-center justify-between gap-2 pt-1">
                  <h2 className="text-base sm:text-lg font-bold tracking-tight text-foreground">
                    Más ofertas de talleres verificados
                  </h2>
                  <span className="font-mono text-[11px] text-muted-foreground">
                     Selección directa en 1 clic
                  </span>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
                {secondaryAds.map((ad) => (
                  <AdShowcaseCard
                    key={ad.id_anuncio}
                    ad={ad}
                    saved={savedIds.includes(ad.id_anuncio)}
                    onToggleSave={handleToggleSave}
                    onQuickView={setQuickViewAd}
                  />
                ))}
              </div>
            </section>
          )}
        </>
      )}

      {/* Modal interactivo de Vista Rápida y Condiciones */}
      <PromoDetailModal
        ad={quickViewAd}
        open={Boolean(quickViewAd)}
        onOpenChange={(open) => {
          if (!open) setQuickViewAd(null);
        }}
        onRedeem={handleRedeem}
      />
    </div>
  );
}
