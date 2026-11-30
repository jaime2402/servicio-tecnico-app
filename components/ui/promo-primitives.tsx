"use client";

import {
  useRef,
  useState,
  useEffect,
  useSyncExternalStore,
  type ReactNode,
  type PointerEvent,
} from "react";
import { motion } from "framer-motion";
import { Check, Clock, Copy, Scissors, Ticket } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Genera un código de cupón determinista y legible para cada promoción de taller.
 */
export function buildPromoVoucherCode(ad: {
  id_anuncio: number;
  id_taller: number;
  categoria: string;
}): string {
  const catPrefix =
    ad.categoria
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-zA-Z]/g, "")
      .slice(0, 3)
      .toUpperCase() || "PRO";
  return `LFX-${catPrefix}${String(ad.id_taller)}${String(ad.id_anuncio).padStart(2, "0")}`;
}

/**
 * Hook SSR-safe para respetar prefers-reduced-motion (WCAG 2.3.3).
 */
export function useReducedMotionSafe(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);
  return reduced;
}

/**
 * Superficie interactiva inspirada en 21st.dev Spotlight Card
 * (infiniterraetincelle/spotlight-card & kevingirelli/spotlight).
 * Actualiza variables CSS directamente en el DOM sin re-renderizar React.
 */
export function SpotlightSurface({
  children,
  className,
  accent = "amber",
}: {
  children: ReactNode;
  className?: string;
  accent?: "amber" | "primary";
}) {
  const containerRef = useRef<HTMLDivElement>(null);

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    el.style.setProperty("--spot-x", `${e.clientX - rect.left}px`);
    el.style.setProperty("--spot-y", `${e.clientY - rect.top}px`);
  };

  const glowColor =
    accent === "amber"
      ? "rgba(245, 158, 11, 0.13)"
      : "rgba(37, 99, 235, 0.12)";

  return (
    <div
      ref={containerRef}
      onPointerMove={handlePointerMove}
      className={cn("group/spot relative overflow-hidden", className)}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-px z-10 opacity-0 transition-opacity duration-300 group-hover/spot:opacity-100 motion-reduce:hidden"
        style={{
          background: `radial-gradient(380px circle at var(--spot-x, 50%) var(--spot-y, 0%), ${glowColor}, transparent 70%)`,
        }}
      />
      {children}
    </div>
  );
}

/**
 * Botón interactivo de cupón con efecto "peel" inspirado en 21st.dev
 * Coupon Reveal Button (shadcnspace/button-26).
 * Primer clic despega la etiqueta y copia el código; clics siguientes vuelven a copiar.
 */
export function CouponPeelButton({
  code,
  onCopied,
  className,
}: {
  code: string;
  onCopied?: (code: string) => void;
  className?: string;
}) {
  const [revealed, setRevealed] = useState(false);
  const [copied, setCopied] = useState(false);

  const handleAction = () => {
    setRevealed(true);
    navigator.clipboard?.writeText(code).catch(() => {});
    setCopied(true);
    onCopied?.(code);
    window.setTimeout(() => setCopied(false), 2000);
  };

  return (
    <button
      type="button"
      onClick={handleAction}
      aria-label={
        revealed
          ? `Copiar código de cupón ${code}`
          : `Revelar y copiar cupón ${code}`
      }
      className={cn(
        "group/coupon relative inline-flex h-9 items-center gap-2 overflow-hidden rounded-lg border border-dashed px-3 font-mono text-[11px] font-bold transition-all cursor-pointer select-none active:scale-[0.98]",
        copied
          ? "border-emerald-500/50 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300"
          : revealed
            ? "border-amber-500/45 bg-amber-500/10 text-amber-800 dark:text-amber-300 hover:bg-amber-500/15"
            : "border-border bg-muted/60 text-foreground hover:border-amber-500/50 hover:bg-amber-500/8",
        className
      )}
    >
      {copied ? (
        <>
          <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden="true" />
          <span>¡Cupón {code} copiado!</span>
        </>
      ) : revealed ? (
        <>
          <Ticket className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" aria-hidden="true" />
          <span className="tracking-wider">{code}</span>
          <Copy className="w-3 h-3 opacity-70 shrink-0" aria-hidden="true" />
        </>
      ) : (
        <>
          <Scissors className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0 transition-transform duration-200 group-hover/coupon:-rotate-12" aria-hidden="true" />
          <span>Despegar cupón</span>
          <span className="rounded bg-foreground/8 px-1.5 py-0.5 text-[10px] tracking-widest text-muted-foreground">
            ••••{code.slice(-2)}
          </span>
          {/* Esquina plegable tipo sticker 21st.dev */}
          <motion.span
            aria-hidden="true"
            initial={false}
            whileHover={{ scale: 1.25 }}
            className="pointer-events-none absolute top-0 right-0 size-2.5 rounded-bl-md bg-amber-500/80 shadow-xs"
          />
        </>
      )}
    </button>
  );
}

