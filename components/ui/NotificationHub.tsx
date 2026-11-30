"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import Link from "next/link";
import {
  Bell,
  Check,
  Moon,
  Trash2,
  ShieldAlert,
  CheckCircle2,
  Star,
  Wrench,
} from "lucide-react";
import { DND_STORAGE_KEY } from "@/lib/themes";

interface NotificationItem {
  id: string;
  title: string;
  description: string;
  time: string;
  type: "new_order" | "tech_assigned" | "opinion" | "completed";
  href?: string;
}

const STORAGE_READ_KEY = "linkfix_notif_read_ids";
const STORAGE_DISMISSED_KEY = "linkfix_notif_dismissed_ids";

function loadStoredIds(key: string): Set<string> {
  if (typeof window === "undefined") return new Set();
  try {
    const raw = window.sessionStorage.getItem(key);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed.map(String)) : new Set();
  } catch {
    return new Set();
  }
}

function saveStoredIds(key: string, ids: Set<string>) {
  try {
    window.sessionStorage.setItem(key, JSON.stringify(Array.from(ids)));
  } catch {
    // ignore storage errors
  }
}

export default function NotificationHub() {
  const [isOpen, setIsOpen] = useState(false);
  const [serverItems, setServerItems] = useState<NotificationItem[]>([]);
  const [readIds, setReadIds] = useState<Set<string>>(() => new Set());
  const [dismissedIds, setDismissedIds] = useState<Set<string>>(() => new Set());
  const [dndActive, setDndActive] = useState(false);

  const hubRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      setReadIds(loadStoredIds(STORAGE_READ_KEY));
      setDismissedIds(loadStoredIds(STORAGE_DISMISSED_KEY));
      try {
        setDndActive(window.localStorage.getItem(DND_STORAGE_KEY) === "1");
      } catch {
        // ignore
      }
    });
    const onDnd = (e: Event) => {
      const detail = (e as CustomEvent<boolean>).detail;
      setDndActive(Boolean(detail));
    };
    window.addEventListener("linkfix-dnd-change", onDnd);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("linkfix-dnd-change", onDnd);
    };
  }, []);

  const loadNotifications = useCallback(async () => {
    try {
      const res = await fetch("/api/notificaciones", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data.notifications)) {
        setServerItems(data.notifications);
      }
    } catch {
      // silencioso ante fallos transitorios
    }
  }, []);

  useEffect(() => {
    const initialTimer = window.setTimeout(() => {
      void loadNotifications();
    }, 0);
    const onStatusUpdated = () => {
      void loadNotifications();
    };
    window.addEventListener("linkfix:status-updated", onStatusUpdated);

    const interval = setInterval(() => {
      if (document.visibilityState === "visible") {
        void loadNotifications();
      }
    }, 5000);

    return () => {
      window.clearTimeout(initialTimer);
      window.removeEventListener("linkfix:status-updated", onStatusUpdated);
      clearInterval(interval);
    };
  }, [loadNotifications]);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (hubRef.current && !hubRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && isOpen) {
        event.stopPropagation();
        setIsOpen(false);
        triggerRef.current?.focus();
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  const visibleNotifications = serverItems.filter((n) => !dismissedIds.has(n.id));
  const unreadCount = visibleNotifications.filter((n) => !readIds.has(n.id)).length;

  const markAllAsRead = () => {
    setReadIds((prev) => {
      const next = new Set(prev);
      for (const n of visibleNotifications) next.add(n.id);
      saveStoredIds(STORAGE_READ_KEY, next);
      return next;
    });
  };

  const toggleRead = (id: string) => {
    setReadIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      saveStoredIds(STORAGE_READ_KEY, next);
      return next;
    });
  };

  const deleteNotification = (id: string) => {
    setDismissedIds((prev) => {
      const next = new Set(prev);
      next.add(id);
      saveStoredIds(STORAGE_DISMISSED_KEY, next);
      return next;
    });
  };

  const getIcon = (type: NotificationItem["type"]) => {
    switch (type) {
      case "new_order":
        return (
          <div className="size-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
            <ShieldAlert className="w-4 h-4" aria-hidden="true" />
          </div>
        );
      case "tech_assigned":
        return (
          <div className="size-8 rounded-lg bg-sky-500/10 text-sky-600 dark:text-sky-400 flex items-center justify-center">
            <Wrench className="w-4 h-4" aria-hidden="true" />
          </div>
        );
      case "completed":
        return (
          <div className="size-8 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
            <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
          </div>
        );
      case "opinion":
        return (
          <div className="size-8 rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center">
            <Star className="w-4 h-4" aria-hidden="true" />
          </div>
        );
    }
  };

  return (
    <div className="relative" ref={hubRef}>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => {
          setIsOpen((prev) => !prev);
          loadNotifications();
        }}
        className="relative flex items-center justify-center h-11 w-11 sm:h-9 sm:w-9 rounded-lg border border-border bg-background hover:bg-muted text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
        aria-label={
          unreadCount > 0
            ? `Abrir notificaciones (${unreadCount} sin leer)`
            : "Abrir notificaciones"
        }
        aria-expanded={isOpen}
        aria-haspopup="dialog"
      >
        <Bell className="w-4 h-4" aria-hidden="true" />
        {dndActive && (
          <span
            title="Horario de silencio activo"
            className="absolute -bottom-1 -right-1 size-4 rounded-full bg-amber-500 text-slate-950 flex items-center justify-center border border-card"
          >
            <Moon className="w-2.5 h-2.5" aria-hidden="true" />
          </span>
        )}
        {unreadCount > 0 && !dndActive && (
          <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 bg-destructive text-destructive-foreground font-mono text-[10px] font-bold rounded-full flex items-center justify-center border border-card tabular-nums">
            {unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div
          role="dialog"
          aria-label="Centro de notificaciones en vivo"
          className="max-sm:fixed max-sm:inset-x-3 max-sm:top-16 max-sm:w-auto sm:absolute sm:right-0 sm:mt-2.5 sm:w-[372px] bg-popover text-popover-foreground rounded-2xl border border-border shadow-xl z-50 overflow-hidden overscroll-contain"
        >
          <div className="px-4 py-3 border-b border-border flex items-center justify-between gap-2 bg-muted/40">
            <div>
              <div className="flex items-center gap-1.5">
                <h3 className="text-xs font-bold text-foreground">Notificaciones en vivo</h3>
                {dndActive && (
                  <span className="inline-flex items-center gap-1 rounded-md bg-amber-500/15 px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase text-amber-700 dark:text-amber-400">
                    <Moon className="w-2.5 h-2.5" aria-hidden="true" />
                    Silencio
                  </span>
                )}
              </div>
              <p className="font-mono text-[11px] text-muted-foreground mt-0.5 tabular-nums">
                {unreadCount} sin leer
              </p>
            </div>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={markAllAsRead}
                className="inline-flex items-center h-8 px-2.5 rounded-lg text-xs font-semibold text-primary hover:bg-primary/10 transition-colors cursor-pointer"
              >
                Marcar leídas
              </button>
            )}
          </div>

          <div className="max-h-[min(340px,62dvh)] overflow-y-auto overscroll-contain divide-y divide-border">
            {visibleNotifications.length === 0 ? (
              <div className="py-10 text-center space-y-1.5">
                <Bell className="w-6 h-6 text-muted-foreground/50 mx-auto" aria-hidden="true" />
                <p className="text-xs font-semibold text-muted-foreground">Bandeja despejada</p>
              </div>
            ) : (
              visibleNotifications.map((item) => {
                const isRead = readIds.has(item.id);
                return (
                  <div
                    key={item.id}
                    className={`p-3.5 flex items-start gap-3 transition-colors hover:bg-muted/40 relative group ${
                      !isRead ? "bg-primary/[0.04]" : ""
                    }`}
                  >
                    <div className="shrink-0 mt-0.5">{getIcon(item.type)}</div>

                    <Link
                      href={item.href || "#"}
                      onClick={() => {
                        setReadIds((prev) => {
                          const next = new Set(prev).add(item.id);
                          saveStoredIds(STORAGE_READ_KEY, next);
                          return next;
                        });
                        setIsOpen(false);
                      }}
                      className="flex-1 min-w-0 pr-1 block"
                    >
                      <div className="flex items-center gap-1.5">
                        <p
                          className={`text-xs font-semibold truncate ${
                            !isRead ? "text-foreground" : "text-muted-foreground"
                          }`}
                        >
                          {item.title}
                        </p>
                        {!isRead && (
                          <span className="size-1.5 bg-primary rounded-full shrink-0" />
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground leading-snug mt-0.5 line-clamp-2">
                        {item.description}
                      </p>
                      <span className="font-mono text-[11px] text-muted-foreground/85 block mt-1.5">
                        {item.time}
                      </span>
                    </Link>

                    <div className="flex items-center gap-1 shrink-0 pt-0.5">
                      <button
                        type="button"
                        onClick={() => toggleRead(item.id)}
                        className={`inline-flex items-center justify-center size-8 rounded-lg border transition-colors cursor-pointer ${
                          isRead
                            ? "bg-card text-muted-foreground border-border hover:text-primary"
                            : "bg-primary text-primary-foreground border-primary"
                        }`}
                        title={isRead ? "Marcar no leída" : "Marcar leída"}
                        aria-label={isRead ? "Marcar no leída" : "Marcar leída"}
                      >
                        <Check className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteNotification(item.id)}
                        className="inline-flex items-center justify-center size-8 rounded-lg border border-border bg-card text-muted-foreground hover:text-destructive hover:border-destructive/30 transition-colors cursor-pointer"
                        title="Eliminar"
                        aria-label="Eliminar notificación"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <div className="px-4 py-2.5 bg-muted/40 text-center border-t border-border">
            <span className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
              Centro de Alertas LinkFix · Esc para cerrar
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
