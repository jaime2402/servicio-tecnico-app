"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import dynamic from "next/dynamic";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  Clock,
  Copy,
  Crosshair,
  Eye,
  EyeOff,
  FileCheck2,
  FileText,
  Loader2,
  Lock,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  Store,
  Ticket,
  Truck,
  Upload,
  User,
  Wrench,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { cn } from "@/lib/utils";

const MapaSelector = dynamic(() => import("@/components/ui/MapaSelector"), {
  ssr: false,
  loading: () => (
    <div className="h-full w-full bg-muted/40 animate-pulse flex flex-col items-center justify-center gap-2">
      <MapPin className="w-5 h-5 text-primary" aria-hidden="true" />
      <p className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
        Cargando mapa interactivo...
      </p>
    </div>
  ),
});

interface TallerSummary {
  id_taller: number;
  razon_social: string;
  direcciones?: { calle_numero?: string } | null;
}

type RegisterRole = "CLIENTE" | "TECNICO" | "TALLER";

const ROLE_CARDS: {
  id: RegisterRole;
  label: string;
  short: string;
  icon: typeof User;
}[] = [
  { id: "CLIENTE", label: "Cliente", short: "Reparar equipos", icon: User },
  { id: "TECNICO", label: "Técnico", short: "Trabajar en taller", icon: Wrench },
  { id: "TALLER", label: "Taller", short: "Afiliar mi local", icon: Store },
];

