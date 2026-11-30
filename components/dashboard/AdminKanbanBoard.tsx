"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Clock,
  GripVertical,
  Loader2,
  QrCode,
  Receipt,
  Sparkles,
  Wrench,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/components/ui/ToastProvider";
import type { AdminOrderRow } from "@/components/dashboard/AdminDashboardClient";
import { cn } from "@/lib/utils";

const KANBAN_COLUMNS = [
  {
    id: "RECIBIDO",
    label: "Recibidas",
    accent: "text-slate-600 dark:text-slate-300",
    dot: "bg-slate-400",
    icon: Sparkles,
    matches: (st: string) => st === "RECIBIDO" || st === "PENDIENTE",
  },
  {
    id: "TÉCNICO ASIGNADO",
    label: "Asignadas / Ruta",
    accent: "text-primary",
    dot: "bg-primary",
    icon: Clock,
    matches: (st: string) =>
      st === "TÉCNICO ASIGNADO" || st === "ASIGNADO" || st === "EN CAMINO",
  },
  {
    id: "ESPERANDO COTIZACIÓN",
    label: "Cotización",
    accent: "text-amber-600 dark:text-amber-400",
    dot: "bg-amber-500",
    icon: Receipt,
    matches: (st: string) =>
      st === "ESPERANDO COTIZACIÓN" || st === "REALIZANDO COTIZACIÓN",
  },
  {
    id: "REPARANDO",
    label: "En Laboratorio",
    accent: "text-violet-600 dark:text-violet-400",
    dot: "bg-violet-500",
    icon: Wrench,
    matches: (st: string) => st === "REPARANDO" || st === "COTIZACIÓN ACEPTADA",
  },
  {
    id: "FINALIZADO",
    label: "Finalizadas",
    accent: "text-emerald-600 dark:text-emerald-400",
    dot: "bg-emerald-500",
    icon: CheckCircle2,
    matches: (st: string) => st === "FINALIZADO" || st === "COMPLETADO",
  },
] as const;

interface AdminKanbanBoardProps {
  ordenes: AdminOrderRow[];
  onOpenQr: (orden: AdminOrderRow) => void;
}

/**
 * Interactive Drag & Drop Kanban Dispatch Board inspired by 21st.dev (uvain/kanban-board, id: 26936).
 * Persists column transitions live via PATCH /api/servicios/[id] and also provides
 * accessible stage selectors for touch & keyboard operators.
 */
