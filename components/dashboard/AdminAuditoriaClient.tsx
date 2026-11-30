"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Download,
  ExternalLink,
  Loader2,
  MapPin,
  MessageSquareReply,
  Package,
  Search,
  ShieldAlert,
  ShieldCheck,
  Star,
  Trash2,
  Wrench,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/ToastProvider";
import { cn } from "@/lib/utils";

export interface AdminAuditEventItem {
  id_historial: number;
  id_servicio: number;
  estado: string;
  detalle: string;
  fecha_iso: string;
  ubicacion_gps: string | null;
  dispositivo: string;
  codigo_qr: string;
  clienteNombre: string;
  tallerNombre: string;
  tecnicoNombre: string;
  es_garantia: boolean;
}

export interface AdminReviewAuditItem {
  id_resena: number;
  id_servicio: number;
  estrellas: number;
  comentario: string;
  respuesta_tecnico: string | null;
  fecha_iso: string;
  clienteNombre: string;
  dispositivo: string;
  tallerNombre: string;
  tecnicoNombre: string;
}

export interface AdminOperationalAlertItem {
  id: string;
  kind: "GARANTIA" | "SIN_TECNICO" | "STOCK_CRITICO" | "VINCULACION";
  severity: "HIGH" | "MEDIUM";
  titulo: string;
  descripcion: string;
  sucursal: string;
  href: string;
}

type AuditTab = "EVENTOS" | "RESENAS" | "ALERTAS";

