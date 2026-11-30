"use client";

import { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import Image from "next/image";
import { motion, useReducedMotion } from "framer-motion";
import { useTheme } from "next-themes";
import { isDarkTheme, resolveEffectiveTheme } from "@/lib/themes";
import { BorderBeam } from "border-beam";
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Laptop,
  LogIn,
  MapPin,
  Menu,
  QrCode,
  ShieldCheck,
  Store,
  Wrench,
  X,
} from "lucide-react";
import { Dialog as DialogPrimitive } from "radix-ui";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import LinkFixFeatureBento from "@/components/landing/LinkFixFeatureBento";
import { QrSearchBar } from "@/components/cliente/QrVerificationLookup";
import { BeforeAfterCard } from "@/components/ui/before-after-card";
import { ReviewsCarouselSection } from "@/components/ui/reviews-carousel";
import { NumberTicker } from "@/components/ui/number-ticker";
import { cn } from "@/lib/utils";

const DEMO_STAGES = [
  {
    id: "diagnostico",
    label: "1. Diagnóstico",
    status: "COMPLETADO",
    eta: "45 min",
    detail: "Revisión de tarjeta madre, curva térmica y pruebas de puerto de video.",
    tech: "Luis Hernández · TechFix Villahermosa",
    cost: "$0.00",
  },
  {
    id: "cotizacion",
    label: "2. Cotización",
    status: "ESPERANDO APROBACIÓN",
    eta: "Listo ahora",
    detail: "Cambio de flex de pantalla + mantenimiento térmico preventivo con pasta MX-6.",
    tech: "Garantía 90 días incluida",
    cost: "$1,450 MXN",
  },
  {
    id: "entrega",
    label: "3. Entrega QA",
    status: "LISTO EN TALLER",
    eta: "Mismo día",
    detail: "Pruebas de estrés de 30 min aprobadas. Código QR generado para recolección segura.",
    tech: "Ticket #LFX-101 verificado",
    cost: "Liquidado",
  },
];

const WORKFLOW_STEPS = [
  {
    step: "01",
    title: "Recepción y registro inteligente",
    description:
      "Describe la falla, ubica tu punto de recolección o elige un taller certificado en el mapa y obtén tu folio de seguimiento al instante.",
    icon: Laptop,
  },
  {
    step: "02",
    title: "Diagnóstico y presupuesto transparente",
    description:
      "El especialista asignado documenta el fallo exacto y envía la cotización detallada. Ninguna reparación inicia sin tu autorización.",
    icon: Wrench,
  },
  {
    step: "03",
    title: "Reparación, QA y entrega garantizada",
    description:
      "Sigue el avance en vivo, chatea directo con tu técnico y recibe tu equipo validado con respaldo de garantía digital.",
    icon: CheckCircle2,
  },
];

