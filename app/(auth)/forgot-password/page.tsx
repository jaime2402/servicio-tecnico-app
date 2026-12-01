"use client";

import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { OtpPinInput } from "@/components/ui/otp-pin-input";
import {
  Mail,
  Lock,
  ArrowRight,
  Loader2,
  CheckCircle2,
  Eye,
  EyeOff,
  ArrowLeft,
  KeyRound,
  ShieldAlert,
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
  actualizarContrasenaPorEmail,
  buscarUsuarioPorEmail,
  verificarOtpPorEmail,
} from "./actions";

const STEPS = [
  { id: 1, label: "Correo" },
  { id: 2, label: "Verificación" },
  { id: 3, label: "Nueva clave" },
];

export default function ForgotPasswordPage() {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [userOtp, setUserOtp] = useState("");
  const [resetToken, setResetToken] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const redirectTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (redirectTimerRef.current) {
        window.clearTimeout(redirectTimerRef.current);
      }
    };
  }, []);

  const handleRequestOtp = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const res = await buscarUsuarioPorEmail(email.toLowerCase().trim());
      if (res.exists) {
        setOtp(res.demoOtp || "");
        setUserOtp("");
        setResetToken("");
        setStep(2);
      } else {
        setError("El correo electrónico ingresado no pertenece a ninguna cuenta registrada.");
      }
    } catch {
      setError("Ocurrió un error al verificar tu cuenta.");
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await verificarOtpPorEmail(email, userOtp);
      if (res.valid && res.resetToken) {
        setResetToken(res.resetToken);
        setStep(3);
      } else {
        setError(res.error || "Código de seguridad incorrecto.");
      }
    } catch {
      setError("No fue posible validar el código.");
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    if (newPassword.length < 6) {
      setError("La contraseña debe tener al menos 6 caracteres.");
      setLoading(false);
      return;
    }

    if (newPassword !== confirmPassword) {
      setError("Las contraseñas no coinciden.");
      setLoading(false);
      return;
    }

    try {
      const result = await actualizarContrasenaPorEmail(
        email.toLowerCase().trim(),
        resetToken,
        newPassword
      );
      if (result.ok) {
        setStep(4);
        redirectTimerRef.current = window.setTimeout(() => {
          router.push("/login");
        }, 2600);
      } else {
        setError(result.error || "No se pudo restablecer la contraseña.");
      }
    } catch {
      setError("Ocurrió un error al actualizar tu contraseña.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="h-dvh max-h-dvh overflow-hidden overscroll-none bg-background text-foreground flex transition-colors duration-300">
      {/* PANEL IZQUIERDO */}
      <div
        data-scroll-root="true"
        className="w-full lg:w-[46%] h-full overflow-y-auto overflow-x-hidden overscroll-y-none flex flex-col justify-between p-5 sm:p-10 md:p-12 bg-card lg:border-r border-border relative z-10"
      >
        {/* Cabecera */}
        <div className="flex items-center justify-between gap-4">
          <Link
            href="/login"
            className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground hover:text-primary transition-colors"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            Volver al Login
          </Link>
          <ThemeToggle />
        </div>

        {/* Contenido central */}
        <div className="max-w-md w-full mx-auto my-auto py-8 space-y-6">
          <div className="space-y-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/25 bg-primary/10 px-3 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-primary">
              <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
              Seguridad LinkFix
            </span>
            <h1 className="text-2xl font-bold tracking-tight text-foreground">
              Recuperar acceso a tu cuenta
            </h1>
            <p className="text-sm text-muted-foreground">
              {step === 1 && "Ingresa el correo asociado a tu cuenta para generar un código de verificación."}
              {step === 2 && "Valida tu identidad ingresando el código temporal generado para tu sesión."}
              {step === 3 && "Establece una nueva contraseña segura de al menos 6 caracteres."}
              {step === 4 && "Tu credencial ha sido actualizada correctamente."}
            </p>
          </div>

          {/* Indicador de pasos */}
          {step < 4 && (
            <div className="grid grid-cols-3 gap-2">
              {STEPS.map((s) => {
                const active = step === s.id;
                const completed = step > s.id;
                return (
                  <div
                    key={s.id}
                    className={cn(
                      "rounded-xl border px-3 py-2 flex items-center gap-2 text-xs font-semibold transition-colors",
                      active
                        ? "border-primary/40 bg-primary/8 text-primary"
                        : completed
                        ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                        : "border-border bg-muted/30 text-muted-foreground"
                    )}
                  >
                    <span className="font-mono text-[11px] tabular-nums">{s.id}.</span>
                    <span className="truncate">{s.label}</span>
                  </div>
                );
              })}
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm font-medium text-destructive"
            >
              <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          {/* PASO 1 */}
          {step === 1 && (
            <form onSubmit={handleRequestOtp} className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="fp-email" className="text-xs font-semibold text-foreground">
                  Correo electrónico registrado
                </label>
                <div className="relative">
                  <Mail
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground"
                    aria-hidden="true"
                  />
                  <input
                    id="fp-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="cliente@linkfix.com"
                    className="w-full h-11 rounded-xl border border-input bg-background pl-10 pr-4 text-sm text-foreground placeholder:text-muted-foreground outline-none transition-all focus:border-primary focus:ring-3 focus:ring-primary/15"
                  />
                </div>
              </div>

              <Button
                type="submit"
                disabled={loading}
                className="w-full h-11 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground font-semibold text-sm shadow-xs cursor-pointer"
              >
                {loading ? (
                  <span className="flex items-center justify-center gap-2">
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    Verificando correo...
                  </span>
                ) : (
                  <span className="flex items-center justify-center gap-2">
                    Continuar
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </span>
                )}
              </Button>
            </form>
          )}

          {/* PASO 2 */}
          {step === 2 && (
            <form onSubmit={handleVerifyOtp} className="space-y-4">
              {otp && (
                <div className="rounded-xl border border-primary/25 bg-primary/5 p-4 text-center space-y-1.5">
                  <p className="font-mono text-[10px] font-semibold uppercase tracking-widest text-primary">
                    Código OTP de verificación (entorno demo)
                  </p>
                  <p className="font-mono text-2xl font-bold tracking-[0.25em] text-foreground tabular-nums">
                    {otp}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Ingresa estos 6 dígitos abajo para continuar.
                  </p>
                  <button
                    type="button"
                    onClick={() => setUserOtp(otp)}
                    className="inline-flex items-center h-8 px-3 rounded-lg bg-primary/12 hover:bg-primary/20 text-xs font-semibold text-primary transition-colors cursor-pointer"
                  >
                    Autocompletar código demo
                  </button>
                </div>
              )}

              <div className="space-y-2.5">
                <label
                  htmlFor="fp-otp-0"
                  className="block text-center text-xs font-semibold text-foreground"
                >
                  Código de 6 dígitos
                </label>
                <OtpPinInput
                  idPrefix="fp-otp"
                  length={6}
                  value={userOtp}
                  onChange={(val) => {
                    setError("");
                    setUserOtp(val);
                  }}
                  status={
                    error
                      ? "error"
                      : userOtp.length === 6 && Boolean(otp) && userOtp === otp
                        ? "success"
                        : "idle"
                  }
                  ariaLabel="Código OTP de 6 dígitos"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setStep(1)}
                  className="h-11 rounded-xl border-border text-foreground font-semibold text-xs cursor-pointer"
                >
                  Cambiar correo
                </Button>
                <Button
                  type="submit"
                  className="h-11 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground font-semibold text-xs cursor-pointer"
                >
                  Verificar código
                </Button>
              </div>
            </form>
          )}

          {/* PASO 3 */}
          {step === 3 && (
            <form onSubmit={handleResetPassword} className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="fp-pass" className="text-xs font-semibold text-foreground">
                  Nueva contraseña
                </label>
                <div className="relative">
                  <Lock
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground"
                    aria-hidden="true"
                  />
                  <input
                    id="fp-pass"
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    minLength={6}
                    required
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Mínimo 6 caracteres"
                    className="w-full h-11 rounded-xl border border-input bg-background pl-10 pr-12 text-sm text-foreground placeholder:text-muted-foreground outline-none transition-all focus:border-primary focus:ring-3 focus:ring-primary/15"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
                    className="absolute right-1 top-1/2 -translate-y-1/2 inline-flex items-center justify-center size-10 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors cursor-pointer"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="fp-confirm" className="text-xs font-semibold text-foreground">
                  Confirmar contraseña
                </label>
                <div className="relative">
                  <Lock
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground"
                    aria-hidden="true"
                  />
                  <input
                    id="fp-confirm"
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    minLength={6}
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Repite la nueva contraseña"
                    className="w-full h-11 rounded-xl border border-input bg-background pl-10 pr-4 text-sm text-foreground placeholder:text-muted-foreground outline-none transition-all focus:border-primary focus:ring-3 focus:ring-primary/15"
                  />
                </div>
              </div>

              <Button
                type="submit"
                disabled={loading}
                className="w-full h-11 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground font-semibold text-sm shadow-xs cursor-pointer"
              >
                {loading ? (
                  <span className="flex items-center justify-center gap-2">
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    Actualizando acceso...
                  </span>
                ) : (
                  <span className="flex items-center justify-center gap-2">
                    Guardar nueva contraseña
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </span>
                )}
              </Button>
            </form>
          )}

          {/* PASO 4 */}
          {step === 4 && (
            <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-6 text-center space-y-3">
              <div className="mx-auto size-12 rounded-2xl bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <h2 className="text-lg font-bold text-foreground">Contraseña actualizada</h2>
              <p className="text-xs text-muted-foreground">
                Tus credenciales se actualizaron correctamente. Redirigiendo al inicio de sesión...
              </p>
              <div className="flex flex-col items-center gap-2 pt-1">
                <div className="inline-flex items-center gap-2 text-xs font-semibold text-primary">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                  Redirigiendo...
                </div>
                <Button asChild size="sm" variant="outline" className="h-9 rounded-xl text-xs">
                  <Link href="/login">Ir a iniciar sesión ahora</Link>
                </Button>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="text-center pt-4 border-t border-border">
          <p className="text-xs text-muted-foreground">
            ¿Recordaste tu contraseña?{" "}
            <Link
              href="/login"
              className="font-semibold text-primary hover:underline underline-offset-4"
            >
              Inicia sesión aquí
            </Link>
          </p>
        </div>
      </div>

      {/* PANEL DERECHO */}
      <div className="hidden lg:flex lg:w-[54%] h-full p-3.5 xl:p-4 bg-background">
        <div className="relative w-full h-full rounded-3xl overflow-hidden border border-border/80 bg-zinc-950 shadow-sm">
          <Image
            src="/images/nosotros/tecnico_reparando.png"
            alt="Laboratorio y seguridad de cuentas LinkFix"
            fill
            sizes="(max-width: 1024px) 100vw, 54vw"
            className="object-cover object-center"
            priority
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/45 to-black/25" />
          <div className="absolute bottom-12 left-10 right-10 space-y-3 text-white max-w-lg z-10">
            <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-white/75">
              Protección de cuentas LinkFix
            </p>
            <h2 className="text-3xl font-bold leading-tight tracking-tight">
              Acceso resguardado con verificación en dos pasos.
            </h2>
            <p className="text-white/75 text-sm leading-relaxed">
              Recupera el acceso a tu historial de reparaciones, garantías digitales y mensajes con técnicos en cuestión de segundos.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
