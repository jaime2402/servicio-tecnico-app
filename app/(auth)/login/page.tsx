"use client";

import { useState, useSyncExternalStore } from "react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  QrCode,
  ShieldCheck,
  Star,
  Store,
  User,
  Wrench,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { cn } from "@/lib/utils";

const DEMO_ACCOUNTS = [
  {
    id: "admin",
    label: "Admin HQ",
    hint: "Despacho, MRR y soporte",
    email: "admin@linkfix.com",
    password: "123456",
    icon: ShieldCheck,
  },
  {
    id: "taller",
    label: "Taller",
    hint: "Anuncios, agenda y stock",
    email: "taller@linkfix.com",
    password: "123456",
    icon: Store,
  },
  {
    id: "tecnico",
    label: "Técnico",
    hint: "Ruta, banco y comisiones",
    email: "tecnico@linkfix.com",
    password: "123456",
    icon: Wrench,
  },
  {
    id: "cliente",
    label: "Cliente",
    hint: "Promos, órdenes y QR",
    email: "cliente@linkfix.com",
    password: "123456",
    icon: User,
  },
] as const;

type ShowcasePerspective = "CLIENTE" | "TECNICO" | "TALLER";

const SHOWCASE_SLIDES: Record<
  ShowcasePerspective,
  {
    tab: string;
    image: string;
    imageAlt: string;
    eyebrow: string;
    title: string;
    subtitle: string;
    cardTag: string;
    cardTitle: string;
    cardSub: string;
    cardStatus: string;
    cardMeta: string;
  }
> = {
  CLIENTE: {
    tab: "Clientes",
    image: "/images/nosotros/cliente_satisfecho.png",
    imageAlt: "Atención en mostrador de un centro de servicio técnico LinkFix",
    eyebrow: "Seguimiento auditable",
    title: "Cada reparación documentada de principio a fin.",
    subtitle:
      "Aprueba presupuestos desglosados antes de reparar, chatea directo con tu especialista y conserva tu garantía digital de 90 días con código QR.",
    cardTag: "ORDEN #101 · EN BANCO",
    cardTitle: "Dell Latitude 5420 · Flex eDP + Pasta MX-6",
    cardSub: "TechFix Villahermosa · Diagnóstico verificado",
    cardStatus: "Garantía 90 días",
    cardMeta: "PIN de entrega activo · QR certificado",
  },
  TECNICO: {
    tab: "Técnicos",
    image: "/images/nosotros/tecnico_reparando.png",
    imageAlt: "Especialista técnico trabajando en laboratorio con equipo electrónico",
    eyebrow: "Operación en laboratorio y campo",
    title: "Tu banco de trabajo, agenda y refacciones en un solo lugar.",
    subtitle:
      "Toma órdenes de la cola de tu sucursal, registra evidencias con cronómetro de banco, valida el PIN presencial y consulta tus comisiones al día.",
    cardTag: "RUTA ACTIVA · 3 ÓRDENES",
    cardTitle: "Agenda sincronizada + Stock de sucursal",
    cardSub: "Luis Hernández · Especialista Microsoldadura",
    cardStatus: "4.9 ★ · Bono 35%",
    cardMeta: "Validación GPS y piezas en tiempo real",
  },
  TALLER: {
    tab: "Talleres",
    image: "/images/nosotros/cliente_satisfecho.png",
    imageAlt: "Mostrador y operación comercial de taller afiliado a LinkFix",
    eyebrow: "Crecimiento y control multi-técnico",
    title: "Digitaliza tu sucursal y atrae clientes verificados.",
    subtitle:
      "Gestiona técnicos por código de invitación, controla tu inventario SKU, publica promociones en el portal cliente y monitorea tu reputación real.",
    cardTag: "TALLER PARTNER · KYB OK",
    cardTitle: "TechFix Villahermosa · Escaparate Activo",
    cardSub: "Calendario consolidado · 2 especialistas en turno",
    cardStatus: "+38% solicitudes",
    cardMeta: "Suscripción Partner · Prioridad en mapa",
  },
};