export default function RegisterPage() {
  const router = useRouter();
  const searchStr = useSyncExternalStore(
    () => () => {},
    () => window.location.search,
    () => ""
  );
  const initialRoleParam = new URLSearchParams(searchStr).get("rol")?.toUpperCase();
  const urlRole: RegisterRole =
    initialRoleParam === "TALLER"
      ? "TALLER"
      : initialRoleParam === "TECNICO"
        ? "TECNICO"
        : "CLIENTE";

  const isDesktop = useSyncExternalStore(
    (onStoreChange) => {
      if (typeof window === "undefined") return () => {};
      const mq = window.matchMedia("(min-width: 1024px)");
      mq.addEventListener("change", onStoreChange);
      return () => mq.removeEventListener("change", onStoreChange);
    },
    () => window.matchMedia("(min-width: 1024px)").matches,
    () => true
  );

  const [manualRole, setManualRole] = useState<RegisterRole | null>(null);
  const role: RegisterRole = manualRole ?? urlRole;

  // Estados compartidos
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  // Estados de Técnico
  const [linkMode, setLinkMode] = useState<"SOLICITUD" | "CODIGO">("SOLICITUD");
  const [talleres, setTalleres] = useState<TallerSummary[]>([]);
  const [selectedTallerId, setSelectedTallerId] = useState("");

  // Estados de Taller (cuenta dueño + ubicación GPS en 1 paso)
  const [coordenadasStr, setCoordenadasStr] = useState("");
  const [direccionAutomatica, setDireccionAutomatica] = useState("");
  const [servicioDomicilio, setServicioDomicilio] = useState(true);
  const [tipoPersona, setTipoPersona] = useState<"FISICA" | "MORAL">("FISICA");
  const [clabe, setClabe] = useState("");
  const [kybDocs, setKybDocs] = useState<{
    csf: { dataUrl: string; name: string } | null;
    ine: { dataUrl: string; name: string } | null;
    comprobante_domicilio: { dataUrl: string; name: string } | null;
    fachada: { dataUrl: string; name: string } | null;
  }>({
    csf: null,
    ine: null,
    comprobante_domicilio: null,
    fachada: null,
  });
  const [locating, setLocating] = useState(false);
  const [externalCoords, setExternalCoords] = useState<{ lat: number; lng: number } | null>(
    null
  );
  const [gpsAccuracy, setGpsAccuracy] = useState<number | null>(null);
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [enteringPortal, setEnteringPortal] = useState(false);
  const [createdTaller, setCreatedTaller] = useState<{
    razon_social: string;
    direccion: string;
    telefono: string;
    horario: string;
    servicio_domicilio: boolean;
    email_dueno: string;
    password_dueno: string;
    codigo_invitacion: string;
  } | null>(null);

  useEffect(() => {
    fetch("/api/talleres")
      .then((r) => (r.ok ? r.json() : []))
      .then((list: TallerSummary[]) => {
        if (Array.isArray(list) && list.length > 0) {
          setTalleres(list);
          setSelectedTallerId(String(list[0].id_taller));
        }
      })
      .catch(() => {});
  }, []);

  const handleSelectRole = (next: RegisterRole) => {
    setManualRole(next);
    setError("");
    setCreatedTaller(null);
  };

  const handleLocationSelect = (coords: string, address: string) => {
    setCoordenadasStr(coords);
    setDireccionAutomatica(address);
    setGpsAccuracy(null);
    setError("");
  };

  const handleUseMyLocation = () => {
    setError("");
    if (!navigator.geolocation) {
      setError("Tu navegador no soporta geolocalización. Busca tu calle en el mapa.");
      return;
    }
    setLocating(true);

    let bestPos: GeolocationPosition | null = null;
    let settled = false;
    let watchId: number | null = null;
    let stopTimer: number | null = null;

    const finalize = async (pos: GeolocationPosition | null, errMsg?: string) => {
      if (settled) return;
      settled = true;
      if (watchId !== null) navigator.geolocation.clearWatch(watchId);
      if (stopTimer !== null) window.clearTimeout(stopTimer);

      if (!pos) {
        setError(
          errMsg ||
            "No se pudo obtener tu ubicación. Usa el buscador de calle dentro del mapa o toca tu ubicación."
        );
        setLocating(false);
        return;
      }

      const lat = pos.coords.latitude;
      const lng = pos.coords.longitude;
      const acc = Number.isFinite(pos.coords.accuracy) ? pos.coords.accuracy : null;

      if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
        setError("Coordenadas GPS inválidas. Marca el punto directamente en el mapa.");
        setLocating(false);
        return;
      }

      setGpsAccuracy(acc);
      setExternalCoords({ lat, lng });
      setCoordenadasStr(`${lat.toFixed(5)},${lng.toFixed(5)}`);
      setDireccionAutomatica(`Punto GPS (${lat.toFixed(4)}, ${lng.toFixed(4)})`);

      try {
        const res = await fetch(
          `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&addressdetails=1`
        );
        if (res.ok) {
          const data = await res.json();
          if (data?.address) {
            const a = data.address;
            const calle = [a.road || a.pedestrian || a.street || a.building, a.house_number].filter(Boolean).join(" ");
            const colonia = a.suburb || a.neighbourhood || a.residential || a.quarter || "";
            const ciudad = a.city || a.town || a.municipality || a.county || "";
            const cp = a.postcode ? `CP ${a.postcode}` : "";
            const estado = a.state || "";

            const parts = [calle, colonia ? `Col. ${colonia}` : "", ciudad, cp, estado].filter(Boolean);
            if (parts.length > 0) {
              setDireccionAutomatica(parts.join(", "));
            } else if (data.display_name) {
              setDireccionAutomatica(data.display_name);
            }
          } else if (data?.display_name) {
            setDireccionAutomatica(data.display_name);
          }
        }
      } catch {
        // Conserva etiqueta GPS
      } finally {
        setLocating(false);
      }
    };

    // Intentar lectura rápida inmediata
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        bestPos = pos;
        if (pos.coords.accuracy <= 50) {
          void finalize(pos);
        }
      },
      () => {},
      { enableHighAccuracy: true, timeout: 4000, maximumAge: 0 }
    );

    // Refina la lectura con watchPosition
    watchId = navigator.geolocation.watchPosition(
      (pos) => {
        if (!bestPos || pos.coords.accuracy < bestPos.coords.accuracy) {
          bestPos = pos;
        }
        if (pos.coords.accuracy <= 40) {
          void finalize(pos);
        }
      },
      (err) => {
        if (bestPos) {
          void finalize(bestPos);
          return;
        }
        if (err.code === err.PERMISSION_DENIED) {
          void finalize(
            null,
            "Permiso de ubicación bloqueado. Por favor autoriza el acceso a la ubicación en tu navegador o selecciona tu local directamente en el mapa."
          );
        }
      },
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 0 }
    );

    stopTimer = window.setTimeout(() => {
      void finalize(bestPos);
    }, 4500);
  };

  const handleSubmitPersonal = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    const formData = new FormData(e.currentTarget);
    const data = Object.fromEntries(formData);

    const codigoInv = String(data.codigo_invitacion || "").trim();
    if (role === "TECNICO" && linkMode === "CODIGO" && !codigoInv) {
      setError("Ingresa el código de invitación proporcionado por tu taller.");
      setLoading(false);
      return;
    }

    try {
      const res = await fetch("/api/register", {
        method: "POST",
        body: JSON.stringify({
          nom_1: data.nom_1,
          nom_2: data.nom_2 || null,
          apellido_1: data.apellido_1,
          apellido_2: data.apellido_2 || null,
          email: data.email,
          telefono: data.telefono,
          password: data.password,
          role,
          ...(role === "TECNICO" && linkMode === "CODIGO"
            ? { codigo_invitacion: codigoInv }
            : {}),
          ...(role === "TECNICO" && linkMode === "SOLICITUD"
            ? {
                id_taller_solicitado: selectedTallerId || null,
                mensaje_solicitud: String(data.mensaje_solicitud || "").trim(),
              }
            : {}),
        }),
        headers: { "Content-Type": "application/json" },
      });

      if (res.ok) {
        router.push("/login?registered=true");
      } else {
        const errData = await res.json();
        setError(errData.error || "No se pudo completar el registro.");
      }
    } catch {
      setError("Error de conexión con el servidor.");
    } finally {
      setLoading(false);
    }
  };

  const handleKybFileChange = (
    key: "csf" | "ine" | "comprobante_domicilio" | "fachada",
    file: File | null
  ) => {
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      setError(`El archivo "${file.name}" supera el límite de 4 MB.`);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setKybDocs((prev) => ({
          ...prev,
          [key]: { dataUrl: reader.result as string, name: file.name },
        }));
        setError("");
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmitTaller = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError("");

    if (!coordenadasStr) {
      setError(
        "Falta marcar la ubicación de tu local en el mapa de la derecha (o usa el botón GPS)."
      );
      return;
    }

    if (
      !kybDocs.csf ||
      !kybDocs.ine ||
      !kybDocs.comprobante_domicilio ||
      !kybDocs.fachada
    ) {
      setError(
        "Sube los 4 documentos de verificación KYB (Constancia Fiscal SAT, INE, Comprobante de domicilio y Foto de fachada)."
      );
      return;
    }

    const cleanClabe = clabe.replace(/\D/g, "");
    if (cleanClabe && cleanClabe.length !== 18) {
      setError("La CLABE interbancaria debe tener 18 dígitos.");
      return;
    }

    setLoading(true);
    const formData = new FormData(e.currentTarget);
    const data = Object.fromEntries(formData);
    const [lat, lng] = coordenadasStr.split(",");

    const payload = {
      razon_social: String(data.razon_social || "").trim(),
      rfc: String(data.rfc || "").trim().toUpperCase(),
      direccion: String(data.direccion || "").trim(),
      telefono: String(data.telefono || "").trim(),
      horario: String(data.horario || "").trim() || "Lun–Sáb 09:00 – 19:00",
      servicio_domicilio: servicioDomicilio,
      latitud: parseFloat(lat),
      longitud: parseFloat(lng),
      nombre_dueno: String(data.nombre_dueno || "").trim(),
      email_dueno: String(data.email_dueno || "").trim().toLowerCase(),
      password_dueno: String(data.password_dueno || "").trim(),
      tipo_persona: tipoPersona,
      clabe: cleanClabe || undefined,
      kyb_docs: kybDocs,
    };

    try {
      const res = await fetch("/api/talleres", {
        method: "POST",
        body: JSON.stringify(payload),
        headers: { "Content-Type": "application/json" },
      });

      const result = await res.json().catch(() => ({}));
      if (res.ok) {
        setCreatedTaller({
          razon_social: payload.razon_social,
          direccion: payload.direccion,
          telefono: payload.telefono,
          horario: payload.horario,
          servicio_domicilio: payload.servicio_domicilio,
          email_dueno: payload.email_dueno,
          password_dueno: payload.password_dueno,
          codigo_invitacion: result.taller?.codigo_invitacion || "LFX-TAL-2026",
        });
      } else {
        setError(result.error || "No se pudo crear la cuenta de taller.");
      }
    } catch {
      setError("Error de conexión con el servidor.");
    } finally {
      setLoading(false);
    }
  };

  const handleEnterNewTallerPortal = async () => {
    if (!createdTaller) return;
    setEnteringPortal(true);
    try {
      const res = await signIn("credentials", {
        email: createdTaller.email_dueno,
        password: createdTaller.password_dueno,
        redirect: false,
      });
      if (!res?.error) {
        router.push("/taller/anuncios");
        router.refresh();
        return;
      }
    } catch {
      // Fallback al login
    }
    router.push("/login?taller_creado=true");
  };

  const inputCls =
    "w-full h-10 rounded-xl border border-input bg-card px-3.5 text-sm text-foreground placeholder:text-muted-foreground outline-none transition-all focus:border-primary focus:ring-3 focus:ring-primary/15";

  return (
    <div className="min-h-dvh lg:h-dvh lg:max-h-dvh lg:overflow-hidden bg-background text-foreground flex flex-col lg:flex-row transition-colors duration-300">
      {/* COLUMNA IZQUIERDA: FORMULARIO UNIFICADO DE 3 ROLES */}
      <div
        data-scroll-root="true"
        className="w-full lg:w-[50%] xl:w-[48%] lg:h-full lg:overflow-y-auto flex flex-col justify-between px-5 py-5 sm:px-10 sm:py-8 lg:px-12 relative z-10"
      >
        <header className="flex items-center justify-between gap-4">
          <Link
            href="/login"
            className="inline-flex items-center gap-2 text-xs font-semibold text-muted-foreground hover:text-foreground transition-colors"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            Volver a iniciar sesión
          </Link>
          <ThemeToggle />
        </header>

        <main className="w-full max-w-[480px] mx-auto my-auto py-7 space-y-5">
          {/* Marca + título */}
          <div className="space-y-2">
            <Link href="/nosotros" className="inline-flex items-center gap-2.5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/logo-linkfix.png"
                alt="LinkFix"
                className="size-8 shrink-0 rounded-xl object-contain"
              />
              <span className="text-lg font-bold tracking-tight text-foreground">
                LINK<span className="text-primary">FIX</span>
              </span>
            </Link>

            <h1 className="text-2xl sm:text-[26px] font-bold tracking-tight text-foreground leading-tight">
              {role === "TALLER"
                ? "Crea tu cuenta y afilia tu taller"
                : "Crea tu cuenta en LinkFix"}
            </h1>
            <p className="text-xs sm:text-sm text-muted-foreground">
              {role === "TALLER"
                ? "En un solo paso creas tu acceso al Portal Taller y publicas tu sucursal en el mapa."
                : role === "TECNICO"
                  ? "Crea tu perfil técnico y vincúlate a una sucursal por solicitud o con código de invitación."
                  : "Registra tus dispositivos, cotiza reparaciones y conserva garantías digitales con QR."}
            </p>
          </div>

          {/* Selector unificado de los 3 perfiles */}
          {!createdTaller && (
            <div
              role="tablist"
              aria-label="Tipo de cuenta a crear"
              className="grid grid-cols-3 gap-1.5 rounded-2xl border border-border bg-muted/50 p-1"
            >
              {ROLE_CARDS.map((item) => {
                const Icon = item.icon;
                const active = role === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => handleSelectRole(item.id)}
                    className={cn(
                      "relative rounded-xl px-2 py-2.5 text-center transition-colors cursor-pointer flex flex-col items-center gap-0.5",
                      active ? "text-foreground" : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {active && (
                      <motion.span
                        layoutId="register-role-pill"
                        transition={{ type: "spring", stiffness: 420, damping: 34 }}
                        aria-hidden="true"
                        className="absolute inset-0 rounded-xl bg-card border border-border shadow-2xs"
                      />
                    )}
                    <Icon
                      className={cn(
                        "w-4 h-4 relative z-10",
                        active ? "text-primary" : "text-muted-foreground"
                      )}
                      aria-hidden="true"
                    />
                    <span className="relative z-10 text-xs font-bold leading-tight">
                      {item.label}
                    </span>
                    <span className="relative z-10 text-[10px] text-muted-foreground leading-tight hidden sm:block">
                      {item.short}
                    </span>
                  </button>
                );
              })}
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

          {/* PANTALLA DE ÉXITO AL CREAR CUENTA DE TALLER */}
          {createdTaller ? (
            <div className="rounded-2xl border border-amber-500/35 bg-card p-5 sm:p-6 space-y-5 shadow-2xs">
              <div className="flex items-start gap-3.5">
                <span className="size-11 rounded-2xl bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-6 h-6" aria-hidden="true" />
                </span>
                <div className="space-y-1">
                  <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                    Expediente KYB enviado · En revisión
                  </p>
                  <h2 className="text-lg font-bold text-foreground">
                    {createdTaller.razon_social} fue registrado
                  </h2>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    Ya puedes entrar a tu Portal Taller, pero tu sucursal permanecerá oculta en el mapa de clientes hasta que LinkFix HQ valide tus documentos (SAT, INE, domicilio y fachada).
                  </p>
                </div>
              </div>

              <div className="rounded-xl border border-border bg-muted/35 p-3.5 space-y-2 text-xs">
                <div className="flex justify-between gap-3">
                  <span className="text-muted-foreground">Correo de acceso</span>
                  <span className="font-mono font-semibold text-foreground">
                    {createdTaller.email_dueno}
                  </span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-muted-foreground">Dirección</span>
                  <span className="font-medium text-foreground text-right line-clamp-1">
                    {createdTaller.direccion}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3 pt-2 border-t border-border">
                  <span className="text-muted-foreground">Código para tus técnicos</span>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(createdTaller.codigo_invitacion);
                      setCopiedInvite(true);
                      setTimeout(() => setCopiedInvite(false), 1800);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-primary/10 px-2.5 py-1 font-mono font-bold text-primary hover:bg-primary/15 cursor-pointer"
                  >
                    {createdTaller.codigo_invitacion}
                    {copiedInvite ? (
                      <Check className="w-3.5 h-3.5" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              </div>

              <Button
                type="button"
                disabled={enteringPortal}
                onClick={handleEnterNewTallerPortal}
                className="w-full h-11 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground text-sm font-semibold cursor-pointer"
              >
                {enteringPortal ? (
                  <span className="flex items-center justify-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Abriendo tu Portal Taller...
                  </span>
                ) : (
                  <span className="flex items-center justify-center gap-2">
                    Entrar ahora a mi Portal Taller
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </span>
                )}
              </Button>
            </div>
          ) : role === "TALLER" ? (
            /* FORMULARIO UNIFICADO DE TALLER (CUENTA DUEÑO + DATOS DEL LOCAL) */
            <form onSubmit={handleSubmitTaller} className="space-y-4">
              {/* Bloque 1: Credenciales de cuenta */}
              <div className="rounded-2xl border border-border bg-card/70 p-4 space-y-3">
                <div className="flex items-center gap-2">
                  <span className="size-6 rounded-md bg-primary/12 text-primary font-mono text-[11px] font-bold flex items-center justify-center">
                    1
                  </span>
                  <h2 className="text-xs font-bold uppercase tracking-wider text-foreground">
                    Tu cuenta de acceso (Portal Taller)
                  </h2>
                </div>

                <div className="space-y-1">
                  <label htmlFor="tal-dueno" className="text-xs font-semibold text-foreground">
                    Nombre del dueño o encargado *
                  </label>
                  <div className="relative">
                    <User
                      className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      id="tal-dueno"
                      name="nombre_dueno"
                      required
                      placeholder="Ej. Ricardo Morales"
                      className={cn(inputCls, "pl-9")}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label htmlFor="tal-email" className="text-xs font-semibold text-foreground">
                      Correo de acceso *
                    </label>
                    <div className="relative">
                      <Mail
                        className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none"
                        aria-hidden="true"
                      />
                      <input
                        id="tal-email"
                        name="email_dueno"
                        type="email"
                        required
                        placeholder="dueno@mitaller.com"
                        className={cn(inputCls, "pl-9")}
                      />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <label htmlFor="tal-pass" className="text-xs font-semibold text-foreground">
                      Contraseña *
                    </label>
                    <div className="relative">
                      <Lock
                        className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none"
                        aria-hidden="true"
                      />
                      <input
                        id="tal-pass"
                        name="password_dueno"
                        type={showPassword ? "text" : "password"}
                        required
                        minLength={6}
                        placeholder="Mínimo 6 caracteres"
                        className={cn(inputCls, "pl-9 pr-10")}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        aria-label={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
                        className="absolute right-1.5 top-1/2 -translate-y-1/2 size-8 rounded-lg text-muted-foreground hover:text-foreground inline-flex items-center justify-center cursor-pointer"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Bloque 2: Datos de la sucursal */}
              <div className="rounded-2xl border border-border bg-card/70 p-4 space-y-3">
                <div className="flex items-center gap-2">
                  <span className="size-6 rounded-md bg-primary/12 text-primary font-mono text-[11px] font-bold flex items-center justify-center">
                    2
                  </span>
                  <h2 className="text-xs font-bold uppercase tracking-wider text-foreground">
                    Datos de tu sucursal en el directorio
                  </h2>
                </div>

                <div className="space-y-1">
                  <label htmlFor="tal-razon" className="text-xs font-semibold text-foreground">
                    Nombre comercial del taller *
                  </label>
                  <div className="relative">
                    <Building2
                      className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      id="tal-razon"
                      name="razon_social"
                      required
                      placeholder="Ej. MicroLab Villahermosa"
                      className={cn(inputCls, "pl-9")}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label htmlFor="tal-tel" className="text-xs font-semibold text-foreground">
                      Teléfono de atención *
                    </label>
                    <div className="relative">
                      <Phone
                        className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none"
                        aria-hidden="true"
                      />
                      <input
                        id="tal-tel"
                        name="telefono"
                        type="tel"
                        required
                        placeholder="993 210 4480"
                        className={cn(inputCls, "pl-9")}
                      />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <label htmlFor="tal-rfc" className="text-xs font-semibold text-foreground">
                      RFC <span className="text-muted-foreground font-normal">(opcional)</span>
                    </label>
                    <input
                      id="tal-rfc"
                      name="rfc"
                      maxLength={13}
                      placeholder="LFX240101AB1"
                      className={cn(inputCls, "font-mono uppercase")}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
                  <div className="space-y-1">
                    <label htmlFor="tal-hor" className="text-xs font-semibold text-foreground">
                      Horario
                    </label>
                    <div className="relative">
                      <Clock
                        className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none"
                        aria-hidden="true"
                      />
                      <input
                        id="tal-hor"
                        name="horario"
                        defaultValue="Lun–Sáb 09:00 – 19:00"
                        className={cn(inputCls, "pl-9")}
                      />
                    </div>
                  </div>

                  <label
                    htmlFor="tal-dom"
                    className="h-10 flex items-center justify-between gap-2 rounded-xl border border-border bg-muted/40 px-3 cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground">
                      <Truck className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
                      A domicilio
                    </span>
                    <input
                      id="tal-dom"
                      type="checkbox"
                      checked={servicioDomicilio}
                      onChange={(e) => setServicioDomicilio(e.target.checked)}
                      className="size-4 accent-primary cursor-pointer"
                    />
                  </label>
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <label htmlFor="tal-dir" className="text-xs font-semibold text-foreground">
                      Dirección exacta (marca el pin en el mapa) *
                    </label>
                    <span
                      className={cn(
                        "font-mono text-[10px] font-semibold",
                        coordenadasStr
                          ? "text-emerald-600 dark:text-emerald-400"
                          : "text-amber-600 dark:text-amber-400"
                      )}
                    >
                      {coordenadasStr ? "● Pin fijado" : "● Falta pin GPS"}
                    </span>
                  </div>
                  <div className="relative">
                    <MapPin
                      className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      id="tal-dir"
                      name="direccion"
                      required
                      value={direccionAutomatica}
                      onChange={(e) => setDireccionAutomatica(e.target.value)}
                      placeholder="Toca tu ubicación en el mapa o usa GPS..."
                      className={cn(inputCls, "pl-9")}
                    />
                  </div>
                </div>

                {/* Mapa visible solo en móvil/tablet para evitar doble instancia Leaflet oculta */}
                {!isDesktop && (
                  <div className="space-y-2 pt-1">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-semibold text-muted-foreground">
                        Mapa de ubicación *
                      </span>
                      <button
                        type="button"
                        onClick={handleUseMyLocation}
                        disabled={locating}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary cursor-pointer"
                      >
                        <Crosshair className="w-3.5 h-3.5" />
                        {locating ? "Ubicando..." : "Usar mi GPS"}
                      </button>
                    </div>
                    <div className="h-[240px] w-full rounded-xl overflow-hidden border border-border">
                      <MapaSelector
                        onLocationSelect={handleLocationSelect}
                        externalCoords={externalCoords}
                        accuracyMeters={gpsAccuracy}
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* SECCIÓN 3: VERIFICACIÓN KYB */}
              <div className="rounded-2xl border border-border bg-card p-4 space-y-3.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-primary flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                    3. Verificación KYB
                  </p>
                  <span className="text-[10px] font-medium text-muted-foreground">
                    Máx. 4 MB c/u
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <span className="block text-xs font-semibold text-foreground">
                      Régimen / Tipo de persona *
                    </span>
                    <div
                      role="radiogroup"
                      aria-label="Régimen fiscal"
                      className="grid grid-cols-2 gap-1 rounded-xl border border-input bg-muted/40 p-1 h-10"
                    >
                      {(
                        [
                          { id: "FISICA", label: "Física / RESICO" },
                          { id: "MORAL", label: "Persona Moral" },
                        ] as const
                      ).map((opt) => {
                        const active = tipoPersona === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            role="radio"
                            aria-checked={active}
                            onClick={() => setTipoPersona(opt.id)}
                            className={cn(
                              "rounded-lg text-[11px] font-semibold transition-all cursor-pointer truncate px-2",
                              active
                                ? "bg-primary text-primary-foreground shadow-xs"
                                : "text-muted-foreground hover:text-foreground hover:bg-card/60"
                            )}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <div className="space-y-1">
                    <label htmlFor="tal-clabe" className="block text-xs font-semibold text-foreground">
                      CLABE (18 dígitos, opcional)
                    </label>
                    <input
                      id="tal-clabe"
                      value={clabe}
                      onChange={(e) =>
                        setClabe(e.target.value.replace(/\D/g, "").slice(0, 18))
                      }
                      placeholder="012345678901234567"
                      className={cn(inputCls, "font-mono")}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {(
                    [
                      {
                        key: "csf" as const,
                        label: "Constancia Situación Fiscal (SAT) *",
                        accept: "application/pdf,image/*",
                        hint: "PDF o imagen legible",
                      },
                      {
                        key: "ine" as const,
                        label: "INE del responsable *",
                        accept: "image/*,application/pdf",
                        hint: "Frente legible",
                      },
                      {
                        key: "comprobante_domicilio" as const,
                        label: "Comprobante de domicilio *",
                        accept: "application/pdf,image/*",
                        hint: "CFE, Telmex o renta",
                      },
                      {
                        key: "fachada" as const,
                        label: "Foto de la fachada del local *",
                        accept: "image/*",
                        hint: "Letrero y entrada visibles",
                      },
                    ] as const
                  ).map((doc) => {
                    const uploaded = kybDocs[doc.key];
                    return (
                      <label
                        key={doc.key}
                        className={cn(
                          "flex items-center gap-2.5 rounded-xl border px-3 py-2.5 cursor-pointer transition-colors",
                          uploaded
                            ? "border-emerald-500/40 bg-emerald-500/8"
                            : "border-dashed border-border bg-muted/30 hover:border-primary/50"
                        )}
                      >
                        <input
                          type="file"
                          accept={doc.accept}
                          className="sr-only"
                          onChange={(e) =>
                            handleKybFileChange(doc.key, e.target.files?.[0] ?? null)
                          }
                        />
                        {uploaded ? (
                          <FileCheck2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                        ) : (
                          <Upload className="w-4 h-4 text-primary shrink-0" />
                        )}
                        <div className="min-w-0 flex-1">
                          <span className="block text-[11px] font-semibold text-foreground truncate">
                            {doc.label}
                          </span>
                          <span className="block text-[10px] text-muted-foreground truncate">
                            {uploaded ? uploaded.name : doc.hint}
                          </span>
                        </div>
                        {uploaded && <FileText className="w-3.5 h-3.5 text-emerald-600 shrink-0" />}
                      </label>
                    );
                  })}
                </div>
              </div>

              <Button
                type="submit"
                disabled={loading}
                className="w-full h-11 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground font-semibold text-sm shadow-xs cursor-pointer"
              >
                {loading ? (
                  <span className="flex items-center justify-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Enviando expediente KYB...
                  </span>
                ) : (
                  <span className="flex items-center justify-center gap-2">
                    Enviar solicitud y crear cuenta
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </span>
                )}
              </Button>
            </form>
          ) : (
            /* FORMULARIO DE CLIENTE O TÉCNICO */
            <form onSubmit={handleSubmitPersonal} className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label htmlFor="reg-nom1" className="text-xs font-semibold text-foreground">
                    Primer nombre *
                  </label>
                  <input
                    id="reg-nom1"
                    name="nom_1"
                    required
                    autoComplete="given-name"
                    placeholder="Ej. Carlos"
                    className={inputCls}
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="reg-nom2" className="text-xs font-semibold text-foreground">
                    Segundo nombre
                  </label>
                  <input
                    id="reg-nom2"
                    name="nom_2"
                    placeholder="Opcional"
                    className={inputCls}
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="reg-ap1" className="text-xs font-semibold text-foreground">
                    Primer apellido *
                  </label>
                  <input
                    id="reg-ap1"
                    name="apellido_1"
                    required
                    autoComplete="family-name"
                    placeholder="Ej. Méndez"
                    className={inputCls}
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="reg-ap2" className="text-xs font-semibold text-foreground">
                    Segundo apellido
                  </label>
                  <input
                    id="reg-ap2"
                    name="apellido_2"
                    placeholder="Opcional"
                    className={inputCls}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label htmlFor="reg-email" className="text-xs font-semibold text-foreground">
                    Correo electrónico *
                  </label>
                  <div className="relative">
                    <Mail
                      className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      id="reg-email"
                      name="email"
                      type="email"
                      required
                      autoComplete="email"
                      placeholder="nombre@ejemplo.com"
                      className={cn(inputCls, "pl-9")}
                    />
                  </div>
                </div>
                <div className="space-y-1">
                  <label htmlFor="reg-tel" className="text-xs font-semibold text-foreground">
                    Teléfono móvil *
                  </label>
                  <div className="relative">
                    <Phone
                      className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      id="reg-tel"
                      name="telefono"
                      type="tel"
                      required
                      autoComplete="tel"
                      placeholder="993 123 4567"
                      className={cn(inputCls, "pl-9 tabular-nums")}
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-1">
                <label htmlFor="reg-pass" className="text-xs font-semibold text-foreground">
                  Contraseña *
                </label>
                <div className="relative">
                  <Lock
                    className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    id="reg-pass"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    required
                    minLength={6}
                    autoComplete="new-password"
                    placeholder="Mínimo 6 caracteres"
                    className={cn(inputCls, "pl-9 pr-10")}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 size-8 rounded-lg text-muted-foreground hover:text-foreground inline-flex items-center justify-center cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {role === "TECNICO" && (
                <div className="rounded-2xl border border-primary/25 bg-primary/[0.04] p-3.5 space-y-3">
                  <div className="space-y-1.5">
                    <span className="text-xs font-bold text-foreground block">
                      Vinculación con tu sucursal
                    </span>
                    <div className="grid grid-cols-2 gap-1 rounded-xl bg-background/80 p-1 border border-border">
                      <button
                        type="button"
                        onClick={() => setLinkMode("SOLICITUD")}
                        className={cn(
                          "h-8 rounded-lg text-[11px] font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer",
                          linkMode === "SOLICITUD"
                            ? "bg-primary text-primary-foreground"
                            : "text-muted-foreground hover:text-foreground"
                        )}
                      >
                        <Store className="w-3.5 h-3.5" aria-hidden="true" />
                        Elegir sucursal
                      </button>
                      <button
                        type="button"
                        onClick={() => setLinkMode("CODIGO")}
                        className={cn(
                          "h-8 rounded-lg text-[11px] font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer",
                          linkMode === "CODIGO"
                            ? "bg-primary text-primary-foreground"
                            : "text-muted-foreground hover:text-foreground"
                        )}
                      >
                        <Ticket className="w-3.5 h-3.5" aria-hidden="true" />
                        Tengo código
                      </button>
                    </div>
                  </div>

                  {linkMode === "SOLICITUD" ? (
                    <div className="space-y-2">
                      <select
                        aria-label="Seleccionar taller"
                        value={selectedTallerId}
                        onChange={(e) => setSelectedTallerId(e.target.value)}
                        className={inputCls}
                      >
                        {talleres.map((t) => (
                          <option key={t.id_taller} value={t.id_taller}>
                            {t.razon_social}
                          </option>
                        ))}
                      </select>
                      <input
                        name="mensaje_solicitud"
                        type="text"
                        placeholder="Nota breve: ej. 4 años en microsoldadura y pantallas OLED"
                        className={inputCls}
                      />
                    </div>
                  ) : (
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-semibold text-foreground">Código de invitación del taller *</span>
                      </div>
                      <input
                        name="codigo_invitacion"
                        required
                        placeholder="Ingresa el código (ej. LFX-TAL-...)"
                        className={cn(inputCls, "font-mono uppercase")}
                      />
                    </div>
                  )}
                </div>
              )}

              <Button
                type="submit"
                disabled={loading}
                className="w-full h-11 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground font-semibold text-sm shadow-xs cursor-pointer"
              >
                {loading ? (
                  <span className="flex items-center justify-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Creando cuenta...
                  </span>
                ) : (
                  <span className="flex items-center justify-center gap-2">
                    Crear cuenta de {role === "CLIENTE" ? "Cliente" : "Técnico"}
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </span>
                )}
              </Button>
            </form>
          )}
        </main>

        <footer className="pt-4 border-t border-border/70 text-center text-xs text-muted-foreground">
          ¿Ya tienes una cuenta?{" "}
          <Link
            href="/login"
            className="font-semibold text-primary hover:underline underline-offset-4"
          >
            Inicia sesión aquí
          </Link>
        </footer>
      </div>

      {/* COLUMNA DERECHA: MAPA GPS EN VIVO (SI ES TALLER) O SHOWCASE REAL (CLIENTE / TÉCNICO) */}
      <div className="hidden lg:flex lg:w-[50%] xl:w-[52%] h-full p-3.5 xl:p-4">
        {role === "TALLER" ? (
          <div className="w-full h-full rounded-3xl border border-border bg-card shadow-sm p-5 flex flex-col gap-4 overflow-hidden">
            <div className="flex items-start justify-between gap-3 shrink-0">
              <div className="space-y-1">
                <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-widest text-primary">
                  <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
                  Paso final · Ubicación de tu sucursal
                </span>
                <h2 className="text-lg font-bold text-foreground">
                  Marca tu local en el mapa
                </h2>
                <p className="text-xs text-muted-foreground">
                  Los clientes verán este pin al buscar talleres cercanos. Haz clic en el mapa para autocompletar tu dirección.
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleUseMyLocation}
                disabled={locating}
                className="h-9 rounded-xl text-xs font-semibold shrink-0 cursor-pointer"
              >
                {locating ? (
                  <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                ) : (
                  <Crosshair className="w-3.5 h-3.5 mr-1.5 text-primary" />
                )}
                Usar mi GPS
              </Button>
            </div>

            <div className="flex-1 min-h-0 w-full rounded-2xl overflow-hidden border border-border relative z-0">
              {isDesktop && (
                <MapaSelector
                  onLocationSelect={handleLocationSelect}
                  externalCoords={externalCoords}
                  accuracyMeters={gpsAccuracy}
                />
              )}
            </div>

            <div className="shrink-0 rounded-2xl border border-border bg-muted/35 px-4 py-3 flex items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2.5 min-w-0">
                <ShieldCheck className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
                <span className="text-muted-foreground truncate">
                  {coordenadasStr
                    ? `Coordenadas fijadas: ${coordenadasStr}`
                    : "Tu sucursal aparece gratis en el mapa; luego puedes activar Pro o Partner."}
                </span>
              </div>
              <span className="font-mono text-[10px] font-semibold text-emerald-600 dark:text-emerald-400 shrink-0">
                Plan Orgánico $0
              </span>
            </div>
          </div>
        ) : (
          <div className="relative w-full h-full rounded-3xl overflow-hidden border border-border/80 bg-zinc-950 shadow-sm flex flex-col justify-between p-8 xl:p-10 text-white">
            <AnimatePresence mode="wait">
              <motion.div
                key={role}
                initial={{ opacity: 0.25, scale: 1.03 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0.25 }}
                transition={{ duration: 0.4 }}
                className="absolute inset-0"
              >
                <Image
                  src={
                    role === "TECNICO"
                      ? "/images/nosotros/tecnico_reparando.png"
                      : "/images/nosotros/cliente_satisfecho.png"
                  }
                  alt={
                    role === "TECNICO"
                      ? "Especialista técnico en laboratorio LinkFix"
                      : "Atención verificada a cliente en sucursal LinkFix"
                  }
                  fill
                  sizes="(max-width: 1024px) 100vw, 52vw"
                  className="object-cover object-center"
                  priority
                />
              </motion.div>
            </AnimatePresence>

            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-t from-black/92 via-black/45 to-black/30"
            />

            <div className="relative z-10 flex items-center justify-between">
              <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-black/45 backdrop-blur-md px-3 py-1.5 text-[11px] font-medium text-white/90">
                <span className="size-2 rounded-full bg-emerald-400" aria-hidden="true" />
                {role === "TECNICO"
                  ? "Vinculación directa a talleres certificados"
                  : "Garantía digital auditable de 90 días"}
              </span>
            </div>

            <div className="relative z-10 space-y-4 max-w-lg">
              <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-white/75">
                {role === "TECNICO" ? "Mesa del Especialista" : "Portal del Cliente"}
              </p>
              <h2 className="text-3xl font-bold tracking-tight leading-[1.12] text-white">
                {role === "TECNICO"
                  ? "Diagnósticos precisos, agenda sincronizada y comisiones claras."
                  : "Repara tus dispositivos con presupuestos claros antes de autorizar."}
              </h2>
              <p className="text-sm text-white/75 leading-relaxed">
                {role === "TECNICO"
                  ? "Elige una sucursal de la red o usa el código de invitación de tu taller para empezar a recibir órdenes y consultar refacciones en vivo."
                  : "Explora promociones de talleres verificados, sigue cada paso con fotos reales y valida tu garantía con el código QR único de tu equipo."}
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
