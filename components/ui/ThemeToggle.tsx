"use client";

import * as React from "react";
import { Check, Monitor, Moon, Palette, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import {
  APP_THEMES,
  applyThemeToDom,
  isDarkTheme,
  resolveEffectiveTheme,
  type AppThemeId,
} from "@/lib/themes";
import { cn } from "@/lib/utils";

export function ThemeToggle() {
  const { theme, setTheme, resolvedTheme } = useTheme();
  const [open, setOpen] = React.useState(false);
  const containerRef = React.useRef<HTMLDivElement>(null);

  const mounted = React.useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );

  React.useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  if (!mounted) {
    return (
      <div className="h-10 w-10 sm:h-9 sm:w-9 rounded-xl sm:rounded-lg border border-border bg-muted/60 animate-pulse shrink-0" />
    );
  }

  const selectedId = (theme || "system") as AppThemeId;
  const effectiveId = resolveEffectiveTheme(resolvedTheme || theme);
  const activeMeta =
    APP_THEMES.find((t) => t.id === effectiveId) ?? APP_THEMES[1];
  const isDark = isDarkTheme(effectiveId);

  const handleSelect = (id: AppThemeId) => {
    applyThemeToDom(id);
    setTheme(id);
    setOpen(false);
  };

  return (
    <div ref={containerRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Cambiar tema visual (actual: ${activeMeta.label})`}
        title={`Tema: ${activeMeta.label}`}
        className={cn(
          "relative flex items-center justify-center gap-1.5 h-10 sm:h-9 px-2.5 rounded-xl sm:rounded-lg border border-border bg-card hover:bg-muted text-foreground transition-colors cursor-pointer shrink-0",
          open && "border-primary/50 bg-muted"
        )}
      >
        <span
          className="size-2.5 rounded-full border border-foreground/15 shrink-0"
          style={{ backgroundColor: activeMeta.preview.primary }}
          aria-hidden="true"
        />
        {isDark ? (
          <Moon className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
        ) : (
          <Sun className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
        )}
      </button>

      {open && (
        <div
          role="menu"
          aria-label="Selector de tema visual"
          className="absolute right-0 mt-2 w-60 rounded-2xl border border-border bg-popover text-popover-foreground shadow-xl p-2 z-50"
        >
          <div className="flex items-center gap-1.5 px-2.5 py-1.5 border-b border-border mb-1">
            <Palette className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
            <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
              Tema visual
            </span>
          </div>

          <div className="space-y-0.5">
            {APP_THEMES.map((item) => {
              const isSelected = selectedId === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="menuitemradio"
                  aria-checked={isSelected}
                  onClick={() => handleSelect(item.id)}
                  className={cn(
                    "w-full flex items-center justify-between gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs transition-colors cursor-pointer",
                    isSelected
                      ? "bg-primary/12 text-foreground font-semibold"
                      : "text-popover-foreground hover:bg-muted/70"
                  )}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    {item.id === "system" ? (
                      <span className="size-5 rounded-md border border-border bg-muted flex items-center justify-center shrink-0">
                        <Monitor className="w-3 h-3 text-muted-foreground" aria-hidden="true" />
                      </span>
                    ) : (
                      <span
                        className="size-5 rounded-md border flex items-center justify-center shrink-0"
                        style={{
                          backgroundColor: item.preview.bg,
                          borderColor: item.preview.border,
                        }}
                        aria-hidden="true"
                      >
                        <span
                          className="size-2.5 rounded-full"
                          style={{ backgroundColor: item.preview.primary }}
                        />
                      </span>
                    )}
                    <span className="truncate">{item.label}</span>
                  </span>
                  {isSelected && (
                    <Check className="w-3.5 h-3.5 text-primary shrink-0" aria-hidden="true" />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