export default function AdminAuditoriaClient({
  events,
  reviews,
  alerts,
}: {
  events: AdminAuditEventItem[];
  reviews: AdminReviewAuditItem[];
  alerts: AdminOperationalAlertItem[];
}) {
  const router = useRouter();
  const toast = useToast();
  const [tab, setTab] = useState<AuditTab>("EVENTOS");
  const [query, setQuery] = useState("");
  const [replyOpenId, setReplyOpenId] = useState<number | null>(null);
  const [replyText, setReplyText] = useState("");
  const [busyReviewId, setBusyReviewId] = useState<number | null>(null);

  const csatAvg = useMemo(() => {
    if (reviews.length === 0) return "5.0";
    const sum = reviews.reduce((acc, r) => acc + r.estrellas, 0);
    return (sum / reviews.length).toFixed(2);
  }, [reviews]);

  const warrantiesCount = alerts.filter((a) => a.kind === "GARANTIA").length;

  const filteredEvents = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return events;
    return events.filter((ev) =>
      [
        `#${ev.id_servicio}`,
        ev.estado,
        ev.detalle,
        ev.dispositivo,
        ev.clienteNombre,
        ev.tallerNombre,
        ev.tecnicoNombre,
      ]
        .join(" ")
        .toLowerCase()
        .includes(q)
    );
  }, [events, query]);

  const filteredReviews = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return reviews;
    return reviews.filter((r) =>
      [
        r.comentario,
        r.clienteNombre,
        r.dispositivo,
        r.tallerNombre,
        r.tecnicoNombre,
      ]
        .join(" ")
        .toLowerCase()
        .includes(q)
    );
  }, [reviews, query]);

  const filteredAlerts = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return alerts;
    return alerts.filter((a) =>
      [a.titulo, a.descripcion, a.sucursal].join(" ").toLowerCase().includes(q)
    );
  }, [alerts, query]);

  const handlePublishOfficialNote = async (idResena: number) => {
    if (replyText.trim().length < 3) return;
    setBusyReviewId(idResena);
    try {
      const res = await fetch("/api/admin/configuracion", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "RESPONDER_RESENA",
          id_resena: idResena,
          respuesta: replyText.trim(),
        }),
      });
      const data = await res.json();
      if (res.ok) {
        toast.success("Nota publicada", data.message);
        setReplyOpenId(null);
        setReplyText("");
        router.refresh();
      } else {
        toast.error("Error", data.error || "No se pudo publicar la nota.");
      }
    } finally {
      setBusyReviewId(null);
    }
  };

  const handleRemoveReview = async (idResena: number) => {
    setBusyReviewId(idResena);
    try {
      const res = await fetch("/api/admin/configuracion", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "ELIMINAR_RESENA",
          id_resena: idResena,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        toast.info("Reseña moderada", data.message);
        router.refresh();
      } else {
        toast.error("Error", data.error || "No se pudo retirar la reseña.");
      }
    } finally {
      setBusyReviewId(null);
    }
  };

  const exportAuditCsv = () => {
    const header = [
      "ID_Evento",
      "Orden",
      "Fecha_ISO",
      "Estado",
      "Dispositivo",
      "Cliente",
      "Sucursal",
      "Tecnico",
      "Detalle",
    ];
    const rows = events.map((ev) => [
      ev.id_historial,
      `#${ev.id_servicio}`,
      ev.fecha_iso,
      `"${ev.estado}"`,
      `"${ev.dispositivo.replace(/"/g, '""')}"`,
      `"${ev.clienteNombre.replace(/"/g, '""')}"`,
      `"${ev.tallerNombre.replace(/"/g, '""')}"`,
      `"${ev.tecnicoNombre.replace(/"/g, '""')}"`,
      `"${ev.detalle.replace(/"/g, '""')}"`,
    ]);
    const csv = "\uFEFF" + [header.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `linkfix-auditoria-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Bitácora exportada", "Historial de auditoría descargado en CSV.");
  };

  return (
    <div className="space-y-6 pb-8">
      {/* Cabecera */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <p className="font-mono text-[11px] font-semibold uppercase tracking-widest text-primary">
            Trazabilidad 360° · Cumplimiento, Garantías y CSAT
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
            Auditoría operativa y calidad de red
          </h1>
          <p className="text-sm text-muted-foreground max-w-2xl">
            Inspecciona cada cambio de estado firmado en órdenes, modera reseñas verificadas de clientes y atiende alertas de garantía o desabasto.
          </p>
        </div>

        <Button
          type="button"
          variant="outline"
          onClick={exportAuditCsv}
          className="h-10 rounded-xl border-border bg-card hover:bg-muted text-xs font-semibold cursor-pointer shrink-0"
        >
          <Download className="w-4 h-4 mr-1.5 text-primary" aria-hidden="true" />
          Exportar bitácora CSV
        </Button>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-border bg-card p-5 space-y-1 shadow-2xs">
          <div className="flex items-center justify-between text-xs text-muted-foreground font-medium">
            <span>Eventos firmados</span>
            <Activity className="w-4 h-4 text-primary" aria-hidden="true" />
          </div>
          <p className="text-2xl font-bold text-foreground tabular-nums">{events.length}</p>
          <p className="text-xs text-muted-foreground">Hitos trazables en cadena QR</p>
        </div>

        <div className="rounded-2xl border border-border bg-card p-5 space-y-1 shadow-2xs">
          <div className="flex items-center justify-between text-xs text-muted-foreground font-medium">
            <span>Índice CSAT Global</span>
            <Star className="w-4 h-4 text-amber-500 fill-amber-400" aria-hidden="true" />
          </div>
          <p className="text-2xl font-bold text-foreground tabular-nums">{csatAvg} ★</p>
          <p className="text-xs text-muted-foreground">Basado en {reviews.length} reseñas reales</p>
        </div>

        <div className="rounded-2xl border border-border bg-card p-5 space-y-1 shadow-2xs">
          <div className="flex items-center justify-between text-xs text-muted-foreground font-medium">
            <span>Garantías en seguimiento</span>
            <ShieldCheck className="w-4 h-4 text-emerald-500" aria-hidden="true" />
          </div>
          <p className="text-2xl font-bold text-foreground tabular-nums">{warrantiesCount}</p>
          <p className="text-xs text-muted-foreground">Cobertura respaldada 90 días</p>
        </div>

        <div className="rounded-2xl border border-border bg-card p-5 space-y-1 shadow-2xs">
          <div className="flex items-center justify-between text-xs text-muted-foreground font-medium">
            <span>Alertas de supervisión</span>
            <AlertTriangle className="w-4 h-4 text-amber-500" aria-hidden="true" />
          </div>
          <p className="text-2xl font-bold text-amber-600 dark:text-amber-400 tabular-nums">
            {alerts.length}
          </p>
          <p className="text-xs text-muted-foreground">Despacho, stock y vinculaciones</p>
        </div>
      </div>

      {/* Tabs + Buscador */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Vistas de auditoría"
          className="inline-flex flex-wrap items-center gap-1 rounded-xl bg-muted/70 p-1 w-fit border border-border/60"
        >
          {(
            [
              { id: "EVENTOS", label: "Bitácora de Órdenes", count: events.length },
              { id: "RESENAS", label: "Reseñas y Calidad", count: reviews.length },
              { id: "ALERTAS", label: "Garantías y Alertas", count: alerts.length },
            ] as const
          ).map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(item.id)}
                className={cn(
                  "relative h-9 px-3.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer",
                  active ? "text-foreground" : "text-muted-foreground hover:text-foreground"
                )}
              >
                {active && (
                  <motion.span
                    layoutId="admin-audit-tab-pill"
                    transition={{ type: "spring", stiffness: 420, damping: 34 }}
                    aria-hidden="true"
                    className="absolute inset-0 rounded-lg bg-card border border-border shadow-2xs"
                  />
                )}
                <span className="relative z-10">{item.label}</span>
                <span className="relative z-10 rounded-md bg-muted px-1.5 py-0.5 font-mono text-[10px] tabular-nums">
                  {item.count}
                </span>
              </button>
            );
          })}
        </div>

        <label className="relative w-full sm:w-72">
          <span className="sr-only">Buscar en auditoría</span>
          <Search
            className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar #orden, equipo, taller o técnico..."
            className="w-full h-10 rounded-xl border border-input bg-card pl-9 pr-3 text-xs text-foreground placeholder:text-muted-foreground outline-none focus:border-primary"
          />
        </label>
      </div>

      {/* TAB 1: BITÁCORA DE ÓRDENES (Estilo 21st.dev Audit Log With Icon Tiles) */}
      {tab === "EVENTOS" && (
        <div className="rounded-2xl border border-border bg-card shadow-2xs overflow-hidden divide-y divide-border">
          {filteredEvents.length === 0 ? (
            <div className="p-12 text-center text-sm text-muted-foreground">
              Sin eventos que coincidan con el filtro actual.
            </div>
          ) : (
            filteredEvents.map((ev) => {
              const st = ev.estado.toUpperCase();
              const isDone = st === "FINALIZADO" || st === "COMPLETADO";
              return (
                <div
                  key={ev.id_historial}
                  className="p-4 sm:px-5 flex flex-col md:flex-row md:items-center justify-between gap-3 hover:bg-muted/25 transition-colors"
                >
                  <div className="flex items-start gap-3.5 min-w-0">
                    <div
                      className={cn(
                        "size-10 rounded-xl flex items-center justify-center shrink-0 border",
                        isDone
                          ? "bg-emerald-500/10 border-emerald-500/25 text-emerald-600 dark:text-emerald-400"
                          : ev.es_garantia
                            ? "bg-amber-500/10 border-amber-500/25 text-amber-600 dark:text-amber-400"
                            : "bg-primary/10 border-primary/20 text-primary"
                      )}
                    >
                      {isDone ? (
                        <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                      ) : (
                        <Wrench className="w-4 h-4" aria-hidden="true" />
                      )}
                    </div>

                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-bold text-primary">
                          Orden #{ev.id_servicio}
                        </span>
                        <Badge
                          variant="outline"
                          className="font-mono text-[10px] uppercase border-border bg-muted/50"
                        >
                          {ev.estado}
                        </Badge>
                        {ev.es_garantia && (
                          <Badge className="bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30 font-mono text-[10px]">
                            GARANTÍA
                          </Badge>
                        )}
                        <span className="text-xs font-semibold text-foreground">
                          {ev.dispositivo}
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground leading-relaxed">
                        {ev.detalle}
                      </p>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
                        <span>Sucursal: {ev.tallerNombre}</span>
                        <span>·</span>
                        <span>Técnico: {ev.tecnicoNombre}</span>
                        <span>·</span>
                        <span>Cliente: {ev.clienteNombre}</span>
                        {ev.ubicacion_gps && (
                          <span className="inline-flex items-center gap-1 font-mono text-[10px] text-primary">
                            <MapPin className="w-3 h-3" aria-hidden="true" />
                            GPS: {ev.ubicacion_gps}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between md:flex-col md:items-end gap-2 shrink-0 pl-13 md:pl-0">
                    <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
                      {new Date(ev.fecha_iso).toLocaleString("es-MX", {
                        day: "2-digit",
                        month: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                    <Link
                      href={`/verificar/${encodeURIComponent(ev.codigo_qr)}`}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                    >
                      Certificado QR
                      <ExternalLink className="w-3 h-3" aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* TAB 2: RESEÑAS Y CALIDAD */}
      {tab === "RESENAS" && (
        <div className="space-y-3">
          {filteredReviews.length === 0 ? (
            <div className="rounded-2xl border border-border bg-card p-12 text-center text-sm text-muted-foreground">
              No hay reseñas registradas para este filtro.
            </div>
          ) : (
            filteredReviews.map((rev) => {
              const isBusy = busyReviewId === rev.id_resena;
              const isReplying = replyOpenId === rev.id_resena;
              return (
                <article
                  key={rev.id_resena}
                  className="rounded-2xl border border-border bg-card p-5 space-y-3 shadow-2xs"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-0.5 text-amber-500">
                          {Array.from({ length: 5 }).map((_, idx) => (
                            <Star
                              key={idx}
                              className={cn(
                                "w-3.5 h-3.5",
                                idx < rev.estrellas
                                  ? "fill-amber-400 text-amber-400"
                                  : "text-muted-foreground/30"
                              )}
                              aria-hidden="true"
                            />
                          ))}
                        </span>
                        <span className="text-sm font-bold text-foreground">
                          {rev.clienteNombre}
                        </span>
                        <span className="font-mono text-xs text-primary">
                          Orden #{rev.id_servicio} · {rev.dispositivo}
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        Sucursal: <strong className="text-foreground">{rev.tallerNombre}</strong> ·
                        Especialista: <strong className="text-foreground">{rev.tecnicoNombre}</strong>
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setReplyOpenId(isReplying ? null : rev.id_resena);
                          setReplyText("");
                        }}
                        className="h-8 rounded-lg text-xs font-semibold cursor-pointer"
                      >
                        <MessageSquareReply className="w-3.5 h-3.5 mr-1 text-primary" aria-hidden="true" />
                        Nota de Calidad HQ
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={isBusy}
                        onClick={() => handleRemoveReview(rev.id_resena)}
                        className="h-8 rounded-lg border-destructive/30 text-destructive hover:bg-destructive/10 text-xs font-semibold cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5 mr-1" aria-hidden="true" />
                        Retirar
                      </Button>
                    </div>
                  </div>

                  <p className="text-sm text-foreground leading-relaxed">
                    &ldquo;{rev.comentario}&rdquo;
                  </p>

                  {rev.respuesta_tecnico && (
                    <div className="rounded-xl border border-primary/20 bg-primary/5 p-3 text-xs text-foreground">
                      <span className="font-mono text-[10px] font-semibold uppercase text-primary block mb-0.5">
                        Respuesta oficial registrada
                      </span>
                      {rev.respuesta_tecnico}
                    </div>
                  )}

                  {isReplying && (
                    <div className="flex flex-col sm:flex-row gap-2 pt-1">
                      <input
                        type="text"
                        value={replyText}
                        onChange={(e) => setReplyText(e.target.value)}
                        placeholder="Escribe una respuesta institucional de Calidad LinkFix..."
                        className="flex-1 h-9 rounded-xl border border-input bg-background px-3 text-xs text-foreground outline-none focus:border-primary"
                      />
                      <Button
                        type="button"
                        size="sm"
                        disabled={isBusy || replyText.trim().length < 3}
                        onClick={() => handlePublishOfficialNote(rev.id_resena)}
                        className="h-9 rounded-xl bg-primary text-primary-foreground text-xs font-semibold cursor-pointer"
                      >
                        {isBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : "Publicar nota"}
                      </Button>
                    </div>
                  )}
                </article>
              );
            })
          )}
        </div>
      )}

      {/* TAB 3: GARANTÍAS Y ALERTAS */}
      {tab === "ALERTAS" && (
        <div className="space-y-3">
          {filteredAlerts.length === 0 ? (
            <div className="rounded-2xl border border-emerald-500/25 bg-card p-12 text-center space-y-2">
              <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto" aria-hidden="true" />
              <p className="text-sm font-bold text-foreground">Red sin alertas críticas</p>
              <p className="text-xs text-muted-foreground">
                Todas las órdenes están asignadas y los almacenes de sucursal operan sobre su mínimo.
              </p>
            </div>
          ) : (
            filteredAlerts.map((al) => (
              <div
                key={al.id}
                className={cn(
                  "rounded-2xl border bg-card p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-2xs",
                  al.severity === "HIGH" ? "border-amber-500/35" : "border-border"
                )}
              >
                <div className="flex items-start gap-3.5">
                  <div
                    className={cn(
                      "size-10 rounded-xl flex items-center justify-center shrink-0",
                      al.kind === "STOCK_CRITICO"
                        ? "bg-amber-500/12 text-amber-600 dark:text-amber-400"
                        : al.kind === "GARANTIA"
                          ? "bg-emerald-500/12 text-emerald-600 dark:text-emerald-400"
                          : "bg-primary/12 text-primary"
                    )}
                  >
                    {al.kind === "STOCK_CRITICO" ? (
                      <Package className="w-4 h-4" aria-hidden="true" />
                    ) : (
                      <ShieldAlert className="w-4 h-4" aria-hidden="true" />
                    )}
                  </div>
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-bold text-foreground">{al.titulo}</h3>
                      <Badge variant="outline" className="font-mono text-[10px]">
                        {al.sucursal}
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground">{al.descripcion}</p>
                  </div>
                </div>

                <Button
                  asChild
                  size="sm"
                  variant="outline"
                  className="h-9 rounded-xl text-xs font-semibold shrink-0"
                >
                  <Link href={al.href}>Atender →</Link>
                </Button>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
