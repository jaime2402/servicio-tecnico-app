"use client";

import * as React from "react";
import { ThemeProvider as NextThemesProvider, useTheme } from "next-themes";
import { MotionConfig } from "framer-motion";
import {
  applyThemeToDom,
  applyUiDisplayPrefsToDom,
  DEFAULT_UI_PREFS,
  readUiDisplayPrefs,
  type UiDisplayPrefs,
} from "@/lib/themes";

function ThemeSyncBridge({ children }: { children: React.ReactNode }) {
  const { theme, resolvedTheme } = useTheme();
  const [motionMode, setMotionMode] = React.useState<UiDisplayPrefs["motion"]>(
    DEFAULT_UI_PREFS.motion
  );

  // Aplicar tema de forma determinista (limpia clases previas y sincroniza data-theme + color-scheme)
  React.useEffect(() => {
    if (!theme && !resolvedTheme) return;
    applyThemeToDom(resolvedTheme || theme);
  }, [theme, resolvedTheme]);

  // Escuchar cambios de tema del SO cuando el usuario está en "system"
  React.useEffect(() => {
    if (theme !== "system") return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => applyThemeToDom("system");
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [theme]);

  // Hidratar y escuchar preferencias visuales globales (fuente, densidad, contraste, movimiento)
  React.useEffect(() => {
    const initial = readUiDisplayPrefs();
    applyUiDisplayPrefsToDom(initial);
    setMotionMode(initial.motion);

    const onPrefsChange = (e: Event) => {
      const detail = (e as CustomEvent<UiDisplayPrefs>).detail;
      const next = detail || readUiDisplayPrefs();
      applyUiDisplayPrefsToDom(next);
      setMotionMode(next.motion);
    };
    window.addEventListener("linkfix-ui-prefs-change", onPrefsChange);
    return () => window.removeEventListener("linkfix-ui-prefs-change", onPrefsChange);
  }, []);

  return (
    <MotionConfig reducedMotion={motionMode === "reduced" ? "always" : "user"}>
      {children}
    </MotionConfig>
  );
}

export function ThemeProvider({
  children,
  ...props
}: React.ComponentProps<typeof NextThemesProvider>) {
  return (
    <NextThemesProvider {...props}>
      <ThemeSyncBridge>{children}</ThemeSyncBridge>
    </NextThemesProvider>
  );
}