export default function LoginPage() {
  const router = useRouter();
  const searchStr = useSyncExternalStore(
    () => () => {},
    () => window.location.search,
    () => ""
  );
  const urlParams = new URLSearchParams(searchStr);
  const registered = urlParams.get("registered") === "true";
  const tallerCreado = urlParams.get("taller_creado") === "true";
  const rawCb = urlParams.get("callbackUrl");
  const callbackUrl =
    rawCb && rawCb.startsWith("/") && !rawCb.startsWith("//") && !rawCb.startsWith("/login")
      ? rawCb
      : null;
  const demoAcc = DEMO_ACCOUNTS.find((acc) => acc.id === urlParams.get("demo"));

  const [emailInput, setEmailInput] = useState<string | null>(null);
  const [passwordInput, setPasswordInput] = useState<string | null>(null);
  const email = emailInput ?? demoAcc?.email ?? "";
  const password = passwordInput ?? demoAcc?.password ?? "";
  const setEmail = (val: string) => setEmailInput(val);
  const setPassword = (val: string) => setPasswordInput(val);

  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [loadingTarget, setLoadingTarget] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [perspective, setPerspective] = useState<ShowcasePerspective>("CLIENTE");

  const performSignIn = async (
    targetEmail: string,
    targetPassword: string,
    sourceId = "form"
  ) => {
    setError("");
    setLoading(true);
    setLoadingTarget(sourceId);

    try {
      const result = await signIn("credentials", {
        email: targetEmail,
        password: targetPassword,
        redirect: false,
      });

      if (result?.error) {
        setError("Credenciales incorrectas. Verifica tu correo y contraseña.");
        setLoading(false);
        setLoadingTarget(null);
        return;
      }

      const res = await fetch("/api/auth/session");
      const session = await res.json();
      const role = session?.user?.role;

      if (callbackUrl) {
        router.push(callbackUrl);
      } else if (role === "ADMIN") {
        router.push("/admin");
      } else if (role === "TALLER") {
        router.push("/taller/anuncios");
      } else if (role === "TECNICO") {
        router.push("/tecnico");
      } else {
        router.push("/cliente/anuncios");
      }

      router.refresh();
    } catch {
      setError("Error de conexión con el servidor.");
      setLoading(false);
      setLoadingTarget(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    await performSignIn(email, password, "form");
  };

  const handleQuickDemo = async (acc: (typeof DEMO_ACCOUNTS)[number]) => {
    setEmail(acc.email);
    setPassword(acc.password);
    await performSignIn(acc.email, acc.password, acc.id);
  };

  const slide = SHOWCASE_SLIDES[perspective];

  return (
    <div className="min-h-dvh lg:h-dvh lg:max-h-dvh lg:overflow-hidden bg-background text-foreground flex flex-col lg:flex-row transition-colors duration-300">
      {/* COLUMNA IZQUIERDA: FORMULARIO EDITORIAL LIMPIO */}
      <div
        data-scroll-root="true"
        className="w-full lg:w-[48%] xl:w-[46%] lg:h-full lg:overflow-y-auto flex flex-col justify-between px-5 py-5 sm:px-10 sm:py-8 lg:px-12 relative z-10"
      >
        {/* Topbar sutil */}
        <header className="flex items-center justify-between gap-4">
          <Link
            href="/nosotros"
            className="inline-flex items-center gap-2 text-xs font-semibold text-muted-foreground hover:text-foreground transition-colors"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            Volver al inicio
          </Link>
          <ThemeToggle />
        </header>

        {/* Bloque central de acceso */}
        <main className="w-full max-w-[420px] mx-auto my-auto py-8 sm:py-10 space-y-6">
          {/* Marca + título */}
          <div className="space-y-3">
            <Link href="/nosotros" className="inline-flex items-center gap-2.5 group">
              <span className="flex size-9 items-center justify-center rounded-xl bg-primary text-primary-foreground font-bold text-sm shadow-xs transition-transform group-hover:scale-105">
                LF
              </span>
              <div className="leading-none">
                <span className="block text-xl font-bold tracking-tight text-foreground">
                  LINK<span className="text-primary">FIX</span>
                </span>
                <span className="block font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground mt-0.5">
                  Red de Servicio Técnico
                </span>
              </div>
            </Link>

            <div className="space-y-1 pt-1">
              <h1 className="text-2xl sm:text-[28px] font-bold tracking-tight text-foreground leading-tight">
                Bienvenido de vuelta
              </h1>
              <p className="text-sm text-muted-foreground">
                Ingresa con tu cuenta de cliente, especialista técnico, taller o administración.
              </p>
            </div>
          </div>

          {/* Alertas de estado */}
          {registered && (
            <div className="flex items-center gap-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-emerald-700 dark:text-emerald-300 text-xs font-medium">
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Cuenta creada con éxito. Ya puedes iniciar sesión.</span>
            </div>
          )}

          {tallerCreado && (
            <div className="flex items-center gap-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-emerald-700 dark:text-emerald-300 text-xs font-medium">
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Sucursal registrada correctamente. Inicia sesión con tus credenciales.</span>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-xs font-medium text-destructive"
            >
              {error}
            </div>
          )}

          {/* Formulario principal primero */}
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="login-email"
                className="text-xs font-semibold text-foreground"
              >
                Correo electrónico
              </label>
              <div className="relative">
                <Mail
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="login-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="tu.correo@linkfix.com"
                  className="w-full h-11 rounded-xl border border-input bg-card pl-10 pr-4 text-sm text-foreground placeholder:text-muted-foreground outline-none transition-all focus:border-primary focus:ring-3 focus:ring-primary/15"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="login-password"
                  className="text-xs font-semibold text-foreground"
                >
                  Contraseña
                </label>
                <Link
                  href="/forgot-password"
                  className="text-xs font-medium text-primary hover:underline underline-offset-4"
                >
                  ¿La olvidaste?
                </Link>
              </div>
              <div className="relative">
                <Lock
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="login-password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Ingresa tu contraseña"
                  className="w-full h-11 rounded-xl border border-input bg-card pl-10 pr-11 text-sm text-foreground placeholder:text-muted-foreground outline-none transition-all focus:border-primary focus:ring-3 focus:ring-primary/15"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 inline-flex items-center justify-center size-8 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted/70 transition-colors cursor-pointer"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            <Button
              type="submit"
              disabled={loading}
              className="w-full h-11 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground font-semibold text-sm shadow-xs transition-all cursor-pointer"
            >
              {loading && loadingTarget === "form" ? (
                <span className="flex items-center justify-center gap-2">
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Verificando acceso...
                </span>
              ) : (
                <span className="flex items-center justify-center gap-2">
                  Iniciar sesión
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </span>
              )}
            </Button>
          </form>

          {/* Divisor limpio hacia acceso demo */}
          <div className="relative py-1">
            <div className="absolute inset-0 flex items-center" aria-hidden="true">
              <div className="w-full border-t border-border" />
            </div>
            <div className="relative flex justify-center">
              <span className="bg-background px-3 font-mono text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
                O explora con 1 clic (Demo)
              </span>
            </div>
          </div>

          {/* Tarjetas limpias de acceso demo por rol */}
          <div className="space-y-2">
            <div className="grid grid-cols-2 gap-2">
              {DEMO_ACCOUNTS.map((acc) => {
                const Icon = acc.icon;
                const isThisLoading = loading && loadingTarget === acc.id;
                return (
                  <button
                    key={acc.id}
                    type="button"
                    disabled={loading}
                    onClick={() => handleQuickDemo(acc)}
                    className="group flex items-center gap-2.5 rounded-xl border border-border bg-card hover:border-primary/45 hover:bg-muted/40 px-3 py-2.5 text-left transition-all cursor-pointer disabled:opacity-50"
                  >
                    <span className="size-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0 transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                      {isThisLoading ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                      ) : (
                        <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                    </span>
                    <span className="min-w-0">
                      <span className="block text-xs font-bold text-foreground leading-tight">
                        {acc.label}
                      </span>
                      <span className="block text-[10.5px] text-muted-foreground truncate mt-0.5">
                        {acc.hint}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              disabled={loading}
              onClick={() => {
                setEmail("miguel@linkfix.com");
                setPassword("123456");
                void performSignIn("miguel@linkfix.com", "123456", "miguel");
              }}
              className="w-full flex items-center justify-between gap-2 rounded-xl border border-border/80 bg-muted/35 hover:bg-muted/70 px-3.5 py-2 text-xs text-muted-foreground hover:text-foreground transition-colors cursor-pointer disabled:opacity-50"
            >
              <span className="inline-flex items-center gap-2 truncate">
                <Clock className="w-3.5 h-3.5 text-amber-500 shrink-0" aria-hidden="true" />
                <span className="truncate">
                  Probar flujo de <strong className="font-semibold text-foreground">técnico en espera</strong> (Miguel V.)
                </span>
              </span>
              {loading && loadingTarget === "miguel" ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-primary shrink-0" />
              ) : (
                <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              )}
            </button>
          </div>
        </main>

        {/* Footer equilibrado */}
        <footer className="pt-4 border-t border-border/70 flex flex-wrap items-center justify-between gap-3 text-xs text-muted-foreground">
          <span>
            ¿Nuevo en LinkFix?{" "}
            <Link
              href="/register"
              className="font-semibold text-foreground hover:text-primary underline-offset-4 hover:underline"
            >
              Crear cuenta
            </Link>
          </span>
          <Link
            href="/register?rol=taller"
            className="inline-flex items-center gap-1.5 font-semibold text-primary hover:underline underline-offset-4"
          >
            <Store className="w-3.5 h-3.5" aria-hidden="true" />
            Crear cuenta de taller
          </Link>
        </footer>
      </div>

      {/* COLUMNA DERECHA: SHOWCASE EDITORIAL CON FOTOGRAFÍA REAL + PRODUCT UI */}
      <div className="hidden lg:flex lg:w-[52%] xl:w-[54%] h-full p-3.5 xl:p-4">
        <div className="relative w-full h-full rounded-3xl overflow-hidden border border-border/80 bg-zinc-950 shadow-sm flex flex-col justify-between p-8 xl:p-10 text-white">
          {/* Fotografía real con crossfade suave */}
          <AnimatePresence mode="wait">
            <motion.div
              key={slide.image}
              initial={{ opacity: 0.25, scale: 1.03 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0.25 }}
              transition={{ duration: 0.45, ease: "easeOut" }}
              className="absolute inset-0"
            >
              <Image
                src={slide.image}
                alt={slide.imageAlt}
                fill
                sizes="(max-width: 1024px) 100vw, 54vw"
                className="object-cover object-center"
                priority
              />
            </motion.div>
          </AnimatePresence>

          {/* Veladura editorial limpia (neutra, sin tonos morados) */}
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-black/92 via-black/48 to-black/35"
          />

          {/* Fila superior: estado de red + selector de perspectiva */}
          <div className="relative z-10 flex items-center justify-between gap-3">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-black/45 backdrop-blur-md px-3 py-1.5 text-[11px] font-medium text-white/90">
              <span className="size-2 rounded-full bg-emerald-400" aria-hidden="true" />
              Red verificada · Villahermosa, Tab.
            </div>

            <div
              role="tablist"
              aria-label="Explorar experiencia por rol"
              className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-black/45 backdrop-blur-md p-1"
            >
              {(["CLIENTE", "TECNICO", "TALLER"] as const).map((key) => {
                const active = perspective === key;
                return (
                  <button
                    key={key}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setPerspective(key)}
                    className={cn(
                      "relative px-3 py-1 rounded-full text-[11px] font-semibold transition-colors cursor-pointer",
                      active ? "text-zinc-950" : "text-white/75 hover:text-white"
                    )}
                  >
                    {active && (
                      <motion.span
                        layoutId="login-showcase-pill"
                        transition={{ type: "spring", stiffness: 420, damping: 34 }}
                        aria-hidden="true"
                        className="absolute inset-0 rounded-full bg-white"
                      />
                    )}
                    <span className="relative z-10">{SHOWCASE_SLIDES[key].tab}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Bloque inferior: Tarjeta viva del producto + Copy editorial + 3 métricas */}
          <div className="relative z-10 space-y-6 max-w-xl">
            <AnimatePresence mode="wait">
              <motion.div
                key={perspective}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.25 }}
                className="space-y-5"
              >
                {/* Mini tarjeta real del producto */}
                <div className="rounded-2xl border border-white/15 bg-black/55 backdrop-blur-xl p-4 space-y-3 shadow-xl">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-white/75">
                      <QrCode className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                      {slide.cardTag}
                    </span>
                    <span className="rounded-full bg-emerald-500/20 border border-emerald-400/30 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-emerald-300">
                      {slide.cardStatus}
                    </span>
                  </div>
                  <div className="space-y-0.5">
                    <p className="text-sm font-bold text-white leading-snug">
                      {slide.cardTitle}
                    </p>
                    <p className="text-xs text-white/70">{slide.cardSub}</p>
                  </div>
                  <div className="pt-2 border-t border-white/10 flex items-center justify-between text-[11px] text-white/75">
                    <span>{slide.cardMeta}</span>
                    <span className="inline-flex items-center gap-1 font-mono text-amber-300">
                      <Star className="w-3 h-3 fill-amber-300" aria-hidden="true" />
                      4.9
                    </span>
                  </div>
                </div>

                {/* Copy editorial */}
                <div className="space-y-2">
                  <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-white/70">
                    {slide.eyebrow}
                  </p>
                  <h2 className="text-3xl xl:text-[34px] font-bold tracking-tight leading-[1.12] text-white">
                    {slide.title}
                  </h2>
                  <p className="text-sm text-white/75 leading-relaxed">
                    {slide.subtitle}
                  </p>
                </div>
              </motion.div>
            </AnimatePresence>

            {/* Métricas de confianza limpias */}
            <div className="grid grid-cols-3 gap-4 pt-5 border-t border-white/15">
              <div>
                <p className="font-mono text-lg font-bold text-white tabular-nums">90 días</p>
                <p className="text-[11px] text-white/65">Garantía con sello QR</p>
              </div>
              <div>
                <p className="font-mono text-lg font-bold text-white tabular-nums">4.9 ★</p>
                <p className="text-[11px] text-white/65">Talleres auditados KYB</p>
              </div>
              <div>
                <p className="font-mono text-lg font-bold text-white tabular-nums">100%</p>
                <p className="text-[11px] text-white/65">Cotización previa</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
