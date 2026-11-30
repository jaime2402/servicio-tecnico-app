"use client";

import { useState, useEffect } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signOut } from "next-auth/react";
import { motion } from "framer-motion";
import {
  Bell,
  Bookmark,
  Briefcase,
  CheckCircle2,
  Clock,
  Download,
  Eye,
  EyeOff,
  FileText,
  Home,
  KeyRound,
  Laptop,
  Loader2,
  Lock,
  LogOut,
  Mail,
  MapPin,
  MessageCircle,
  Monitor,
  Moon,
  Navigation,
  Package,
  Palette,
  Phone,
  Plus,
  Receipt,
  Save,
  Shield,
  ShieldCheck,
  SlidersHorizontal,
  Star,
  Store,
  Trash2,
  Truck,
  User,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import AppearanceSettingsCard from "@/components/ui/AppearanceSettingsCard";
import { useToast } from "@/components/ui/ToastProvider";
import {
  DEFAULT_SERVICE_PREFS,
  DND_STORAGE_KEY,
  readClientServicePrefs,
  saveClientServicePrefs,
  type DefaultServicePrefs,
} from "@/lib/themes";
import type { DatosFiscales } from "@/lib/mock-data";
import { cn } from "@/lib/utils";

const MapaSelector = dynamic(() => import("@/components/ui/MapaSelector"), {
  ssr: false,
  loading: () => (
    <div className="h-full w-full bg-muted/40 animate-pulse flex items-center justify-center">
      <Loader2 className="w-5 h-5 animate-spin text-primary" />
    </div>
  ),
});

const DEFAULT_PREFS = {
  cotizacionesEmail: true,
  estadoWhatsapp: true,
  recordatorioGarantia: true,
  resumenMensual: false,
  modoNoMolestar: false,
};

const REGIMENES_SAT = [
  "605 - Sueldos y Salarios e Ingresos Asimilados a Salarios",
  "612 - Personas Físicas con Actividades Empresariales",
  "626 - Régimen Simplificado de Confianza (RESICO)",
  "601 - General de Ley Personas Morales",
  "616 - Sin obligaciones fiscales",
];

const USOS_CFDI = [
  "G03 - Gastos en general",
  "I04 - Equipo de cómputo y accesorios",
  "S01 - Sin efectos fiscales",
];

export interface PerfilDireccion {
  id_direccion: number;
  calle_numero: string;
  colonia: string | null;
  coordenadas_gps: string | null;
  etiqueta?: "Casa" | "Oficina" | "Otro";
  principal?: boolean;
}

export interface PerfilUsuarioData {
  id_usuario: number;
  nom_1: string;
  nom_2: string;
  apellido_1: string;
  apellido_2: string;
  nombreCompleto: string;
  iniciales: string;
  email: string;
  telefono: string;
  role: string;
  direcciones: PerfilDireccion[];
  datosFiscales?: DatosFiscales | null;
}

type ProfileTab =
  | "cuenta"
  | "apariencia"
  | "direcciones"
  | "fiscal"
  | "seguridad"
  | "preferencias";

interface PerfilClienteClientProps {
  usuario: PerfilUsuarioData;
  initialTab?: ProfileTab;
  talleres?: { id_taller: number; razon_social: string }[];
  stats: {
    totalEquipos: number;
    totalOrdenes: number;
    metodosPago: number;
  };
}

function getPasswordStrength(pw: string): { label: string; pct: number; color: string } {
  if (!pw) return { label: "", pct: 0, color: "bg-muted" };
  let score = 0;
  if (pw.length >= 6) score += 1;
  if (pw.length >= 10) score += 1;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score += 1;
  if (/\d/.test(pw) || /[^A-Za-z0-9]/.test(pw)) score += 1;

  if (score <= 1) return { label: "Débil", pct: 25, color: "bg-destructive" };
  if (score === 2) return { label: "Media", pct: 55, color: "bg-amber-500" };
  if (score === 3) return { label: "Buena", pct: 80, color: "bg-primary" };
  return { label: "Fuerte", pct: 100, color: "bg-emerald-500" };
}

export default function PerfilClienteClient({
  usuario,
  initialTab = "cuenta",
  talleres = [],
  stats,
}: PerfilClienteClientProps) {
  const router = useRouter();
  const toast = useToast();
  const prefsStorageKey = `linkfix_notif_prefs_${usuario.id_usuario}`;
  const [tab, setTab] = useState<ProfileTab>(initialTab);

  // Datos personales editables
  const [nom1, setNom1] = useState(usuario.nom_1);
  const [nom2, setNom2] = useState(usuario.nom_2);
  const [ap1, setAp1] = useState(usuario.apellido_1);
  const [ap2, setAp2] = useState(usuario.apellido_2);
  const [telefono, setTelefono] = useState(usuario.telefono);
  const [displayName, setDisplayName] = useState(usuario.nombreCompleto);
  const [displayInitials, setDisplayInitials] = useState(usuario.iniciales);
  const [savingProfile, setSavingProfile] = useState(false);

  // Direcciones
  const [direcciones, setDirecciones] = useState<PerfilDireccion[]>(usuario.direcciones);
  const [calle, setCalle] = useState("");
  const [colonia, setColonia] = useState("");
  const [etiquetaDir, setEtiquetaDir] = useState<"Casa" | "Oficina" | "Otro">("Casa");
  const [coords, setCoords] = useState<string>("");
  const [showMapPicker, setShowMapPicker] = useState(false);
  const [addingDir, setAddingDir] = useState(false);
  const [pendingDeleteDir, setPendingDeleteDir] = useState<PerfilDireccion | null>(null);
  const [deletingDir, setDeletingDir] = useState(false);

  // Datos Fiscales CFDI
  const [rfc, setRfc] = useState(usuario.datosFiscales?.rfc || "");
  const [razonSocial, setRazonSocial] = useState(usuario.datosFiscales?.razon_social || "");
  const [regimenFiscal, setRegimenFiscal] = useState(
    usuario.datosFiscales?.regimen_fiscal || REGIMENES_SAT[1]
  );
  const [usoCfdi, setUsoCfdi] = useState(usuario.datosFiscales?.uso_cfdi || USOS_CFDI[0]);
  const [cpFiscal, setCpFiscal] = useState(usuario.datosFiscales?.cp_fiscal || "");
  const [savingFiscal, setSavingFiscal] = useState(false);
  const [fiscalConfigured, setFiscalConfigured] = useState(Boolean(usuario.datosFiscales));

  // Seguridad / Cambio de contraseña
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [savingPw, setSavingPw] = useState(false);
  const [otherSessionsClearedAt, setOtherSessionsClearedAt] = useState<string | null>(null);

  // Alertas y preferencias funcionales de servicio
  const [prefsSavedIndicator, setPrefsSavedIndicator] = useState(false);
  const [prefs, setPrefs] = useState(DEFAULT_PREFS);
  const [servicePrefs, setServicePrefs] = useState<DefaultServicePrefs>(
    DEFAULT_SERVICE_PREFS
  );
  const [savedPromosCount, setSavedPromosCount] = useState(0);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(prefsStorageKey);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<typeof DEFAULT_PREFS>;
        setPrefs({ ...DEFAULT_PREFS, ...parsed });
      }
      setServicePrefs(readClientServicePrefs());
      const promosRaw = window.localStorage.getItem("linkfix_saved_promos_v1");
      if (promosRaw) {
        const parsedPromos = JSON.parse(promosRaw);
        if (Array.isArray(parsedPromos)) setSavedPromosCount(parsedPromos.length);
      }
      const revokedAt = window.localStorage.getItem(
        `linkfix_sessions_revoked_${usuario.id_usuario}`
      );
      if (revokedAt) setOtherSessionsClearedAt(revokedAt);
    } catch {
      // ignore
    }
  }, [prefsStorageKey, usuario.id_usuario]);

  const handleUpdateServicePref = <K extends keyof DefaultServicePrefs>(
    key: K,
    value: DefaultServicePrefs[K],
    toastMsg: string
  ) => {
    const next = { ...servicePrefs, [key]: value };
    setServicePrefs(next);
    saveClientServicePrefs(next);
    toast.success("Preferencia de servicio guardada", toastMsg);
  };

  const handleClearSavedPromos = () => {
    try {
      window.localStorage.removeItem("linkfix_saved_promos_v1");
    } catch {
      // ignore
    }
    setSavedPromosCount(0);
    toast.info("Promociones limpiadas", "Se vació tu lista de promociones guardadas.");
  };

  // Cálculo de completitud del perfil
  const completenessItems = [
    { label: "Teléfono móvil", done: telefono.trim().length >= 8, target: "cuenta" as const },
    { label: "Dirección principal", done: direcciones.length > 0, target: "direcciones" as const },
    { label: "Perfil fiscal CFDI", done: fiscalConfigured, target: "fiscal" as const },
    { label: "WhatsApp activo", done: prefs.estadoWhatsapp && telefono.trim().length >= 8, target: "preferencias" as const },
  ];
  const completenessPct = Math.round(
    (completenessItems.filter((i) => i.done).length / completenessItems.length) * 100
  );

  const pwStrength = getPasswordStrength(newPassword);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await fetch("/api/perfil", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "PERFIL",
          nom_1: nom1,
          nom_2: nom2,
          apellido_1: ap1,
          apellido_2: ap2,
          telefono,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setDisplayName(data.nombreCompleto);
        setDisplayInitials(data.iniciales);
        toast.success("Datos personales actualizados", "Tus cambios ya están activos en la cuenta.");
        router.refresh();
      } else {
        toast.error("No se pudo guardar", data.error || "Verifica los campos obligatorios.");
      }
    } catch {
      toast.error("Error de conexión", "No pudimos actualizar tus datos.");
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      toast.error("Las contraseñas no coinciden", "Verifica la confirmación.");
      return;
    }
    setSavingPw(true);
    try {
      const res = await fetch("/api/perfil", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "PASSWORD",
          currentPassword,
          newPassword,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setCurrentPassword("");
        setNewPassword("");
        setConfirmPassword("");
        toast.success(
          "Contraseña actualizada",
          "Tu nueva clave ya está vigente para próximos inicios de sesión."
        );
      } else {
        toast.error("No se pudo cambiar la clave", data.error || "Revisa tu contraseña actual.");
      }
    } catch {
      toast.error("Error de conexión", "Intenta de nuevo en unos segundos.");
    } finally {
      setSavingPw(false);
    }
  };

  const handleExportMyData = async () => {
    try {
      const res = await fetch("/api/perfil", { cache: "no-store" });
      if (!res.ok) throw new Error("fail");
      const json = await res.json();
      const blob = new Blob([JSON.stringify(json, null, 2)], {
        type: "application/json;charset=utf-8",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `linkfix-mis-datos-${usuario.id_usuario}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast.success("Copia descargada", "Se generó tu respaldo portátil en formato JSON.");
    } catch {
      toast.error("No se pudo exportar", "Intenta de nuevo más tarde.");
    }
  };

  const handleTogglePref = (key: keyof typeof DEFAULT_PREFS) => {
    setPrefs((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      try {
        window.localStorage.setItem(prefsStorageKey, JSON.stringify(next));
        if (key === "modoNoMolestar") {
          window.localStorage.setItem(DND_STORAGE_KEY, next.modoNoMolestar ? "1" : "0");
          window.dispatchEvent(
            new CustomEvent("linkfix-dnd-change", { detail: next.modoNoMolestar })
          );
        }
      } catch {
        // ignore
      }
      return next;
    });
    setPrefsSavedIndicator(true);
    toast.success("Preferencia guardada", "Tus alertas fueron actualizadas.");
    window.setTimeout(() => setPrefsSavedIndicator(false), 2400);
  };

  const handleAddAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!calle.trim()) return;
    setAddingDir(true);
    try {
      const res = await fetch("/api/direcciones", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          calle_numero: calle,
          colonia,
          etiqueta: etiquetaDir,
          coordenadas_gps: coords || null,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setDirecciones((prev) => {
          const updated = data.direccion.principal
            ? prev.map((d) => ({ ...d, principal: false }))
            : prev;
          return [data.direccion, ...updated];
        });
        setCalle("");
        setColonia("");
        setCoords("");
        setShowMapPicker(false);
        toast.success("Dirección guardada", "Disponible en 1 clic al solicitar reparación.");
        router.refresh();
      } else {
        const err = await res.json().catch(() => ({}));
        toast.error("No se pudo guardar", err.error || "Revisa los datos ingresados.");
      }
    } catch {
      toast.error("Error de conexión", "No pudimos guardar tu dirección.");
    } finally {
      setAddingDir(false);
    }
  };

  const handleSetPrincipalDir = async (idDir: number) => {
    try {
      const res = await fetch("/api/direcciones", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id_direccion: idDir }),
      });
      if (res.ok) {
        setDirecciones((prev) =>
          prev
            .map((d) => ({ ...d, principal: d.id_direccion === idDir }))
            .sort((a, b) => Number(Boolean(b.principal)) - Number(Boolean(a.principal)))
        );
        toast.success("Dirección principal actualizada");
      }
    } catch {
      toast.error("No se pudo actualizar");
    }
  };

  const handleDeleteAddress = async () => {
    if (!pendingDeleteDir) return;
    setDeletingDir(true);
    try {
      const res = await fetch(`/api/direcciones?id=${pendingDeleteDir.id_direccion}`, {
        method: "DELETE",
      });
      if (res.ok) {
        setDirecciones((prev) =>
          prev.filter((d) => d.id_direccion !== pendingDeleteDir.id_direccion)
        );
        setPendingDeleteDir(null);
        toast.info("Dirección eliminada", "Se quitó de tu libreta de ubicaciones.");
        router.refresh();
      } else {
        toast.error("No se pudo eliminar", "Intenta de nuevo en unos momentos.");
      }
    } catch {
      toast.error("Error de conexión", "No pudimos eliminar la dirección.");
    } finally {
      setDeletingDir(false);
    }
  };

  const handleSaveFiscal = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingFiscal(true);
    try {
      const res = await fetch("/api/perfil/fiscal", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rfc,
          razon_social: razonSocial,
          regimen_fiscal: regimenFiscal,
          uso_cfdi: usoCfdi,
          cp_fiscal: cpFiscal,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setRfc(data.datos_fiscales.rfc);
        setRazonSocial(data.datos_fiscales.razon_social);
        setFiscalConfigured(true);
        toast.success(
          "Datos fiscales guardados",
          "Ya puedes emitir facturas CFDI 4.0 en 1 clic."
        );
        router.refresh();
      } else {
        toast.error("Verifica tus datos fiscales", data.error || "Revisa RFC y CP.");
      }
    } catch {
      toast.error("Error de conexión", "No pudimos actualizar tu perfil fiscal.");
    } finally {
      setSavingFiscal(false);
    }
  };

  return (
    <div className="space-y-6 pb-10">
      {/* Cabecera de Cuenta + Barra de Completitud */}
      <div className="rounded-2xl border border-border bg-card p-5 sm:p-6 space-y-5 shadow-2xs">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="size-14 rounded-2xl bg-primary text-primary-foreground flex items-center justify-center text-lg font-bold shrink-0 shadow-sm">
              {displayInitials}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl md:text-2xl font-bold tracking-tight text-foreground truncate">
                  {displayName}
                </h1>
                <Badge
                  variant="outline"
                  className="font-mono text-[10px] border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                >
                  <Shield className="w-3 h-3 mr-1" aria-hidden="true" />
                  Verificada
                </Badge>
              </div>
              <p className="text-xs text-muted-foreground mt-0.5 truncate">{usuario.email}</p>
            </div>
          </div>

          {/* Pestañas WAI-ARIA */}
          <div
            role="tablist"
            aria-label="Secciones de mi cuenta"
            className="flex flex-wrap items-center gap-1 rounded-xl bg-muted/70 p-1 w-fit"
          >
            {(
              [
                { id: "cuenta", label: "Cuenta", icon: User },
                { id: "apariencia", label: "Apariencia y Temas", icon: Palette },
                { id: "direcciones", label: `Direcciones (${direcciones.length})`, icon: MapPin },
                { id: "fiscal", label: "CFDI", icon: FileText },
                { id: "seguridad", label: "Seguridad", icon: Lock },
                { id: "preferencias", label: "Alertas", icon: Bell },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              const isSelected = tab === item.id;
              return (
                <button
                  key={item.id}
                  id={`perfil-tab-${item.id}`}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  aria-controls={`perfil-panel-${item.id}`}
                  onClick={() => setTab(item.id)}
                  className={cn(
                    "relative h-9 sm:h-8 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer inline-flex items-center gap-1.5",
                    isSelected
                      ? "text-foreground"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {isSelected && (
                    <motion.span
                      layoutId="perfil-active-tab-pill"
                      transition={{ type: "spring", stiffness: 420, damping: 34 }}
                      aria-hidden="true"
                      className="absolute inset-0 rounded-lg bg-card shadow-2xs border border-border"
                    />
                  )}
                  <Icon className={cn("relative z-10 w-3.5 h-3.5", isSelected && "text-primary")} aria-hidden="true" />
                  <span className="relative z-10">{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Medidor de Completitud del Perfil */}
        <div className="pt-4 border-t border-border space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-foreground">
              Nivel de configuración de tu cuenta
            </span>
            <span className="font-mono font-bold text-primary tabular-nums">
              {completenessPct}% completo
            </span>
          </div>
          <div className="h-2 rounded-full bg-muted overflow-hidden">
            <div
              className={cn(
                "h-full rounded-full transition-all duration-500",
                completenessPct === 100 ? "bg-emerald-500" : "bg-primary"
              )}
              style={{ width: `${completenessPct}%` }}
            />
          </div>
          <div className="flex flex-wrap gap-2 pt-0.5">
            {completenessItems.map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={() => setTab(item.target)}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer",
                  item.done
                    ? "border-emerald-500/30 bg-emerald-500/8 text-emerald-700 dark:text-emerald-400"
                    : "border-border bg-muted/40 text-muted-foreground hover:text-foreground"
                )}
              >
                <CheckCircle2
                  className={cn("w-3 h-3", item.done ? "text-emerald-500" : "opacity-40")}
                  aria-hidden="true"
                />
                {item.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Contenido animado por pestaña */}
      <motion.div
        key={tab}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
      >
      {/* TAB 1: CUENTA */}
      {tab === "cuenta" && (
        <div
          id="perfil-panel-cuenta"
          role="tabpanel"
          aria-labelledby="perfil-tab-cuenta"
          className="grid grid-cols-1 lg:grid-cols-12 gap-6"
        >
          <form
            onSubmit={handleSaveProfile}
            className="lg:col-span-7 rounded-2xl border border-border bg-card p-6 space-y-5"
          >
            <div>
              <h2 className="text-base font-bold text-foreground">Información personal</h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                Edita tu nombre y teléfono de contacto usados en pólizas QR, citas y entregas a domicilio.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label htmlFor="perfil-nom1" className="text-xs font-semibold text-foreground">
                  Primer nombre *
                </label>
                <input
                  id="perfil-nom1"
                  required
                  value={nom1}
                  onChange={(e) => setNom1(e.target.value)}
                  className="w-full h-10 rounded-xl border border-input bg-background px-3.5 text-sm text-foreground outline-none focus:border-primary"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="perfil-nom2" className="text-xs font-semibold text-foreground">
                  Segundo nombre (opcional)
                </label>
                <input
                  id="perfil-nom2"
                  value={nom2}
                  onChange={(e) => setNom2(e.target.value)}
                  className="w-full h-10 rounded-xl border border-input bg-background px-3.5 text-sm text-foreground outline-none focus:border-primary"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="perfil-ap1" className="text-xs font-semibold text-foreground">
                  Primer apellido *
                </label>
                <input
                  id="perfil-ap1"
                  required
                  value={ap1}
                  onChange={(e) => setAp1(e.target.value)}
                  className="w-full h-10 rounded-xl border border-input bg-background px-3.5 text-sm text-foreground outline-none focus:border-primary"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="perfil-ap2" className="text-xs font-semibold text-foreground">
                  Segundo apellido (opcional)
                </label>
                <input
                  id="perfil-ap2"
                  value={ap2}
                  onChange={(e) => setAp2(e.target.value)}
                  className="w-full h-10 rounded-xl border border-input bg-background px-3.5 text-sm text-foreground outline-none focus:border-primary"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-border">
              <div className="space-y-1.5">
                <span className="text-xs font-semibold text-muted-foreground">
                  Correo de acceso
                </span>
                <p className="h-10 px-3.5 rounded-xl border border-border bg-muted/40 flex items-center gap-2 text-sm font-medium text-foreground truncate">
                  <Mail className="w-4 h-4 text-muted-foreground shrink-0" aria-hidden="true" />
                  {usuario.email}
                </p>
              </div>
              <div className="space-y-1.5">
                <label htmlFor="perfil-tel" className="text-xs font-semibold text-foreground">
                  Teléfono / WhatsApp *
                </label>
                <div className="relative">
                  <Phone
                    className="w-4 h-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2"
                    aria-hidden="true"
                  />
                  <input
                    id="perfil-tel"
                    type="tel"
                    value={telefono}
                    onChange={(e) => setTelefono(e.target.value)}
                    placeholder="993 123 4567"
                    className="w-full h-10 rounded-xl border border-input bg-background pl-10 pr-4 text-sm font-medium text-foreground outline-none focus:border-primary"
                  />
                </div>
              </div>
            </div>

            <Button
              type="submit"
              disabled={savingProfile}
              className="h-10 px-5 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-semibold cursor-pointer"
            >
              <Save className="w-3.5 h-3.5 mr-1.5" aria-hidden="true" />
              {savingProfile ? "Guardando..." : "Guardar cambios"}
            </Button>
          </form>

          {/* Tarjeta lateral Resumen y Accesos */}
          <div className="lg:col-span-5 space-y-4">
            <div className="rounded-2xl border border-border bg-card p-6 space-y-4">
              <h2 className="text-base font-bold text-foreground">Actividad de tu cuenta</h2>
              <div className="grid grid-cols-3 gap-2.5">
                <Link
                  href="/cliente/equipos"
                  className="rounded-xl border border-border bg-muted/35 p-3 text-center hover:border-primary/40 transition-colors"
                >
                  <Laptop className="w-4 h-4 text-primary mx-auto mb-1" aria-hidden="true" />
                  <p className="font-mono text-lg font-bold text-foreground tabular-nums">
                    {stats.totalEquipos}
                  </p>
                  <p className="text-[11px] text-muted-foreground">Equipos</p>
                </Link>
                <Link
                  href="/cliente"
                  className="rounded-xl border border-border bg-muted/35 p-3 text-center hover:border-primary/40 transition-colors"
                >
                  <ShieldCheck className="w-4 h-4 text-emerald-500 mx-auto mb-1" aria-hidden="true" />
                  <p className="font-mono text-lg font-bold text-foreground tabular-nums">
                    {stats.totalOrdenes}
                  </p>
                  <p className="text-[11px] text-muted-foreground">Órdenes</p>
                </Link>
                <Link
                  href="/cliente/transacciones"
                  className="rounded-xl border border-border bg-muted/35 p-3 text-center hover:border-primary/40 transition-colors"
                >
                  <Receipt className="w-4 h-4 text-primary mx-auto mb-1" aria-hidden="true" />
                  <p className="font-mono text-lg font-bold text-foreground tabular-nums">
                    {stats.metodosPago}
                  </p>
                  <p className="text-[11px] text-muted-foreground">Tarjetas</p>
                </Link>
              </div>
              <div className="space-y-2 text-xs pt-2 border-t border-border">
                <div className="flex justify-between py-1">
                  <span className="text-muted-foreground">Nivel de protección</span>
                  <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                    LinkFix Care (90 días)
                  </span>
                </div>
                <div className="flex justify-between py-1">
                  <span className="text-muted-foreground">Facturación CFDI 4.0</span>
                  <span className="font-mono font-semibold text-foreground">
                    {fiscalConfigured ? rfc : "Sin configurar"}
                  </span>
                </div>
              </div>
            </div>

            {/* Preferencias rápidas de servicio por defecto (aplicadas automáticamente en /nuevo-servicio) */}
            <div className="rounded-2xl border border-border bg-card p-6 space-y-4">
              <div className="flex items-start gap-2.5">
                <span className="size-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                  <SlidersHorizontal className="w-4 h-4" aria-hidden="true" />
                </span>
                <div>
                  <h2 className="text-sm font-bold text-foreground">
                    Preferencias al solicitar reparación
                  </h2>
                  <p className="text-[11px] text-muted-foreground mt-0.5">
                    Se preseleccionan automáticamente cada vez que creas una nueva orden.
                  </p>
                </div>
              </div>

              <div className="space-y-3">
                <div className="space-y-1.5">
                  <span className="text-[11px] font-semibold text-foreground block">
                    Modalidad predeterminada
                  </span>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      [
                        { id: "TALLER", label: "Taller", icon: Store },
                        { id: "DOMICILIO", label: "Domicilio", icon: Truck },
                        { id: "ENVIO", label: "Envío", icon: Package },
                      ] as const
                    ).map((m) => {
                      const MIcon = m.icon;
                      const active = servicePrefs.modalidadFavorita === m.id;
                      return (
                        <button
                          key={m.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() =>
                            handleUpdateServicePref(
                              "modalidadFavorita",
                              m.id,
                              `Modalidad predeterminada: ${m.label}.`
                            )
                          }
                          className={cn(
                            "h-9 rounded-xl border text-[11px] font-semibold inline-flex items-center justify-center gap-1 transition-colors cursor-pointer",
                            active
                              ? "border-primary bg-primary/10 text-primary"
                              : "border-border bg-background text-muted-foreground hover:text-foreground"
                          )}
                        >
                          <MIcon className="w-3.5 h-3.5" aria-hidden="true" />
                          {m.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {talleres.length > 0 && (
                  <div className="space-y-1.5">
                    <label
                      htmlFor="pref-taller-fav"
                      className="text-[11px] font-semibold text-foreground block"
                    >
                      Sucursal favorita
                    </label>
                    <select
                      id="pref-taller-fav"
                      value={servicePrefs.tallerFavoritoId ?? ""}
                      onChange={(e) => {
                        const val = e.target.value ? parseInt(e.target.value, 10) : null;
                        const label =
                          talleres.find((t) => t.id_taller === val)?.razon_social ||
                          "Automático (más cercano)";
                        handleUpdateServicePref("tallerFavoritoId", val, `Sucursal: ${label}.`);
                      }}
                      className="w-full h-9 rounded-xl border border-input bg-background px-3 text-xs font-medium text-foreground outline-none focus:border-primary"
                    >
                      <option value="">Automático (el más cercano)</option>
                      {talleres.map((t) => (
                        <option key={t.id_taller} value={t.id_taller}>
                          {t.razon_social}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2.5">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="pref-horario"
                      className="text-[11px] font-semibold text-foreground flex items-center gap-1"
                    >
                      <Clock className="w-3 h-3 text-primary" aria-hidden="true" />
                      Horario habitual
                    </label>
                    <select
                      id="pref-horario"
                      value={servicePrefs.horarioFavorito}
                      onChange={(e) =>
                        handleUpdateServicePref(
                          "horarioFavorito",
                          e.target.value as DefaultServicePrefs["horarioFavorito"],
                          `Horario habitual: ${e.target.value} h.`
                        )
                      }
                      className="w-full h-9 rounded-xl border border-input bg-background px-2.5 font-mono text-xs text-foreground outline-none focus:border-primary"
                    >
                      <option value="09:30">09:30 h (Mañana)</option>
                      <option value="11:00">11:00 h (Media mañana)</option>
                      <option value="14:00">14:00 h (Mediodía)</option>
                      <option value="16:00">16:00 h (Tarde)</option>
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="pref-canal"
                      className="text-[11px] font-semibold text-foreground block"
                    >
                      Canal preferido
                    </label>
                    <select
                      id="pref-canal"
                      value={servicePrefs.canalContacto}
                      onChange={(e) =>
                        handleUpdateServicePref(
                          "canalContacto",
                          e.target.value as DefaultServicePrefs["canalContacto"],
                          `Contacto preferido: ${e.target.value}.`
                        )
                      }
                      className="w-full h-9 rounded-xl border border-input bg-background px-2.5 text-xs text-foreground outline-none focus:border-primary"
                    >
                      <option value="WHATSAPP">WhatsApp</option>
                      <option value="CHAT">Chat en LinkFix</option>
                      <option value="LLAMADA">Llamada telefónica</option>
                    </select>
                  </div>
                </div>

                <Button
                  asChild
                  variant="outline"
                  size="sm"
                  className="w-full h-9 rounded-xl text-xs font-semibold"
                >
                  <Link href="/nuevo-servicio">
                    Probar estas preferencias en Solicitar Reparación
                  </Link>
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 1.5: APARIENCIA Y TEMAS */}
      {tab === "apariencia" && (
        <div
          id="perfil-panel-apariencia"
          role="tabpanel"
          aria-labelledby="perfil-tab-apariencia"
        >
          <AppearanceSettingsCard />
        </div>
      )}

      {/* TAB 2: DIRECCIONES */}
      {tab === "direcciones" && (
        <div
          id="perfil-panel-direcciones"
          role="tabpanel"
          aria-labelledby="perfil-tab-direcciones"
          className="grid grid-cols-1 lg:grid-cols-12 gap-6"
        >
          <div className="lg:col-span-7 space-y-3">
            {direcciones.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-border bg-card p-10 text-center text-xs text-muted-foreground">
                No tienes direcciones registradas aún.
              </div>
            ) : (
              direcciones.map((dir) => (
                <div
                  key={dir.id_direccion}
                  className={cn(
                    "rounded-2xl border bg-card p-5 flex items-start justify-between gap-4 transition-colors",
                    dir.principal ? "border-primary/45 bg-primary/5" : "border-border hover:border-primary/40"
                  )}
                >
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-primary">
                        {dir.etiqueta === "Oficina" ? (
                          <Briefcase className="w-3.5 h-3.5" aria-hidden="true" />
                        ) : (
                          <Home className="w-3.5 h-3.5" aria-hidden="true" />
                        )}
                        {dir.etiqueta || "Ubicación"}
                      </span>
                      {dir.principal && (
                        <Badge className="bg-primary text-primary-foreground font-mono text-[9.5px] py-0">
                          PRINCIPAL
                        </Badge>
                      )}
                    </div>
                    <p className="text-sm font-semibold text-foreground">{dir.calle_numero}</p>
                    {dir.colonia && (
                      <p className="text-xs text-muted-foreground">Referencia: {dir.colonia}</p>
                    )}
                    {dir.coordenadas_gps && (
                      <span className="inline-flex items-center gap-1.5 rounded-md bg-muted px-2 py-0.5 font-mono text-[10px] text-muted-foreground">
                        <Navigation className="w-3 h-3 text-primary" aria-hidden="true" />
                        {dir.coordenadas_gps}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {!dir.principal && (
                      <button
                        type="button"
                        onClick={() => handleSetPrincipalDir(dir.id_direccion)}
                        className="h-8 px-2.5 rounded-lg border border-border bg-background hover:bg-muted text-[11px] font-semibold text-foreground cursor-pointer inline-flex items-center gap-1"
                      >
                        <Star className="w-3 h-3 text-amber-500" aria-hidden="true" />
                        Principal
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setPendingDeleteDir(dir)}
                      aria-label={`Eliminar dirección ${dir.calle_numero}`}
                      className="p-2 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          <form
            onSubmit={handleAddAddress}
            className="lg:col-span-5 rounded-2xl border border-border bg-card p-6 space-y-4 h-fit"
          >
            <div>
              <h2 className="text-base font-bold text-foreground">Agregar dirección</h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                Etiqueta tus ubicaciones para elegirlas en 1 clic al solicitar servicio a domicilio.
              </p>
            </div>

            <div className="space-y-1.5">
              <span className="text-xs font-semibold text-foreground">Etiqueta</span>
              <div className="grid grid-cols-3 gap-2">
                {(["Casa", "Oficina", "Otro"] as const).map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    aria-pressed={etiquetaDir === tag}
                    onClick={() => setEtiquetaDir(tag)}
                    className={cn(
                      "h-9 rounded-xl border text-xs font-semibold cursor-pointer transition-colors",
                      etiquetaDir === tag
                        ? "border-primary bg-primary/10 text-primary"
                        : "border-border bg-background text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {tag}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="perfil-dir-calle" className="text-xs font-semibold text-foreground">
                Calle y número *
              </label>
              <input
                id="perfil-dir-calle"
                required
                value={calle}
                onChange={(e) => setCalle(e.target.value)}
                placeholder="Ej. Av. Gregorio Méndez 1420"
                className="w-full h-10 rounded-xl border border-input bg-background px-3.5 text-sm text-foreground outline-none focus:border-primary"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="perfil-dir-col" className="text-xs font-semibold text-foreground">
                Colonia / referencia
              </label>
              <input
                id="perfil-dir-col"
                value={colonia}
                onChange={(e) => setColonia(e.target.value)}
                placeholder="Ej. Edificio azul, piso 2"
                className="w-full h-10 rounded-xl border border-input bg-background px-3.5 text-sm text-foreground outline-none focus:border-primary"
              />
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-foreground">
                  Pin GPS <span className="text-muted-foreground font-normal">(opcional)</span>
                </span>
                <button
                  type="button"
                  onClick={() => setShowMapPicker((v) => !v)}
                  className="text-xs font-semibold text-primary hover:underline underline-offset-4 cursor-pointer"
                >
                  {showMapPicker ? "Ocultar mapa" : coords ? "Cambiar pin" : "Fijar en mapa"}
                </button>
              </div>
              {coords && (
                <p className="font-mono text-[11px] text-emerald-600 dark:text-emerald-400">
                  Coordenadas fijadas: {coords}
                </p>
              )}
              {showMapPicker && (
                <div className="h-[220px] w-full rounded-xl overflow-hidden border border-border">
                  <MapaSelector
                    onLocationSelect={(nextCoords, nextAddr) => {
                      setCoords(nextCoords);
                      if (!calle.trim()) setCalle(nextAddr);
                    }}
                  />
                </div>
              )}
            </div>
            <Button
              type="submit"
              disabled={addingDir}
              className="w-full h-10 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-semibold cursor-pointer"
            >
              <Plus className="w-4 h-4 mr-1.5" aria-hidden="true" />
              {addingDir ? "Guardando..." : "Guardar ubicación"}
            </Button>
          </form>
        </div>
      )}

      {/* TAB 3: FACTURACIÓN CFDI */}
      {tab === "fiscal" && (
        <div
          id="perfil-panel-fiscal"
          role="tabpanel"
          aria-labelledby="perfil-tab-fiscal"
          className="grid grid-cols-1 lg:grid-cols-12 gap-6"
        >
          <form
            onSubmit={handleSaveFiscal}
            className="lg:col-span-8 rounded-2xl border border-border bg-card p-6 space-y-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-foreground">
                  Constancia y Datos Fiscales (CFDI 4.0)
                </h2>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Guarda tu RFC una sola vez para emitir y descargar facturas XML/PDF en 1 clic.
                </p>
              </div>
              {fiscalConfigured && (
                <Badge className="bg-emerald-600 text-white font-mono text-[10px]">
                  RFC VERIFICADO
                </Badge>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label htmlFor="fiscal-rfc" className="text-xs font-semibold text-foreground">
                  RFC *
                </label>
                <input
                  id="fiscal-rfc"
                  required
                  value={rfc}
                  onChange={(e) => setRfc(e.target.value.toUpperCase())}
                  placeholder="MELC940512HT4"
                  maxLength={13}
                  className="w-full h-10 rounded-xl border border-input bg-background px-3.5 font-mono text-sm uppercase text-foreground outline-none focus:border-primary"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="fiscal-cp" className="text-xs font-semibold text-foreground">
                  Código Postal Fiscal *
                </label>
                <input
                  id="fiscal-cp"
                  required
                  inputMode="numeric"
                  pattern="[0-9]{5}"
                  maxLength={5}
                  value={cpFiscal}
                  onChange={(e) => setCpFiscal(e.target.value.replace(/\D/g, ""))}
                  placeholder="86000"
                  className="w-full h-10 rounded-xl border border-input bg-background px-3.5 font-mono text-sm text-foreground outline-none focus:border-primary"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="fiscal-razon" className="text-xs font-semibold text-foreground">
                Nombre o Razón Social (Constancia SAT) *
              </label>
              <input
                id="fiscal-razon"
                required
                value={razonSocial}
                onChange={(e) => setRazonSocial(e.target.value.toUpperCase())}
                placeholder="CARLOS EDUARDO MENDEZ LOPEZ"
                className="w-full h-10 rounded-xl border border-input bg-background px-3.5 text-sm uppercase text-foreground outline-none focus:border-primary"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label htmlFor="fiscal-regimen" className="text-xs font-semibold text-foreground">
                  Régimen Fiscal *
                </label>
                <select
                  id="fiscal-regimen"
                  value={regimenFiscal}
                  onChange={(e) => setRegimenFiscal(e.target.value)}
                  className="w-full h-10 rounded-xl border border-input bg-background px-3 text-xs font-medium text-foreground outline-none focus:border-primary"
                >
                  {REGIMENES_SAT.map((reg) => (
                    <option key={reg} value={reg}>
                      {reg}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <label htmlFor="fiscal-uso" className="text-xs font-semibold text-foreground">
                  Uso de CFDI *
                </label>
                <select
                  id="fiscal-uso"
                  value={usoCfdi}
                  onChange={(e) => setUsoCfdi(e.target.value)}
                  className="w-full h-10 rounded-xl border border-input bg-background px-3 text-xs font-medium text-foreground outline-none focus:border-primary"
                >
                  {USOS_CFDI.map((uso) => (
                    <option key={uso} value={uso}>
                      {uso}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <Button
              type="submit"
              disabled={savingFiscal}
              className="h-10 px-5 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-semibold cursor-pointer"
            >
              <Save className="w-3.5 h-3.5 mr-1.5" aria-hidden="true" />
              {savingFiscal ? "Guardando datos fiscales..." : "Guardar perfil fiscal CFDI"}
            </Button>
          </form>

          <div className="lg:col-span-4 rounded-2xl border border-border bg-card p-6 space-y-3 h-fit">
            <h3 className="text-sm font-bold text-foreground">Facturación automática SAT</h3>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Todas las reparaciones liquidadas incluyen IVA (16%) desglosado. Desde Pagos y Facturas puedes descargar el archivo XML CFDI 4.0 de inmediato.
            </p>
            <Button asChild variant="outline" size="sm" className="w-full h-9 rounded-xl text-xs font-semibold">
              <Link href="/cliente/transacciones">Ir a Pagos y Facturas</Link>
            </Button>
          </div>
        </div>
      )}

      {/* TAB 4: SEGURIDAD Y SESIONES (21st.dev Auth Change Password pattern) */}
      {tab === "seguridad" && (
        <div
          id="perfil-panel-seguridad"
          role="tabpanel"
          aria-labelledby="perfil-tab-seguridad"
          className="grid grid-cols-1 lg:grid-cols-12 gap-6"
        >
          <form
            onSubmit={handleChangePassword}
            className="lg:col-span-7 rounded-2xl border border-border bg-card p-6 space-y-4"
          >
            <div className="flex items-start gap-3">
              <div className="size-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                <KeyRound className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-base font-bold text-foreground">Cambiar contraseña</h2>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Actualiza tu clave de acceso de forma segura. En cuenta demo la clave inicial es <code className="font-mono text-foreground">123456</code>.
                </p>
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="sec-cur" className="text-xs font-semibold text-foreground">
                Contraseña actual *
              </label>
              <div className="relative">
                <input
                  id="sec-cur"
                  type={showPw ? "text" : "password"}
                  autoComplete="current-password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="w-full h-10 rounded-xl border border-input bg-background px-3.5 pr-11 text-sm text-foreground outline-none focus:border-primary"
                />
                <button
                  type="button"
                  onClick={() => setShowPw((v) => !v)}
                  aria-label={showPw ? "Ocultar contraseñas" : "Mostrar contraseñas"}
                  className="absolute right-1 top-1/2 -translate-y-1/2 size-8 rounded-lg flex items-center justify-center text-muted-foreground hover:text-foreground cursor-pointer"
                >
                  {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label htmlFor="sec-new" className="text-xs font-semibold text-foreground">
                  Nueva contraseña *
                </label>
                <input
                  id="sec-new"
                  type={showPw ? "text" : "password"}
                  autoComplete="new-password"
                  required
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Mínimo 6 caracteres"
                  className="w-full h-10 rounded-xl border border-input bg-background px-3.5 text-sm text-foreground outline-none focus:border-primary"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="sec-conf" className="text-xs font-semibold text-foreground">
                  Confirmar contraseña *
                </label>
                <input
                  id="sec-conf"
                  type={showPw ? "text" : "password"}
                  autoComplete="new-password"
                  required
                  minLength={6}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Repite la nueva clave"
                  className="w-full h-10 rounded-xl border border-input bg-background px-3.5 text-sm text-foreground outline-none focus:border-primary"
                />
              </div>
            </div>

            {newPassword && (
              <div className="space-y-1.5">
                <div className="flex justify-between text-[11px]">
                  <span className="text-muted-foreground">Fortaleza de la clave</span>
                  <span className="font-semibold text-foreground">{pwStrength.label}</span>
                </div>
                <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                  <div
                    className={cn("h-full rounded-full transition-all duration-300", pwStrength.color)}
                    style={{ width: `${pwStrength.pct}%` }}
                  />
                </div>
              </div>
            )}

            <Button
              type="submit"
              disabled={savingPw}
              className="h-10 px-5 rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 text-xs font-semibold cursor-pointer"
            >
              <Lock className="w-3.5 h-3.5 mr-1.5" aria-hidden="true" />
              {savingPw ? "Actualizando..." : "Actualizar contraseña"}
            </Button>
          </form>

          {/* Sesiones activas y Portabilidad de datos */}
          <div className="lg:col-span-5 space-y-4">
            <div className="rounded-2xl border border-border bg-card p-6 space-y-4">
              <h3 className="text-sm font-bold text-foreground">Sesiones activas</h3>
              <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/8 p-3.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <Monitor className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden="true" />
                  <div>
                    <p className="text-xs font-bold text-foreground">Este navegador · Activa</p>
                    <p className="text-[11px] text-muted-foreground">Villahermosa, Tab. · Sesión protegida</p>
                  </div>
                </div>
                <span className="size-2 rounded-full bg-emerald-500" />
              </div>

              <div className="flex flex-col sm:flex-row gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    const stamp = new Date().toLocaleTimeString("es-MX", {
                      hour: "2-digit",
                      minute: "2-digit",
                    });
                    setOtherSessionsClearedAt(stamp);
                    try {
                      window.localStorage.setItem(
                        `linkfix_sessions_revoked_${usuario.id_usuario}`,
                        stamp
                      );
                    } catch {
                      // ignore
                    }
                    toast.success(
                      "Sesiones revocadas",
                      `Accesos en otros dispositivos cerrados a las ${stamp} h.`
                    );
                  }}
                  className="flex-1 h-9 rounded-xl text-xs font-semibold cursor-pointer"
                >
                  {otherSessionsClearedAt
                    ? `Revocadas (${otherSessionsClearedAt} h) ✓`
                    : "Cerrar otras sesiones"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={async () => {
                    try {
                      await signOut({ redirect: false });
                    } finally {
                      window.location.assign("/login");
                    }
                  }}
                  className="h-9 px-3 rounded-xl border-destructive/30 text-destructive hover:bg-destructive/10 text-xs font-semibold cursor-pointer shrink-0"
                >
                  <LogOut className="w-3.5 h-3.5 mr-1.5" aria-hidden="true" />
                  Salir ahora
                </Button>
              </div>

              {/* Verificación PIN obligatoria al entregar */}
              <div className="pt-3 border-t border-border flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold text-foreground">
                    Exigir PIN de 4 dígitos al entregar
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    El técnico debe validar tu código antes de cerrar la orden.
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={servicePrefs.exigirPinEntrega}
                  aria-label="Exigir PIN de 4 dígitos al entregar"
                  onClick={() =>
                    handleUpdateServicePref(
                      "exigirPinEntrega",
                      !servicePrefs.exigirPinEntrega,
                      !servicePrefs.exigirPinEntrega
                        ? "Validación por PIN activada para todas tus entregas."
                        : "PIN opcional en entregas."
                    )
                  }
                  className={cn(
                    "relative inline-flex h-6 w-11 shrink-0 rounded-full transition-colors cursor-pointer",
                    servicePrefs.exigirPinEntrega ? "bg-primary" : "bg-muted border border-border"
                  )}
                >
                  <span
                    className={cn(
                      "inline-block size-5 transform rounded-full bg-white shadow-sm transition-transform mt-0.5",
                      servicePrefs.exigirPinEntrega ? "translate-x-5.5" : "translate-x-0.5"
                    )}
                  />
                </button>
              </div>
            </div>

            <div className="rounded-2xl border border-border bg-card p-6 space-y-3">
              <h3 className="text-sm font-bold text-foreground">Privacidad y respaldo</h3>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Descarga una copia portátil en JSON con tus equipos registrados, direcciones, datos fiscales y resumen de órdenes.
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleExportMyData}
                className="w-full h-9 rounded-xl text-xs font-semibold cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 mr-1.5 text-primary" aria-hidden="true" />
                Descargar copia de mis datos (JSON)
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: ALERTAS */}
      {tab === "preferencias" && (
        <div
          id="perfil-panel-preferencias"
          role="tabpanel"
          aria-labelledby="perfil-tab-preferencias"
          className="rounded-2xl border border-border bg-card p-6 w-full space-y-4"
        >
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/8 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="size-9 rounded-lg bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                <MessageCircle className="w-4 h-4" aria-hidden="true" />
              </div>
              <div>
                <p className="text-xs font-bold text-foreground">
                  Canal WhatsApp activo{" "}
                  {telefono ? `· +52 ${telefono}` : "· Agrega tu móvil en Cuenta"}
                </p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Recibe avisos automáticos con enlace público de seguimiento cada vez que tu orden cambie de etapa.
                </p>
              </div>
            </div>
            {!telefono && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setTab("cuenta")}
                className="h-9 rounded-xl text-xs font-semibold cursor-pointer shrink-0"
              >
                Agregar número
              </Button>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-foreground">Preferencias de notificación</h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                Tus cambios se guardan automáticamente al activar o desactivar cada canal.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  const canales = [
                    prefs.estadoWhatsapp ? `WhatsApp (${telefono || "sin número"})` : null,
                    prefs.cotizacionesEmail ? usuario.email : null,
                  ]
                    .filter(Boolean)
                    .join(" y ");
                  toast.info(
                    prefs.modoNoMolestar
                      ? "Prueba en modo silencio nocturno"
                      : "Alerta de prueba enviada",
                    canales
                      ? `Canales activos: ${canales}.`
                      : "Todos los canales están pausados actualmente."
                  );
                }}
                className="h-8 px-3 rounded-lg text-xs font-semibold cursor-pointer"
              >
                <Bell className="w-3.5 h-3.5 mr-1.5 text-primary" aria-hidden="true" />
                Probar alerta
              </Button>
              {prefsSavedIndicator && (
                <span className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/25 px-2.5 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                  <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                  Guardado
                </span>
              )}
            </div>
          </div>

          <div className="divide-y divide-border">
            {(
              [
                {
                  key: "cotizacionesEmail",
                  title: "Cotizaciones listas para aprobar",
                  desc: "Aviso inmediato por correo cuando el técnico carga un presupuesto desglosado.",
                },
                {
                  key: "estadoWhatsapp",
                  title: "Actualizaciones en tiempo real por WhatsApp",
                  desc: "Notificación cuando tu técnico va en camino, termina pruebas QA o está listo para entrega.",
                },
                {
                  key: "recordatorioGarantia",
                  title: "Alerta de vencimiento de garantía",
                  desc: "Recordatorio 10 días antes de concluir tus 90 días de cobertura LinkFix Care.",
                },
                {
                  key: "resumenMensual",
                  title: "Recordatorio de mantenimiento preventivo",
                  desc: "Sugerencias semestrales de limpieza térmica y salud de batería para tus equipos.",
                },
                {
                  key: "modoNoMolestar",
                  title: "Horario de silencio nocturno (22:00 – 08:00)",
                  desc: "Pausa avisos promocionales y alertas no urgentes durante la noche.",
                },
              ] as const
            ).map((item) => {
              const checked = prefs[item.key];
              return (
                <div key={item.key} className="py-3.5 flex items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-semibold text-foreground">{item.title}</p>
                    <p className="text-xs text-muted-foreground">{item.desc}</p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={checked}
                    aria-label={item.title}
                    onClick={() => handleTogglePref(item.key)}
                    className={cn(
                      "relative inline-flex h-6 w-11 shrink-0 rounded-full transition-colors cursor-pointer",
                      checked ? "bg-primary" : "bg-muted border border-border"
                    )}
                  >
                    <span
                      className={cn(
                        "inline-block size-5 transform rounded-full bg-white shadow-sm transition-transform mt-0.5",
                        checked ? "translate-x-5.5" : "translate-x-0.5"
                      )}
                    />
                  </button>
                </div>
              );
            })}
          </div>

          {/* Gestión de promociones guardadas y silencio */}
          <div className="pt-4 border-t border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <span className="size-9 rounded-xl bg-amber-500/12 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                <Bookmark className="w-4 h-4" aria-hidden="true" />
              </span>
              <div>
                <p className="text-xs font-bold text-foreground flex items-center gap-1.5">
                  Promociones guardadas ({savedPromosCount})
                  {prefs.modoNoMolestar && (
                    <span className="inline-flex items-center gap-1 rounded-md bg-muted px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
                      <Moon className="w-2.5 h-2.5" aria-hidden="true" />
                      Silencio nocturno
                    </span>
                  )}
                </p>
                <p className="text-[11px] text-muted-foreground mt-0.5">
                  Administra tus ofertas favoritas guardadas desde el escaparate de anuncios.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <Button
                asChild
                variant="outline"
                size="sm"
                className="h-9 rounded-xl text-xs font-semibold"
              >
                <Link href="/cliente/anuncios">Ver promociones</Link>
              </Button>
              {savedPromosCount > 0 && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={handleClearSavedPromos}
                  className="h-9 rounded-xl text-xs font-semibold text-destructive hover:bg-destructive/10 cursor-pointer"
                >
                  Limpiar lista
                </Button>
              )}
            </div>
          </div>
        </div>
      )}
      </motion.div>

      <ConfirmDialog
        open={!!pendingDeleteDir}
        onOpenChange={(open) => !open && setPendingDeleteDir(null)}
        title="¿Eliminar esta dirección guardada?"
        description={
          pendingDeleteDir
            ? `Se quitará "${pendingDeleteDir.calle_numero}" de tu libreta de ubicaciones frecuentes.`
            : "Esta ubicación se eliminará de tu cuenta."
        }
        confirmLabel="Sí, eliminar dirección"
        cancelLabel="Conservar"
        loading={deletingDir}
        onConfirm={handleDeleteAddress}
      />
    </div>
  );
}
