"use client";

import * as React from "react";
import { Check, Loader2, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";

function renderIcon(
  icon: React.ReactNode | React.ComponentType<{ className?: string }> | undefined,
  defaultClassName: string
): React.ReactNode {
  if (!icon) return null;
  if (React.isValidElement(icon)) return icon;
  if (
    typeof icon === "function" ||
    (typeof icon === "object" && icon !== null && "$$typeof" in icon)
  ) {
    const Component = icon as React.ComponentType<{ className?: string }>;
    return <Component className={defaultClassName} aria-hidden="true" />;
  }
  return null;
}

export interface MinimalPricingFeature {
  text: string;
  icon?: React.ReactNode | React.ComponentType<{ className?: string }>;
}

export interface MinimalPricingTierCTA {
  label: string;
  onClick?: () => void;
  variant?: "solid" | "outline";
  disabled?: boolean;
  loading?: boolean;
}

export interface MinimalPricingTier {
  id: string;
  name: string;
  quote?: string;
  icon?: React.ReactNode | React.ComponentType<{ className?: string }>;
  price: number | string;
  period?: string;
  features: (MinimalPricingFeature | string)[];
  cta: MinimalPricingTierCTA;
  popular?: boolean;
  current?: boolean;
  badgeText?: string;
}

export interface MinimalPricingPlanProps {
  badge?: string;
  titlePrefix?: string;
  titleHighlight?: string;
  description?: string;
  tiers: MinimalPricingTier[];
  footerNote?: React.ReactNode;
  className?: string;
  onSelectPlan?: (tierId: string) => void;
  billingCycle?: "MENSUAL" | "ANUAL";
  onBillingCycleChange?: (next: "MENSUAL" | "ANUAL") => void;
}

/**
 * Adapted from 21st.dev Minimal Pricing Plan (wrapcoders/minimal-pricing-plan, id: 46862).
 * Floating inset tier cards with semantic theme tokens, billing toggle, and interactive plan actions.
 */
export function MinimalPricingPlan({
  badge = "Suscripción de Visibilidad",
  titlePrefix = "Impulsa tu",
  titleHighlight = "Taller en LinkFix",
  description = "Tu taller siempre aparece en el mapa. Activa una suscripción para lanzar anuncios con reseñas verificadas, posicionarte primero y multiplicar solicitudes.",
  tiers,
  footerNote,
  className,
  onSelectPlan,
  billingCycle,
  onBillingCycleChange,
}: MinimalPricingPlanProps) {
  return (
    <section
      aria-label="Planes de suscripción para talleres"
      className={cn("w-full", className)}
    >
      {/* Cabecera */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
        <div className="space-y-1.5">
          <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-primary">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            {badge}
          </span>
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground leading-tight">
            <span className="text-muted-foreground font-medium mr-2">
              {titlePrefix}
            </span>
            <span className="text-foreground font-bold">{titleHighlight}</span>
          </h2>
          {description && (
            <p className="text-xs sm:text-sm text-muted-foreground max-w-2xl leading-relaxed">
              {description}
            </p>
          )}
        </div>

        {billingCycle && onBillingCycleChange && (
          <div
            role="group"
            aria-label="Frecuencia de facturación"
            className="inline-flex items-center gap-1 rounded-xl border border-border bg-muted/60 p-1 w-fit shrink-0"
          >
            <button
              type="button"
              aria-pressed={billingCycle === "MENSUAL"}
              onClick={() => onBillingCycleChange("MENSUAL")}
              className={cn(
                "h-9 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer",
                billingCycle === "MENSUAL"
                  ? "bg-card text-foreground shadow-2xs border border-border/80"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              Mensual
            </button>
            <button
              type="button"
              aria-pressed={billingCycle === "ANUAL"}
              onClick={() => onBillingCycleChange("ANUAL")}
              className={cn(
                "h-9 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer inline-flex items-center gap-1.5",
                billingCycle === "ANUAL"
                  ? "bg-card text-foreground shadow-2xs border border-border/80"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              Anual
              <span className="rounded-md bg-emerald-500/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-emerald-700 dark:text-emerald-400">
                -20%
              </span>
            </button>
          </div>
        )}
      </div>

      {/* Tarjetas de planes con inset flotante (21st.dev Minimal Pricing Plan) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-stretch">
        {tiers.map((tier) => {
          const isSolid = tier.cta.variant === "solid";

          return (
            <article
              key={tier.id}
              className={cn(
                "group relative flex flex-col justify-between rounded-[22px] bg-muted/60 dark:bg-muted/25 p-2 border transition-all duration-200 hover:shadow-md",
                tier.current
                  ? "border-emerald-500/50 ring-2 ring-emerald-500/20"
                  : tier.popular
                    ? "border-primary/45 ring-1 ring-primary/25"
                    : "border-border/80"
              )}
            >
              <div className="flex flex-col flex-1">
                {/* Caja superior flotante */}
                <div className="relative rounded-[16px] bg-card p-5 shadow-2xs border border-border/50">
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <div
                      className={cn(
                        "flex size-9 items-center justify-center rounded-xl",
                        tier.popular
                          ? "bg-primary/12 text-primary"
                          : "bg-muted text-foreground"
                      )}
                    >
                      {renderIcon(tier.icon, "h-5 w-5 stroke-[1.75]")}
                    </div>

                    {tier.current ? (
                      <span className="rounded-full bg-emerald-500/15 border border-emerald-500/30 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase text-emerald-700 dark:text-emerald-400">
                        Plan activo
                      </span>
                    ) : tier.badgeText ? (
                      <span className="rounded-full bg-primary/12 border border-primary/25 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase text-primary">
                        {tier.badgeText}
                      </span>
                    ) : null}
                  </div>

                  <h3 className="text-lg font-bold tracking-tight text-foreground">
                    {tier.name}
                  </h3>
                  {tier.quote && (
                    <p className="mt-1.5 text-xs text-muted-foreground leading-relaxed">
                      {tier.quote}
                    </p>
                  )}
                </div>

                {/* Lista de beneficios */}
                <div className="px-4 pt-5 pb-3 flex-1">
                  <ul className="space-y-2.5" role="list">
                    {tier.features.map((feat, idx) => {
                      const item = typeof feat === "string" ? { text: feat } : feat;
                      return (
                        <li
                          key={idx}
                          className="flex items-start gap-2.5 text-xs text-foreground/85"
                        >
                          <span
                            className="flex h-4 w-4 shrink-0 items-center justify-center text-primary mt-0.5"
                            aria-hidden="true"
                          >
                            {item.icon ? (
                              renderIcon(item.icon, "h-3.5 w-3.5 stroke-[2]")
                            ) : (
                              <Check className="h-3.5 w-3.5 stroke-[2.2]" />
                            )}
                          </span>
                          <span className="leading-snug">{item.text}</span>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              </div>

              {/* Pie con precio y CTA */}
              <footer className="px-4 pt-3 pb-3.5 flex items-center justify-between gap-3 border-t border-border/50 mt-2">
                <div className="flex items-baseline gap-1">
                  <span className="text-2xl font-extrabold tracking-tight text-foreground tabular-nums">
                    {typeof tier.price === "number"
                      ? `$${tier.price.toLocaleString("es-MX")}`
                      : tier.price}
                  </span>
                  {tier.period && (
                    <span className="text-xs font-medium text-muted-foreground">
                      {tier.period}
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  disabled={tier.cta.disabled || tier.cta.loading}
                  onClick={() => {
                    tier.cta.onClick?.();
                    onSelectPlan?.(tier.id);
                  }}
                  className={cn(
                    "inline-flex items-center justify-center gap-1.5 min-h-[40px] rounded-xl px-4 py-2 text-xs font-semibold transition-all active:scale-[0.98] cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed",
                    isSolid
                      ? "bg-primary text-primary-foreground hover:bg-primary/90 shadow-xs"
                      : "border border-border bg-card hover:bg-muted text-foreground shadow-2xs"
                  )}
                >
                  {tier.cta.loading && (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                  )}
                  {tier.cta.label}
                </button>
              </footer>
            </article>
          );
        })}
      </div>

      {footerNote && (
        <div className="mt-4 text-xs text-muted-foreground">{footerNote}</div>
      )}
    </section>
  );
}

export default MinimalPricingPlan;
