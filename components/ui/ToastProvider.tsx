"use client";

import React, { createContext, useCallback, useContext, useState } from "react";
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";
import { cn } from "@/lib/utils";

type ToastTone = "success" | "error" | "info";

interface ToastItem {
  id: number;
  title: string;
  description?: string;
  tone: ToastTone;
}

interface ToastContextValue {
  notify: (input: Omit<ToastItem, "id">) => void;
  success: (title: string, description?: string) => void;
  error: (title: string, description?: string) => void;
  info: (title: string, description?: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

let toastSeq = 1;

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback(
    (input: Omit<ToastItem, "id">) => {
      const id = toastSeq++;
      setToasts((prev) => [...prev.slice(-3), { ...input, id }]);
      window.setTimeout(() => {
        dismiss(id);
      }, 4200);
    },
    [dismiss]
  );

  const success = useCallback(
    (title: string, description?: string) => notify({ title, description, tone: "success" }),
    [notify]
  );
  const error = useCallback(
    (title: string, description?: string) => notify({ title, description, tone: "error" }),
    [notify]
  );
  const info = useCallback(
    (title: string, description?: string) => notify({ title, description, tone: "info" }),
    [notify]
  );

  return (
    <ToastContext.Provider value={{ notify, success, error, info }}>
      {children}

      <div
        aria-live="polite"
        aria-atomic="false"
        className="fixed bottom-4 right-4 z-[120] flex flex-col gap-2 w-[min(360px,calc(100vw-2rem))] pointer-events-none print:hidden"
      >
        {toasts.map((item) => {
          const Icon =
            item.tone === "success"
              ? CheckCircle2
              : item.tone === "error"
                ? AlertCircle
                : Info;

          return (
            <div
              key={item.id}
              role={item.tone === "error" ? "alert" : "status"}
              className={cn(
                "pointer-events-auto rounded-2xl border bg-card/95 backdrop-blur-md p-3.5 shadow-lg flex items-start gap-3 animate-in fade-in-0 slide-in-from-bottom-2 duration-150",
                item.tone === "success"
                  ? "border-emerald-500/35"
                  : item.tone === "error"
                    ? "border-destructive/40"
                    : "border-primary/35"
              )}
            >
              <span
                className={cn(
                  "size-8 rounded-xl flex items-center justify-center shrink-0 mt-0.5",
                  item.tone === "success"
                    ? "bg-emerald-500/12 text-emerald-600 dark:text-emerald-400"
                    : item.tone === "error"
                      ? "bg-destructive/12 text-destructive"
                      : "bg-primary/12 text-primary"
                )}
              >
                <Icon className="w-4 h-4" aria-hidden="true" />
              </span>

              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-foreground leading-snug">
                  {item.title}
                </p>
                {item.description && (
                  <p className="text-xs text-muted-foreground mt-0.5 leading-snug">
                    {item.description}
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={() => dismiss(item.id)}
                aria-label="Cerrar notificación"
                className="p-1 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    return {
      notify: () => {},
      success: () => {},
      error: () => {},
      info: () => {},
    };
  }
  return ctx;
}
