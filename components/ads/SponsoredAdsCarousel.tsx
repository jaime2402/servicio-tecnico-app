"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, ChevronLeft, ChevronRight, Sparkles } from "lucide-react";
import AdShowcaseCard, {
  claimAnuncioAndNavigate,
  type PublicAnuncioItem,
} from "@/components/ads/AdShowcaseCard";
import PromoDetailModal from "@/components/ads/PromoDetailModal";

/**
 * Carrusel patrocinado exclusivo del Portal Cliente.
 * Solo se renderiza cuando existen anuncios activos de talleres con suscripción vigente.
 */
export default function SponsoredAdsCarousel({
  anuncios,
}: {
  anuncios: PublicAnuncioItem[];
}) {
  const router = useRouter();
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [quickViewAd, setQuickViewAd] = useState<PublicAnuncioItem | null>(null);

  if (anuncios.length === 0) return null;

  const scrollByCards = (direction: -1 | 1) => {
    const el = scrollerRef.current;
    if (!el) return;
    el.scrollBy({ left: direction * 356, behavior: "smooth" });
  };

  return (
    <section
      aria-labelledby="cliente-ads-heading"
      className="rounded-2xl border border-amber-500/25 bg-gradient-to-br from-amber-500/[0.05] via-card to-card p-4 sm:p-5 space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-amber-600 dark:text-amber-400">
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            Talleres Destacados · Beneficios Directos
          </p>
          <h2
            id="cliente-ads-heading"
            className="text-base sm:text-lg font-bold text-foreground mt-0.5"
          >
            Promociones verificadas para tu próximo servicio
          </h2>
        </div>

        <div className="flex items-center gap-2">
          <div className="hidden sm:flex items-center gap-1">
            <button
              type="button"
              onClick={() => scrollByCards(-1)}
              aria-label="Ver anuncios anteriores"
              className="size-9 rounded-xl border border-border bg-card hover:bg-muted text-muted-foreground hover:text-foreground inline-flex items-center justify-center transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => scrollByCards(1)}
              aria-label="Ver siguientes anuncios"
              className="size-9 rounded-xl border border-border bg-card hover:bg-muted text-muted-foreground hover:text-foreground inline-flex items-center justify-center transition-colors cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <Link
            href="/cliente/anuncios"
            className="inline-flex items-center gap-1 h-9 px-3.5 rounded-xl border border-amber-500/30 bg-amber-500/10 hover:bg-amber-500/15 text-xs font-semibold text-amber-800 dark:text-amber-300 transition-colors"
          >
            Ver escaparate completo
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </Link>
        </div>
      </div>

      <div
        ref={scrollerRef}
        className="hide-scrollbar flex gap-4 overflow-x-auto snap-x snap-mandatory pb-1"
      >
        {anuncios.map((ad) => (
          <div
            key={ad.id_anuncio}
            className="w-[310px] sm:w-[350px] shrink-0 snap-start"
          >
            <AdShowcaseCard
              ad={ad}
              compact
              onQuickView={setQuickViewAd}
              className="h-full"
            />
          </div>
        ))}
      </div>

      <PromoDetailModal
        ad={quickViewAd}
        open={Boolean(quickViewAd)}
        onOpenChange={(open) => {
          if (!open) setQuickViewAd(null);
        }}
        onRedeem={(ad) =>
          claimAnuncioAndNavigate(ad, (href) => router.push(href))
        }
      />
    </section>
  );
}