export default function NosotrosLandingClient() {
  const [activeStage, setActiveStage] = useState(1);
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { resolvedTheme } = useTheme();
  const reduceMotion = useReducedMotion();

  const currentStage = DEMO_STAGES[activeStage];
  const activeTheme = mounted ? resolveEffectiveTheme(resolvedTheme) : "light";
  const beamTheme = isDarkTheme(activeTheme) ? "dark" : "light";
  const beamColorVariant =
    activeTheme === "paper" || activeTheme === "carbon" ? "sunset" : "ocean";

  return (
    <div className="h-dvh max-h-dvh overflow-hidden overscroll-none flex flex-col bg-background text-foreground transition-colors duration-300">
      {/* NAVBAR FIJA SIN ESTIRAMIENTO AL HACER SCROLL */}
      <header className="shrink-0 z-50 border-b border-border bg-background/90 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3 sm:gap-4">
          <Link href="/" className="flex items-center gap-2.5 group">
            <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground font-bold text-sm shadow-xs">
              LF
            </span>
            <span className="text-lg font-bold tracking-tight text-foreground">
              LINK<span className="text-primary">FIX</span>
            </span>
          </Link>

          <nav aria-label="Navegación principal" className="hidden md:flex items-center gap-7 text-sm font-medium text-muted-foreground">
            <a href="#plataforma" className="hover:text-foreground transition-colors">
              Plataforma
            </a>
            <a href="#proceso" className="hover:text-foreground transition-colors">
              Proceso
            </a>
            <a href="#garantia" className="hover:text-foreground transition-colors">
              Garantía
            </a>
            <Link href="/register?rol=taller" className="hover:text-foreground transition-colors">
              Afiliar taller
            </Link>
          </nav>

          <div className="flex items-center gap-2 sm:gap-2.5">
            <ThemeToggle />
            <Link
              href="/login"
              className="hidden sm:inline-flex items-center justify-center h-10 sm:h-9 px-4 rounded-xl sm:rounded-lg border border-border bg-card text-sm font-semibold text-foreground hover:bg-muted transition-colors"
            >
              Iniciar sesión
            </Link>
            <Link
              href="/register"
              className="inline-flex items-center justify-center h-10 sm:h-9 px-3.5 sm:px-4 rounded-xl sm:rounded-lg bg-primary text-primary-foreground text-xs sm:text-sm font-semibold hover:bg-primary/90 transition-colors gap-1.5"
            >
              Comenzar
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </Link>
            <DialogPrimitive.Root open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
              <DialogPrimitive.Trigger asChild>
                <button
                  type="button"
                  aria-label="Abrir menú de navegación"
                  className="md:hidden inline-flex items-center justify-center size-10 rounded-xl border border-border bg-card text-foreground hover:bg-muted transition-colors cursor-pointer shrink-0"
                >
                  <Menu className="w-5 h-5" aria-hidden="true" />
                </button>
              </DialogPrimitive.Trigger>
              <DialogPrimitive.Portal>
                <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs" />
                <DialogPrimitive.Content
                  aria-describedby={undefined}
                  className="fixed inset-y-0 right-0 z-50 w-[min(320px,86vw)] bg-card border-l border-border shadow-2xl flex flex-col p-5 outline-none"
                >
                  <div className="flex items-center justify-between pb-4 border-b border-border">
                    <DialogPrimitive.Title className="flex items-center gap-2 text-base font-bold text-foreground">
                      <span className="flex size-7 items-center justify-center rounded-lg bg-primary text-primary-foreground font-bold text-xs">
                        LF
                      </span>
                      <span>
                        LINK<span className="text-primary">FIX</span>
                      </span>
                    </DialogPrimitive.Title>
                    <DialogPrimitive.Close asChild>
                      <button
                        type="button"
                        aria-label="Cerrar menú"
                        className="inline-flex items-center justify-center size-10 rounded-xl text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer"
                      >
                        <X className="w-5 h-5" aria-hidden="true" />
                      </button>
                    </DialogPrimitive.Close>
                  </div>

                  <nav aria-label="Navegación móvil" className="flex-1 py-4 space-y-1">
                    {[
                      { href: "#plataforma", label: "Plataforma", external: false },
                      { href: "#proceso", label: "Proceso en 3 pasos", external: false },
                      { href: "#garantia", label: "Garantía LinkFix", external: false },
                    ].map((item) => (
                      <a
                        key={item.href}
                        href={item.href}
                        onClick={() => setMobileMenuOpen(false)}
                        className="flex items-center h-11 px-3 rounded-xl text-sm font-semibold text-foreground hover:bg-muted transition-colors"
                      >
                        {item.label}
                      </a>
                    ))}
                    <Link
                      href="/register?rol=taller"
                      onClick={() => setMobileMenuOpen(false)}
                      className="flex items-center gap-2 h-11 px-3 rounded-xl text-sm font-semibold text-foreground hover:bg-muted transition-colors"
                    >
                      <Store className="w-4 h-4 text-primary" aria-hidden="true" />
                      Afiliar mi taller
                    </Link>
                  </nav>

                  <div className="pt-4 border-t border-border space-y-2.5">
                    <Link
                      href="/login"
                      onClick={() => setMobileMenuOpen(false)}
                      className="flex items-center justify-center gap-2 w-full h-11 rounded-xl border border-border bg-background hover:bg-muted text-sm font-semibold text-foreground transition-colors"
                    >
                      <LogIn className="w-4 h-4 text-primary" aria-hidden="true" />
                      Iniciar sesión
                    </Link>
                    <Link
                      href="/register"
                      onClick={() => setMobileMenuOpen(false)}
                      className="flex items-center justify-center gap-2 w-full h-11 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground text-sm font-semibold transition-colors"
                    >
                      Crear cuenta gratis
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </Link>
                  </div>
                </DialogPrimitive.Content>
              </DialogPrimitive.Portal>
            </DialogPrimitive.Root>
          </div>
        </div>
      </header>

      <div
        data-scroll-root="true"
        className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-y-none scroll-smooth"
      >
      <main>
        {/* HERO SECTION — UNA SOLA PANTALLA EQUILIBRADA */}
        <section className="relative overflow-hidden pt-16 pb-20 lg:pt-24 lg:pb-28 px-6">
          <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-10 items-center">
            {/* Columna Izquierda: Propuesta de valor + CTAs + Métricas reales */}
            <motion.div
              initial={reduceMotion ? false : { opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
              className="lg:col-span-6 space-y-7"
            >
              <div className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3.5 py-1.5 text-xs font-semibold text-muted-foreground shadow-2xs">
                <span className="size-2 rounded-full bg-emerald-500" />
                Red de centros técnicos certificados en México
              </div>

              <h1 className="text-4xl sm:text-5xl lg:text-[3.4rem] font-bold tracking-tight text-foreground leading-[1.06]">
                Servicio técnico con{" "}
                <span className="text-primary">control total</span> sobre cada
                reparación.
              </h1>

              <p className="text-base sm:text-lg leading-relaxed text-muted-foreground max-w-xl">
                Conectamos tus laptops, smartphones y consolas con especialistas
                verificados. Consulta diagnósticos reales, aprueba presupuestos
                al momento y rastrea cada etapa sin incertidumbre.
              </p>

              <div className="flex flex-wrap items-center gap-3.5 pt-1">
                <BorderBeam
                  size="pulse-inner"
                  colorVariant={beamColorVariant}
                  theme={beamTheme}
                  active={!reduceMotion}
                  strength={0.75}
                  style={{ display: "inline-block", borderRadius: 12 }}
                >
                  <Link
                    href="/login?demo=cliente"
                    className="inline-flex items-center justify-center h-12 px-6 rounded-xl bg-primary text-primary-foreground font-semibold text-sm hover:bg-primary/95 transition-colors gap-2"
                  >
                    Solicitar reparación
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </Link>
                </BorderBeam>

                <Link
                  href="/login?demo=admin"
                  className="inline-flex items-center justify-center h-12 px-5 rounded-xl border border-border bg-card text-foreground font-semibold text-sm hover:bg-muted transition-colors gap-2"
                >
                  Ver demo administrativa
                </Link>
              </div>

              {/* Barra de indicadores operativos */}
              <div className="grid grid-cols-3 gap-4 pt-6 border-t border-border max-w-lg">
                <div>
                  <p className="text-2xl font-bold tracking-tight tabular-nums text-foreground">
                    <NumberTicker value="4.9/5" />
                  </p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Calificación auditada
                  </p>
                </div>
                <div>
                  <p className="text-2xl font-bold tracking-tight tabular-nums text-foreground">
                    &lt; <NumberTicker value="24 h" />
                  </p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Diagnóstico promedio
                  </p>
                </div>
                <div>
                  <p className="text-2xl font-bold tracking-tight tabular-nums text-foreground">
                    <NumberTicker value="90 días" />
                  </p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Garantía documentada
                  </p>
                </div>
              </div>
            </motion.div>

            {/* Columna Derecha: Fotografía real + Previsualización interactiva de Orden */}
            <motion.div
              initial={reduceMotion ? false : { opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
              className="lg:col-span-6 space-y-4"
            >
              <div className="relative aspect-[16/10] w-full rounded-2xl overflow-hidden border border-border bg-card shadow-lg group">
                <Image
                  src="/images/nosotros/tecnico_reparando.png"
                  alt="Técnico especialista realizando diagnóstico electrónico de tarjeta madre"
                  fill
                  sizes="(max-width: 1024px) 100vw, 50vw"
                  className="object-cover transition-transform duration-500 group-hover:scale-[1.02]"
                  priority
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/60 via-transparent to-transparent" />
                <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between gap-3">
                  <div className="inline-flex items-center gap-2 rounded-xl bg-slate-950/80 backdrop-blur-md border border-white/15 px-3.5 py-2 text-white">
                    <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
                    <span className="text-xs font-semibold">
                      Laboratorio certificado · Piezas verificadas
                    </span>
                  </div>
                  <span className="hidden sm:inline-flex items-center gap-1.5 rounded-xl bg-slate-950/80 backdrop-blur-md border border-white/15 px-3 py-2 font-mono text-[11px] text-white/90">
                    <MapPin className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
                    Villahermosa, Tab.
                  </span>
                </div>
              </div>

              {/* Mini-App UI interactiva de seguimiento (real product UI) */}
              <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-border">
                  <div className="flex items-center gap-2.5">
                    <span className="font-mono text-xs font-semibold px-2 py-0.5 rounded-md bg-primary/10 text-primary">
                      #LFX-101
                    </span>
                    <span className="text-sm font-semibold text-foreground">
                      Dell Latitude 5420
                    </span>
                  </div>
                  <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                    <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                    {currentStage.eta}
                  </span>
                </div>

                <div
                  role="tablist"
                  aria-label="Etapas de reparación de ejemplo"
                  className="grid grid-cols-3 gap-1.5 my-4 rounded-xl bg-muted p-1"
                >
                  {DEMO_STAGES.map((stage, idx) => (
                    <button
                      key={stage.id}
                      id={`hero-stage-tab-${idx}`}
                      role="tab"
                      type="button"
                      aria-selected={activeStage === idx}
                      aria-controls="hero-stage-panel"
                      tabIndex={activeStage === idx ? 0 : -1}
                      onClick={() => setActiveStage(idx)}
                      onKeyDown={(e) => {
                        let nextIdx: number | null = null;
                        if (e.key === "ArrowRight") nextIdx = (idx + 1) % DEMO_STAGES.length;
                        else if (e.key === "ArrowLeft")
                          nextIdx = (idx - 1 + DEMO_STAGES.length) % DEMO_STAGES.length;
                        else if (e.key === "Home") nextIdx = 0;
                        else if (e.key === "End") nextIdx = DEMO_STAGES.length - 1;
                        if (nextIdx !== null) {
                          e.preventDefault();
                          setActiveStage(nextIdx);
                          document.getElementById(`hero-stage-tab-${nextIdx}`)?.focus();
                        }
                      }}
                      className={cn(
                        "h-9 sm:h-8 rounded-lg text-xs font-semibold transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50",
                        activeStage === idx
                          ? "bg-card text-foreground shadow-2xs border border-border"
                          : "text-muted-foreground hover:text-foreground"
                      )}
                    >
                      {stage.label}
                    </button>
                  ))}
                </div>

                <div
                  id="hero-stage-panel"
                  role="tabpanel"
                  aria-labelledby={`hero-stage-tab-${activeStage}`}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1"
                >
                  <div className="space-y-1">
                    <p className="text-xs font-medium text-foreground">
                      {currentStage.detail}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {currentStage.tech}
                    </p>
                  </div>
                  <div className="shrink-0 text-left sm:text-right">
                    <span className="block font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                      {currentStage.status}
                    </span>
                    <span className="text-base font-bold tabular-nums text-foreground">
                      {currentStage.cost}
                    </span>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        </section>

        {/* RASTREADOR PÚBLICO DE FOLIO O QR */}
        <section
          aria-label="Consulta pública de orden o código QR"
          className="px-6 pb-10"
        >
          <div className="max-w-7xl mx-auto rounded-2xl border border-border bg-card p-5 sm:p-6 shadow-2xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <div className="size-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                <QrCode className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-sm sm:text-base font-bold text-foreground">
                  ¿Ya dejaste tu equipo? Consulta tu folio o código QR al instante
                </h2>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Verifica autenticidad, historial técnico y garantía sin iniciar sesión. Ejemplo:{" "}
                  <Link
                    href="/verificar/LFX-EQ-0001-DELLATI-5019"
                    className="font-mono font-semibold text-primary hover:underline"
                  >
                    LFX-EQ-0001-DELLATI-5019
                  </Link>
                </p>
              </div>
            </div>
            <div className="w-full lg:w-auto shrink-0">
              <QrSearchBar
                placeholder="Código QR, serie o folio (ej. 101)..."
                buttonLabel="Consultar"
              />
            </div>
          </div>
        </section>

        {/* BANDA DE MARCAS QUE REPARAMOS */}
        <section aria-label="Marcas compatibles" className="px-6 pb-8">
          <div className="max-w-7xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-4 py-4 border-y border-border/80">
            <span className="font-mono text-[11px] font-semibold uppercase tracking-widest text-muted-foreground shrink-0">
              Especialistas multimarca
            </span>
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs sm:text-sm font-bold tracking-tight text-muted-foreground/85">
              {["Apple", "Dell", "HP", "Lenovo", "Samsung", "ASUS", "PlayStation", "Nintendo"].map(
                (brand) => (
                  <span
                    key={brand}
                    className="hover:text-foreground transition-colors select-none"
                  >
                    {brand}
                  </span>
                )
              )}
            </div>
          </div>
        </section>

        {/* BENTO INTERACTIVO (21st.dev Marketing Feature Bento model) */}
        <LinkFixFeatureBento />

        {/* COMPARADOR ANTES Y DESPUÉS (21st.dev · wensity/before-after-card) */}
        <section className="py-20 px-6 bg-background border-t border-border">
          <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-5 space-y-4">
              <p className="font-mono text-xs font-semibold uppercase tracking-[0.16em] text-primary">
                Evidencia fotográfica real
              </p>
              <h2 className="text-3xl md:text-4xl font-bold tracking-tight text-foreground">
                Compara el antes y después desde tu portal.
              </h2>
              <p className="text-sm sm:text-base leading-relaxed text-muted-foreground">
                Cada intervención documenta el diagnóstico en banco ESD y la entrega verificada QA. Desliza el comparador para explorar cómo revisas la evidencia visual de tu equipo antes de recogerlo.
              </p>
              <div className="pt-2 flex flex-wrap gap-2">
                <span className="rounded-lg border border-border bg-card px-3 py-1.5 font-mono text-[11px] font-semibold text-foreground">
                  Fotos en cotización
                </span>
                <span className="rounded-lg border border-border bg-card px-3 py-1.5 font-mono text-[11px] font-semibold text-foreground">
                  Acta de recepción digital
                </span>
                <span className="rounded-lg border border-border bg-card px-3 py-1.5 font-mono text-[11px] font-semibold text-foreground">
                  PIN de entrega segura
                </span>
              </div>
            </div>
            <div className="lg:col-span-7">
              <BeforeAfterCard
                beforeSrc="/images/nosotros/tecnico_reparando.png"
                afterSrc="/images/nosotros/cliente_satisfecho.png"
                beforeAlt="Diagnóstico electrónico en banco ESD LinkFix"
                afterAlt="Equipo calibrado y entregado con garantía digital"
                beforeLabel="En Diagnóstico"
                afterLabel="Entrega QA"
                caption="Arrastra el controlador o usa las flechas del teclado para comparar etapas."
                defaultPosition={48}
              />
            </div>
          </div>
        </section>

        {/* PROCESO EN 3 PASOS */}
        <section id="proceso" className="py-24 px-6 bg-card border-t border-border">
          <div className="max-w-7xl mx-auto">
            <div className="max-w-2xl mb-14">
              <p className="font-mono text-xs font-semibold uppercase tracking-[0.16em] text-primary mb-3">
                Flujo de trabajo
              </p>
              <h2 className="text-3xl md:text-4xl font-bold tracking-tight text-foreground">
                Tres pasos para recuperar tu equipo sin fricciones.
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {WORKFLOW_STEPS.map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.step}
                    className="rounded-2xl border border-border bg-background p-7 flex flex-col justify-between gap-6 hover:border-primary/40 hover:-translate-y-0.5 transition-all"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex size-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
                        <Icon className="w-5 h-5" aria-hidden="true" />
                      </div>
                      <span className="font-mono text-xs font-bold text-muted-foreground">
                        PASO {item.step}
                      </span>
                    </div>
                    <div>
                      <h3 className="text-lg font-semibold text-foreground mb-2">
                        {item.title}
                      </h3>
                      <p className="text-sm leading-relaxed text-muted-foreground">
                        {item.description}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* CARRUSEL DE RESEÑAS VERIFICADAS (21st.dev pattern) */}
        <ReviewsCarouselSection />

        {/* COMPROMISO Y AFILIACIÓN DE TALLERES */}
        <section
          id="garantia"
          className="py-24 px-6 bg-secondary/55 border-t border-border text-foreground transition-colors duration-300"
        >
          <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            <div className="lg:col-span-6 relative aspect-[4/3] rounded-2xl overflow-hidden border border-border bg-card shadow-xl group">
              <Image
                src="/images/nosotros/cliente_satisfecho.png"
                alt="Cliente recibiendo su laptop reparada en centro LinkFix"
                fill
                sizes="(max-width: 1024px) 100vw, 50vw"
                className="object-cover transition-transform duration-500 group-hover:scale-[1.02]"
              />
            </div>

            <div className="lg:col-span-6 space-y-6">
              <p className="font-mono text-xs font-semibold uppercase tracking-[0.16em] text-primary">
                Estándar LinkFix
              </p>
              <h2 className="text-3xl md:text-4xl font-bold tracking-tight leading-tight text-foreground">
                Transparencia técnica para clientes. Orden operativo para talleres.
              </h2>
              <p className="text-muted-foreground text-base leading-relaxed">
                Cada diagnóstico, refacción y cambio de estado queda asentado en el expediente digital de tu equipo. Ya sea que busques reparar tu computadora o digitalizar tu propio taller, LinkFix centraliza todo en un solo entorno.
              </p>

              <div className="flex flex-wrap gap-3 pt-2">
                <Link
                  href="/login"
                  className="inline-flex items-center justify-center h-11 px-6 rounded-xl bg-primary text-primary-foreground font-semibold text-sm hover:bg-primary/90 shadow-xs transition-colors gap-2"
                >
                  Acceder al portal
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Link>
                <Link
                  href="/register?rol=taller"
                  className="inline-flex items-center justify-center h-11 px-5 rounded-xl border border-border bg-card text-foreground font-semibold text-sm hover:bg-muted transition-colors gap-2"
                >
                  <Store className="w-4 h-4 text-primary" aria-hidden="true" />
                  Afiliar mi taller
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-border bg-sidebar py-10 px-4 sm:px-6 pb-[max(2.5rem,env(safe-area-inset-bottom))] transition-colors duration-300">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-muted-foreground">
          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
            <span className="font-bold text-foreground">LINKFIX</span>
            <span>·</span>
            <span>Red de Servicio Técnico Certificado · Villahermosa, Tab.</span>
            <span className="hidden md:inline">·</span>
            <span className="hidden md:inline">Lun–Sáb 9:00–19:00 · Garantía 90 días</span>
          </div>
          <div className="flex items-center gap-5 font-medium">
            <Link href="/login" className="hover:text-foreground transition-colors">
              Acceso
            </Link>
            <Link href="/register" className="hover:text-foreground transition-colors">
              Registro
            </Link>
            <Link href="/register?rol=taller" className="hover:text-foreground transition-colors">
              Talleres
            </Link>
          </div>
        </div>
      </footer>
      </div>
    </div>
  );
}