export function AdminKanbanBoard({ ordenes, onOpenQr }: AdminKanbanBoardProps) {
  const router = useRouter();
  const toast = useToast();
  const [localOrders, setLocalOrders] = useState<AdminOrderRow[]>(ordenes);
  const [draggingId, setDraggingId] = useState<number | null>(null);
  const [overColId, setOverColId] = useState<string | null>(null);
  const [movingId, setMovingId] = useState<number | null>(null);

  // Mantener sincronía si el padre filtra o refresca
  const displayedOrders = ordenes.map((o) => {
    const override = localOrders.find((l) => l.id_service === o.id_service);
    return override && override.estadoActual !== o.estadoActual ? override : o;
  });

  const moveOrderToStage = async (order: AdminOrderRow, targetStage: string) => {
    const col = KANBAN_COLUMNS.find((c) => c.id === targetStage);
    if (!col || col.matches(order.estadoActual.toUpperCase())) return;

    const prevState = order.estadoActual;
    setMovingId(order.id_service);
    setLocalOrders((prev) => {
      const exists = prev.some((p) => p.id_service === order.id_service);
      if (exists) {
        return prev.map((p) =>
          p.id_service === order.id_service ? { ...p, estadoActual: targetStage } : p
        );
      }
      return [...prev, { ...order, estadoActual: targetStage }];
    });

    try {
      const res = await fetch(`/api/servicios/${order.id_service}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nuevoEstado: targetStage }),
      });
      if (res.ok) {
        toast.success(
          `Orden #${order.id_service} movida`,
          `Estado actualizado a "${targetStage}" en tiempo real.`
        );
        window.dispatchEvent(new CustomEvent("linkfix:status-updated"));
        router.refresh();
      } else {
        setLocalOrders((prev) =>
          prev.map((p) =>
            p.id_service === order.id_service ? { ...p, estadoActual: prevState } : p
          )
        );
        toast.error("No se pudo mover la orden", "Verifica los permisos e intenta de nuevo.");
      }
    } catch {
      setLocalOrders((prev) =>
        prev.map((p) =>
          p.id_service === order.id_service ? { ...p, estadoActual: prevState } : p
        )
      );
      toast.error("Error de conexión", "No pudimos actualizar la etapa en el servidor.");
    } finally {
      setMovingId(null);
    }
  };

  return (
    <div className="p-4 md:p-5">
      <div className="flex items-center justify-between gap-2 mb-3 text-xs text-muted-foreground">
        <span>
          Arrastra una tarjeta a otra columna (o usa su selector rápido) para actualizar la etapa en vivo.
        </span>
        <span className="font-mono text-[10px] uppercase tracking-wider text-primary hidden sm:inline">
          Kanban Live Sync
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-3.5 items-start">
        {KANBAN_COLUMNS.map((col) => {
          const Icon = col.icon;
          const colOrders = displayedOrders.filter(
            (o) =>
              o.estadoActual.toUpperCase() !== "CANCELADO" &&
              col.matches(o.estadoActual.toUpperCase())
          );
          const isOver = overColId === col.id;

          return (
            <div
              key={col.id}
              onDragOver={(e) => {
                e.preventDefault();
                if (overColId !== col.id) setOverColId(col.id);
              }}
              onDragLeave={() => {
                if (overColId === col.id) setOverColId(null);
              }}
              onDrop={(e) => {
                e.preventDefault();
                setOverColId(null);
                const idRaw = e.dataTransfer.getData("text/plain");
                const idNum = parseInt(idRaw, 10) || draggingId;
                setDraggingId(null);
                if (!idNum) return;
                const found = displayedOrders.find((o) => o.id_service === idNum);
                if (found) moveOrderToStage(found, col.id);
              }}
              className={cn(
                "rounded-2xl border bg-muted/35 p-3 space-y-2.5 min-h-[260px] transition-all",
                isOver
                  ? "border-primary bg-primary/8 ring-2 ring-primary/25"
                  : "border-border"
              )}
            >
              <div className="flex items-center justify-between gap-2 px-1 pb-1.5 border-b border-border/70">
                <div className="flex items-center gap-2 min-w-0">
                  <span className={cn("size-2 rounded-full shrink-0", col.dot)} />
                  <Icon className={cn("w-3.5 h-3.5 shrink-0", col.accent)} aria-hidden="true" />
                  <h3 className="text-xs font-bold text-foreground truncate">{col.label}</h3>
                </div>
                <span className="rounded-md bg-card border border-border px-1.5 py-0.5 font-mono text-[10px] font-bold text-muted-foreground tabular-nums">
                  {colOrders.length}
                </span>
              </div>

              {colOrders.length === 0 ? (
                <div className="rounded-xl border border-dashed border-border/80 py-8 px-3 text-center text-[11px] text-muted-foreground">
                  Suelta una orden aquí
                </div>
              ) : (
                <div className="space-y-2.5">
                  {colOrders.map((orden) => {
                    const isMoving = movingId === orden.id_service;
                    return (
                      <article
                        key={orden.id_service}
                        draggable={!isMoving}
                        onDragStart={(e) => {
                          setDraggingId(orden.id_service);
                          e.dataTransfer.setData("text/plain", String(orden.id_service));
                          e.dataTransfer.effectAllowed = "move";
                        }}
                        onDragEnd={() => {
                          setDraggingId(null);
                          setOverColId(null);
                        }}
                        className={cn(
                          "rounded-xl border border-border bg-card p-3 shadow-2xs space-y-2 transition-all cursor-grab active:cursor-grabbing hover:border-primary/45",
                          draggingId === orden.id_service && "opacity-55 scale-[0.98]"
                        )}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <GripVertical
                              className="w-3.5 h-3.5 text-muted-foreground/60 shrink-0"
                              aria-hidden="true"
                            />
                            <span className="font-mono text-[11px] font-bold text-primary tabular-nums">
                              #{orden.id_service}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => onOpenQr(orden)}
                            aria-label={`Ver QR de la orden #${orden.id_service}`}
                            className="p-1 rounded-md text-muted-foreground hover:text-primary hover:bg-primary/10 cursor-pointer"
                          >
                            <QrCode className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>

                        <div>
                          <p className="text-xs font-bold text-foreground truncate">
                            {orden.marca}{" "}
                            <span className="font-normal text-muted-foreground">
                              {orden.modelo}
                            </span>
                          </p>
                          <p className="text-[11px] text-muted-foreground truncate mt-0.5">
                            {orden.clienteNombre}
                          </p>
                        </div>

                        <p className="text-[11px] text-muted-foreground line-clamp-2 leading-snug">
                          {orden.problema}
                        </p>

                        <div className="flex items-center justify-between gap-2 pt-1 border-t border-border/70">
                          <Badge
                            variant="outline"
                            className="text-[10px] font-medium px-1.5 py-0 truncate max-w-[125px]"
                          >
                            {orden.tecnicoNombre || "Sin técnico"}
                          </Badge>
                          {orden.costoTotal > 0 && (
                            <span className="font-mono text-[11px] font-bold text-foreground tabular-nums">
                              ${orden.costoTotal.toLocaleString("es-MX")}
                            </span>
                          )}
                        </div>

                        {/* Selector accesible de movimiento rápido para teclado / táctil */}
                        <div className="pt-1">
                          <label className="sr-only" htmlFor={`kanban-move-${orden.id_service}`}>
                            Cambiar etapa de la orden #{orden.id_service}
                          </label>
                          <div className="relative">
                            {isMoving && (
                              <Loader2 className="w-3 h-3 animate-spin text-primary absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                            )}
                            <select
                              id={`kanban-move-${orden.id_service}`}
                              value={col.id}
                              disabled={isMoving}
                              onChange={(e) => moveOrderToStage(orden, e.target.value)}
                              className="w-full h-7 rounded-lg border border-input bg-muted/40 px-2 text-[10px] font-semibold text-foreground outline-none focus:border-primary cursor-pointer"
                            >
                              {KANBAN_COLUMNS.map((opt) => (
                                <option key={opt.id} value={opt.id}>
                                  Mover a: {opt.label}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