/**
 * Contador regresivo en tiempo real inspirado en 21st.dev Event Countdown Card
 * (isaiahbjork/event-countdown-card). SSR-safe para evitar hydration mismatch.
 */
export function LiveOfferCountdown({
  targetIso,
  showSeconds = false,
  className,
}: {
  targetIso: string;
  showSeconds?: boolean;
  className?: string;
}) {
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    const interval = window.setInterval(
      () => setNowMs(Date.now()),
      showSeconds ? 1000 : 30000
    );
    return () => window.clearInterval(interval);
  }, [showSeconds]);

  if (!mounted) {
    return (
      <span
        className={cn(
          "inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold text-muted-foreground tabular-nums",
          className
        )}
      >
        <Clock className="w-3.5 h-3.5 text-amber-500 shrink-0" aria-hidden="true" />
        <span>Oferta activa</span>
      </span>
    );
  }

  const diffSec = Math.max(
    0,
    Math.floor((new Date(targetIso).getTime() - nowMs) / 1000)
  );
  const days = Math.floor(diffSec / 86400);
  const hours = Math.floor((diffSec % 86400) / 3600);
  const minutes = Math.floor((diffSec % 3600) / 60);
  const seconds = diffSec % 60;
  const isUrgent = days < 3;

  if (diffSec <= 0) {
    return (
      <span className="inline-flex items-center gap-1 font-mono text-[11px] text-muted-foreground">
        Últimas horas
      </span>
    );
  }

  if (showSeconds) {
    return (
      <div
        aria-label={`Termina en ${days} días, ${hours} horas y ${minutes} minutos`}
        className={cn("inline-flex items-center gap-1.5", className)}
      >
        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-muted-foreground mr-0.5">
          <Clock
            className={cn(
              "w-3.5 h-3.5 shrink-0",
              isUrgent ? "text-amber-500 animate-pulse" : "text-primary"
            )}
            aria-hidden="true"
          />
          <span className="hidden sm:inline">Vence en</span>
        </span>
        {[
          { v: String(days).padStart(2, "0"), u: "d" },
          { v: String(hours).padStart(2, "0"), u: "h" },
          { v: String(minutes).padStart(2, "0"), u: "m" },
          { v: String(seconds).padStart(2, "0"), u: "s" },
        ].map((seg, i) => (
          <span key={seg.u} className="inline-flex items-center gap-0.5">
            {i > 0 && (
              <span className="font-mono text-[10px] text-muted-foreground/70 mr-0.5">
                :
              </span>
            )}
            <span className="rounded-md border border-border bg-muted/80 px-1.5 py-0.5 font-mono text-[11px] font-bold text-foreground tabular-nums">
              {seg.v}
              <span className="text-[9px] font-normal text-muted-foreground ml-0.5">
                {seg.u}
              </span>
            </span>
          </span>
        ))}
      </div>
    );
  }

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-md border px-2 py-1 font-mono text-[10px] font-semibold tabular-nums",
        isUrgent
          ? "border-amber-500/35 bg-amber-500/10 text-amber-700 dark:text-amber-300"
          : "border-border bg-muted/55 text-muted-foreground",
        className
      )}
    >
      <Clock
        className={cn(
          "w-3 h-3 shrink-0",
          isUrgent ? "text-amber-500 animate-pulse" : "text-primary"
        )}
        aria-hidden="true"
      />
      <span>
        {days}d {String(hours).padStart(2, "0")}h {String(minutes).padStart(2, "0")}m
      </span>
    </span>
  );
}
