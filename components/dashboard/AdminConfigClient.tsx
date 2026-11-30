"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  BadgePercent,
  Clock,
  Loader2,
  Megaphone,
  Palette,
  Save,
  ShieldCheck,
  SlidersHorizontal,
  UserCog,
} from "lucide-react";
import { signOut } from "next-auth/react";
import AppearanceSettingsCard from "@/components/ui/AppearanceSettingsCard";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/ToastProvider";
import type { ConfigPlataforma } from "@/lib/mock-data";
import { cn } from "@/lib/utils";

type ConfigTab = "PLATAFORMA" | "APARIENCIA" | "CUENTA";

function Toggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cn(
        "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors cursor-pointer",
        checked ? "bg-primary border-primary" : "bg-muted border-border"
      )}
    >
      <motion.span
        layout
        transition={{ type: "spring", stiffness: 500, damping: 32 }}
        className={cn(
          "size-4.5 rounded-full bg-background shadow-sm",
          checked ? "ml-[22px]" : "ml-[3px]"
        )}
      />
    </button>
  );
}

export default function AdminConfigClient({
  initialConfig,
  adminNombre,
  adminEmail,
  adminNivel,
}: {
  initialConfig: ConfigPlataforma;
  adminNombre: string;
  adminEmail: string;
  adminNivel: string;
}) {
  const router = useRouter();
  const toast = useToast();
  const [tab, setTab] = useState<ConfigTab>("PLATAFORMA");
  const [cfg, setCfg] = useState<ConfigPlataforma>(initialConfig);
  const [saving, setSaving] = useState(false);
  const dirty = JSON.stringify(cfg) !== JSON.stringify(initialConfig);

  const update = <K extends keyof ConfigPlataforma>(key: K, value: ConfigPlataforma[K]) =>
    setCfg((prev) => ({ ...prev, [key]: value }));

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await fetch("/api/admin/configuracion", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(cfg),
      });
      const data = await res.json();
      if (res.ok) {
        setCfg(data.config);
        toast.success("Configuración guardada", data.message);
        router.refresh();
      } else {
        toast.error("Error", data.error || "No se pudieron guardar los cambios.");
      }
    } catch {
      toast.error("Error de conexión", "Intenta nuevamente.");
    } finally {
      setSaving(false);
    }
  };

  const inputCls =
    "w-full h-10 rounded-xl border border-input bg-background px-3 text-sm text-foreground outline-none focus:border-primary focus:ring-3 focus:ring-primary/15 tabular-nums";

  return (
    <div className="space-y-6 pb-8">
      <div className="space-y-1">
        <p className="font-mono text-[11px] font-semibold uppercase tracking-widest text-primary">
          Gobernanza · Apariencia · Cuenta
        </p>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
          Ajustes del administrador
        </h1>
        <p className="text-sm text-muted-foreground max-w-2xl">
          Define las políticas globales de la red (garantía, SLA, comisiones, registro) y personaliza tu tema visual.
        </p>
      </div>

      <div
        role="tablist"
        aria-label="Secciones de configuración"
        className="inline-flex flex-wrap items-center gap-1 rounded-xl bg-muted/70 p-1 w-fit border border-border/60"
      >
        {(
          [
            { id: "PLATAFORMA", label: "Políticas de plataforma", icon: SlidersHorizontal },
            { id: "APARIENCIA", label: "Temas y apariencia", icon: Palette },
            { id: "CUENTA", label: "Mi cuenta", icon: UserCog },
          ] as const
        ).map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(t.id)}
              className={cn(
                "relative h-9 px-3.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer",
                active ? "text-foreground" : "text-muted-foreground hover:text-foreground"
              )}
            >
              {active && (
                <motion.span
                  layoutId="admin-config-tab-pill"
                  transition={{ type: "spring", stiffness: 420, damping: 34 }}
                  aria-hidden="true"
                  className="absolute inset-0 rounded-lg bg-card border border-border shadow-2xs"
                />
              )}
              <Icon className="w-3.5 h-3.5 relative z-10 text-primary" aria-hidden="true" />
              <span className="relative z-10">{t.label}</span>
            </button>
          );
        })}
      </div>

      <motion.div
        key={tab}
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2 }}
      >
        {tab === "PLATAFORMA" && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <section className="rounded-2xl border border-border bg-card p-5 space-y-4 shadow-2xs">
                <h2 className="text-sm font-bold text-foreground flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-primary" aria-hidden="true" />
                  Garantía y nivel de servicio
                </h2>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label htmlFor="cfg-gar" className="text-xs font-semibold text-foreground">
                      Garantía estándar (días)
                    </label>
                    <input
                      id="cfg-gar"
                      type="number"
                      min={15}
                      max={365}
                      value={cfg.garantia_estandar_dias}
                      onChange={(e) => update("garantia_estandar_dias", Number(e.target.value))}
                      className={inputCls}
                    />
                  </div>
                  <div className="space-y-1">
                    <label htmlFor="cfg-sla" className="text-xs font-semibold text-foreground inline-flex items-center gap-1">
                      <Clock className="w-3 h-3" aria-hidden="true" />
                      SLA de asignación (h)
                    </label>
                    <input
                      id="cfg-sla"
                      type="number"
                      min={2}
                      max={168}
                      value={cfg.sla_horas}
                      onChange={(e) => update("sla_horas", Number(e.target.value))}
                      className={inputCls}
                    />
                  </div>
                </div>
                <p className="text-[11px] text-muted-foreground">
                  El SLA define cuántas horas puede permanecer una orden sin técnico antes de marcarse como alerta en Auditoría.
                </p>
              </section>

              <section className="rounded-2xl border border-border bg-card p-5 space-y-4 shadow-2xs">
                <h2 className="text-sm font-bold text-foreground flex items-center gap-2">
                  <BadgePercent className="w-4 h-4 text-primary" aria-hidden="true" />
                  Comisiones de técnicos
                </h2>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label htmlFor="cfg-cb" className="text-xs font-semibold text-foreground">
                      Comisión base (%)
                    </label>
                    <input
                      id="cfg-cb"
                      type="number"
                      min={10}
                      max={70}
                      value={cfg.comision_base_pct}
                      onChange={(e) => update("comision_base_pct", Number(e.target.value))}
                      className={inputCls}
                    />
                  </div>
                  <div className="space-y-1">
                    <label htmlFor="cfg-cbo" className="text-xs font-semibold text-foreground">
                      Con rating ≥ 4.8★ (%)
                    </label>
                    <input
                      id="cfg-cbo"
                      type="number"
                      min={cfg.comision_base_pct}
                      max={80}
                      value={cfg.comision_bono_pct}
                      onChange={(e) => update("comision_bono_pct", Number(e.target.value))}
                      className={inputCls}
                    />
                  </div>
                </div>
                <p className="text-[11px] text-muted-foreground">
                  Referencia aplicada a la estimación de comisiones en el historial del técnico y la plantilla del taller.
                </p>
              </section>
            </div>

            <section className="rounded-2xl border border-border bg-card shadow-2xs divide-y divide-border">
              <div className="p-5 flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-semibold text-foreground">Registro abierto de talleres</p>
                  <p className="text-xs text-muted-foreground">
                    Permite que nuevos talleres se afilien desde la página pública “Afiliar mi taller”.
                  </p>
                </div>
                <Toggle
                  label="Registro abierto de talleres"
                  checked={cfg.registro_talleres_abierto}
                  onChange={(v) => update("registro_talleres_abierto", v)}
                />
              </div>
              <div className="p-5 flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-semibold text-foreground">Exigir verificación KYB</p>
                  <p className="text-xs text-muted-foreground">
                    Los talleres sin RFC/documentos validados se marcan como pendientes en Centros LinkFix.
                  </p>
                </div>
                <Toggle
                  label="Exigir KYB"
                  checked={cfg.kyb_requerido}
                  onChange={(v) => update("kyb_requerido", v)}
                />
              </div>
              <div className="p-5 grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label htmlFor="cfg-mail" className="text-xs font-semibold text-foreground">
                    Correo de soporte público
                  </label>
                  <input
                    id="cfg-mail"
                    type="email"
                    value={cfg.soporte_email}
                    onChange={(e) => update("soporte_email", e.target.value)}
                    className={inputCls}
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="cfg-aviso" className="text-xs font-semibold text-foreground inline-flex items-center gap-1">
                    <Megaphone className="w-3 h-3" aria-hidden="true" />
                    Aviso global (banner en paneles)
                  </label>
                  <input
                    id="cfg-aviso"
                    type="text"
                    maxLength={180}
                    value={cfg.aviso_global}
                    onChange={(e) => update("aviso_global", e.target.value)}
                    placeholder="Ej. Mantenimiento programado el domingo 02:00–04:00"
                    className={inputCls}
                  />
                </div>
              </div>
            </section>

            <div className="sticky bottom-3 z-10 flex justify-end">
              <Button
                type="button"
                onClick={handleSave}
                disabled={saving || !dirty}
                className="h-11 px-5 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground text-sm font-semibold shadow-lg cursor-pointer"
              >
                {saving ? (
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                ) : (
                  <Save className="w-4 h-4 mr-2" aria-hidden="true" />
                )}
                {dirty ? "Guardar cambios" : "Sin cambios"}
              </Button>
            </div>
          </div>
        )}

        {tab === "APARIENCIA" && <AppearanceSettingsCard />}

        {tab === "CUENTA" && (
          <section className="rounded-2xl border border-border bg-card p-5 sm:p-6 space-y-5 shadow-2xs max-w-2xl">
            <div className="flex items-center gap-4">
              <span className="size-14 rounded-2xl bg-primary text-primary-foreground text-lg font-bold flex items-center justify-center">
                {adminNombre
                  .split(/\s+/)
                  .slice(0, 2)
                  .map((p) => p[0])
                  .join("")
                  .toUpperCase()}
              </span>
              <div>
                <p className="text-lg font-bold text-foreground">{adminNombre}</p>
                <p className="text-xs text-muted-foreground">{adminEmail}</p>
                <span className="mt-1 inline-flex rounded-md border border-primary/30 bg-primary/10 px-2 py-0.5 font-mono text-[10px] font-bold text-primary">
                  {adminNivel}
                </span>
              </div>
            </div>
            <div className="rounded-xl border border-border bg-muted/30 p-4 text-xs text-muted-foreground space-y-1">
              <p>
                Permisos: despacho global, gestión de planes y anuncios, KYB de sucursales, altas/bajas de usuarios y moderación de reseñas.
              </p>
              <p>Las sesiones se cierran de forma segura y compatible con acceso desde red local (LAN).</p>
            </div>
            <Button
              type="button"
              variant="outline"
              onClick={async () => {
                try {
                  await signOut({ redirect: false });
                } finally {
                  window.location.assign("/login");
                }
              }}
              className="h-10 rounded-xl border-destructive/30 text-destructive hover:bg-destructive/10 text-xs font-semibold cursor-pointer"
            >
              Cerrar sesión
            </Button>
          </section>
        )}
      </motion.div>
    </div>
  );
}
