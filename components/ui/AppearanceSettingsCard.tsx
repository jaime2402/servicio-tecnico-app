"use client";

import { useState, useEffect, useSyncExternalStore } from "react";
import { useTheme } from "next-themes";
import { motion } from "framer-motion";
import {
  Check,
  Contrast,
  LayoutGrid,
  Monitor,
  Moon,
  Palette,
  RotateCcw,
  Sparkles,
  Sun,
  Type,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/components/ui/ToastProvider";
import {
  APP_THEMES,
  applyThemeToDom,
  DEFAULT_UI_PREFS,
  readUiDisplayPrefs,
  saveUiDisplayPrefs,
  type AppThemeId,
  type UiDisplayPrefs,
} from "@/lib/themes";
import { cn } from "@/lib/utils";

export default function AppearanceSettingsCard() {
  const { theme, setTheme } = useTheme();
  const toast = useToast();
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );

  const [prefs, setPrefs] = useState<UiDisplayPrefs>(DEFAULT_UI_PREFS);

  useEffect(() => {
    const raf = window.requestAnimationFrame(() => {
      setPrefs(readUiDisplayPrefs());
    });
    return () => window.cancelAnimationFrame(raf);
  }, []);

  const activeTheme = mounted ? ((theme as AppThemeId) || "system") : "system";
  const activeMeta = APP_THEMES.find((t) => t.id === activeTheme) || APP_THEMES[0];

  const handleSelectTheme = (id: AppThemeId, label: string) => {
    applyThemeToDom(id);
    setTheme(id);
    toast.success(
      `Tema "${label}" aplicado`,
      "Los colores, tarjetas y mapas se actualizaron en tiempo real."
    );
  };

  const updatePref = <K extends keyof UiDisplayPrefs>(
    key: K,
    value: UiDisplayPrefs[K],
    label: string
  ) => {
    const next = { ...prefs, [key]: value };
    setPrefs(next);
    saveUiDisplayPrefs(next);
    toast.success("Ajuste aplicado", label);
  };

  const handleResetAll = () => {
    applyThemeToDom("system");
    setTheme("system");
    setPrefs(DEFAULT_UI_PREFS);
    saveUiDisplayPrefs(DEFAULT_UI_PREFS);
    toast.info(
      "Apariencia restablecida",
      "Se restauró el tema automático y valores estándar."
    );
  };

  return (
    <div className="space-y-6">
      {/* Selector de Temas con mini-vistas previas en vivo */}
      <section className="rounded-2xl border border-border bg-card p-5 sm:p-6 space-y-5 shadow-2xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="size-10 rounded-xl bg-primary/12 text-primary flex items-center justify-center shrink-0">
              <Palette className="w-5 h-5" aria-hidden="true" />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-bold text-foreground">
                  Tema visual de LinkFix
                </h2>
                {mounted && (
                  <Badge
                    variant="outline"
                    className="font-mono text-[10px] border-primary/30 bg-primary/10 text-primary"
                  >
                    Activo: {activeMeta.label}
                  </Badge>
                )}
              </div>
              <p className="text-xs text-muted-foreground mt-0.5">
                Cambia la paleta completa de forma instantánea (superficies, acentos, controles nativos y mapas).
              </p>
            </div>
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleResetAll}
            className="h-9 px-3 rounded-xl text-xs font-semibold cursor-pointer w-fit shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5 mr-1.5" aria-hidden="true" />
            Restablecer
          </Button>
        </div>

        <div
          role="radiogroup"
          aria-label="Seleccionar tema visual"
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5"
        >
          {APP_THEMES.map((item) => {
            const isSelected = activeTheme === item.id;
            return (
              <motion.button
                key={item.id}
                type="button"
                role="radio"
                aria-checked={isSelected}
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.985 }}
                transition={{ duration: 0.16 }}
                onClick={() => handleSelectTheme(item.id, item.label)}
                className={cn(
                  "group relative rounded-2xl border p-3 text-left transition-all cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  isSelected
                    ? "border-primary bg-primary/10 ring-2 ring-primary/25 shadow-sm"
                    : "border-border bg-background hover:border-primary/45"
                )}
              >
                {/* Mini-preview visual del portal */}
                <div
                  className="h-20 w-full rounded-xl overflow-hidden border flex mb-3 shadow-2xs"
                  style={{
                    backgroundColor: item.preview.bg,
                    borderColor: item.preview.border,
                  }}
                >
                  <div
                    className="w-1/4 h-full p-1.5 flex flex-col gap-1 border-r"
                    style={{
                      backgroundColor: item.preview.sidebar,
                      borderColor: item.preview.border,
                    }}
                  >
                    <span
                      className="size-2.5 rounded-sm block"
                      style={{ backgroundColor: item.preview.primary }}
                    />
                    <span
                      className="h-1.5 w-full rounded-full block opacity-35"
                      style={{ backgroundColor: item.preview.text }}
                    />
                    <span
                      className="h-1.5 w-3/4 rounded-full block opacity-20"
                      style={{ backgroundColor: item.preview.text }}
                    />
                  </div>
                  <div className="flex-1 p-2 flex flex-col justify-between">
                    <div className="flex items-center justify-between gap-1">
                      <span
                        className="h-2 w-12 rounded-full block opacity-75"
                        style={{ backgroundColor: item.preview.text }}
                      />
                      <span
                        className="h-3.5 px-1.5 rounded-md block"
                        style={{ backgroundColor: item.preview.primary }}
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      <div
                        className="h-8 rounded-lg border p-1.5 flex flex-col justify-between"
                        style={{
                          backgroundColor: item.preview.card,
                          borderColor: item.preview.border,
                        }}
                      >
                        <span
                          className="h-1.5 w-8 rounded-full block"
                          style={{ backgroundColor: item.preview.primary }}
                        />
                        <span
                          className="h-1 w-full rounded-full block opacity-25"
                          style={{ backgroundColor: item.preview.text }}
                        />
                      </div>
                      <div
                        className="h-8 rounded-lg border p-1.5 flex flex-col justify-between"
                        style={{
                          backgroundColor: item.preview.card,
                          borderColor: item.preview.border,
                        }}
                      >
                        <span
                          className="h-1.5 w-6 rounded-full block opacity-55"
                          style={{ backgroundColor: item.preview.text }}
                        />
                        <span
                          className="h-1 w-4/5 rounded-full block opacity-25"
                          style={{ backgroundColor: item.preview.text }}
                        />
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-foreground flex items-center gap-1.5">
                      {item.category === "auto" ? (
                        <Monitor className="w-3.5 h-3.5 text-primary shrink-0" aria-hidden="true" />
                      ) : item.category === "light" ? (
                        <Sun className="w-3.5 h-3.5 text-amber-500 shrink-0" aria-hidden="true" />
                      ) : (
                        <Moon className="w-3.5 h-3.5 text-primary shrink-0" aria-hidden="true" />
                      )}
                      <span className="truncate">{item.label}</span>
                    </p>
                    <p className="text-[11px] text-muted-foreground leading-snug mt-0.5 line-clamp-2">
                      {item.tagline}
                    </p>
                  </div>

                  {isSelected && (
                    <span className="size-5 rounded-full bg-primary text-primary-foreground flex items-center justify-center shrink-0 mt-0.5">
                      <Check className="w-3 h-3" aria-hidden="true" />
                    </span>
                  )}
                </div>
              </motion.button>
            );
          })}
        </div>
      </section>

      {/* Preferencias Funcionales de Lectura, Densidad, Contraste y Animaciones */}
      <section className="rounded-2xl border border-border bg-card p-5 sm:p-6 space-y-4 shadow-2xs">
        <div>
          <h2 className="text-base font-bold text-foreground">
            Experiencia visual y accesibilidad
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            Cada ajuste modifica el portal en vivo y se conserva en tu navegador.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Escala tipográfica (3 niveles reales) */}
          <div className="rounded-xl border border-border bg-muted/30 p-4 space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-bold text-foreground">
              <Type className="w-4 h-4 text-primary" aria-hidden="true" />
              Tamaño de lectura
            </div>
            <p className="text-[11px] text-muted-foreground">
              Ajusta la escala tipográfica global de textos, botones y tablas.
            </p>
            <div className="grid grid-cols-3 gap-1.5 pt-1">
              {(
                [
                  { id: "small", label: "Compacto" },
                  { id: "normal", label: "Estándar" },
                  { id: "large", label: "Grande" },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={prefs.fontScale === opt.id}
                  onClick={() =>
                    updatePref("fontScale", opt.id, `Tamaño de lectura: ${opt.label}`)
                  }
                  className={cn(
                    "h-9 rounded-lg border text-xs font-semibold transition-all cursor-pointer",
                    prefs.fontScale === opt.id
                      ? "border-primary bg-primary text-primary-foreground shadow-2xs"
                      : "border-border bg-card text-muted-foreground hover:text-foreground"
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Densidad */}
          <div className="rounded-xl border border-border bg-muted/30 p-4 space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-bold text-foreground">
              <LayoutGrid className="w-4 h-4 text-primary" aria-hidden="true" />
              Densidad de espacio
            </div>
            <p className="text-[11px] text-muted-foreground">
              Compacta márgenes, tarjetas y tablas para mostrar más datos por pantalla.
            </p>
            <div className="grid grid-cols-2 gap-1.5 pt-1">
              {(
                [
                  { id: "comfortable", label: "Cómoda" },
                  { id: "compact", label: "Compacta" },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={prefs.density === opt.id}
                  onClick={() =>
                    updatePref("density", opt.id, `Densidad de espacio: ${opt.label}`)
                  }
                  className={cn(
                    "h-9 rounded-lg border text-xs font-semibold transition-all cursor-pointer",
                    prefs.density === opt.id
                      ? "border-primary bg-primary text-primary-foreground shadow-2xs"
                      : "border-border bg-card text-muted-foreground hover:text-foreground"
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Animaciones */}
          <div className="rounded-xl border border-border bg-muted/30 p-4 space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-bold text-foreground">
              <Sparkles className="w-4 h-4 text-primary" aria-hidden="true" />
              Fluidez y transiciones
            </div>
            <p className="text-[11px] text-muted-foreground">
              Alterna entre transiciones animadas con resorte o cambios instantáneos sin movimiento.
            </p>
            <div className="grid grid-cols-2 gap-1.5 pt-1">
              {(
                [
                  { id: "smooth", label: "Fluidas" },
                  { id: "reduced", label: "Reducidas" },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={prefs.motion === opt.id}
                  onClick={() =>
                    updatePref("motion", opt.id, `Animaciones: ${opt.label}`)
                  }
                  className={cn(
                    "h-9 rounded-lg border text-xs font-semibold transition-all cursor-pointer",
                    prefs.motion === opt.id
                      ? "border-primary bg-primary text-primary-foreground shadow-2xs"
                      : "border-border bg-card text-muted-foreground hover:text-foreground"
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Contraste */}
          <div className="rounded-xl border border-border bg-muted/30 p-4 space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-bold text-foreground">
              <Contrast className="w-4 h-4 text-primary" aria-hidden="true" />
              Contraste de bordes
            </div>
            <p className="text-[11px] text-muted-foreground">
              Refuerza el contorno de tarjetas, campos y textos secundarios para máxima nitidez.
            </p>
            <div className="grid grid-cols-2 gap-1.5 pt-1">
              {(
                [
                  { id: "normal", label: "Equilibrado" },
                  { id: "high", label: "Alto contraste" },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={prefs.contrast === opt.id}
                  onClick={() =>
                    updatePref("contrast", opt.id, `Contraste visual: ${opt.label}`)
                  }
                  className={cn(
                    "h-9 rounded-lg border text-xs font-semibold transition-all cursor-pointer",
                    prefs.contrast === opt.id
                      ? "border-primary bg-primary text-primary-foreground shadow-2xs"
                      : "border-border bg-card text-muted-foreground hover:text-foreground"
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
