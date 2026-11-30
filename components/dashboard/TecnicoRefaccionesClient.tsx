"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardPlus,
  Loader2,
  MapPin,
  Package,
  PackagePlus,
  Search,
  ShoppingCart,
  Wrench,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import KpiMetricCard from "@/components/dashboard/KpiMetricCard";
import { useToast } from "@/components/ui/ToastProvider";
import { cn } from "@/lib/utils";
import type { CategoriaRefaccion, RefaccionTaller } from "@/lib/mock-data";

interface SolicitudRefItem {
  id_solicitud_ref: number;
  id_refaccion?: number | null;
  nombre_pieza: string;
  cantidad: number;
  id_servicio?: number | null;
  nota: string;
  estado: "PENDIENTE" | "EN_CAMINO" | "RECIBIDA";
  creada_en: string;
  tecnicoNombre: string;
}

interface ActiveOrderOption {
  id_service: number;
  equipo: string;
  cliente: string;
  estado: string;
}

const CATEGORIES: ("TODAS" | CategoriaRefaccion)[] = [
  "TODAS",
  "Pantallas",
  "Baterías",
  "Microsoldadura",
  "Térmico",
  "Puertos y Flex",
];

export default function TecnicoRefaccionesClient({
  tallerNombre,
  initialRefacciones,
  initialSolicitudes,
  misOrdenesActivas,
}: {
  tallerNombre: string;
  initialRefacciones: RefaccionTaller[];
  initialSolicitudes: SolicitudRefItem[];
  misOrdenesActivas: ActiveOrderOption[];
}) {
  const router = useRouter();
  const toast = useToast();

  const [refacciones, setRefacciones] = useState<RefaccionTaller[]>(initialRefacciones);
  const [solicitudes, setSolicitudes] = useState<SolicitudRefItem[]>(initialSolicitudes);
  const [category, setCategory] = useState<"TODAS" | CategoriaRefaccion>("TODAS");
  const [query, setQuery] = useState("");

  // Modal reservar para orden
  const [reserveTarget, setReserveTarget] = useState<RefaccionTaller | null>(null);
  const [reserveOrderId, setReserveOrderId] = useState<string>(
    misOrdenesActivas[0] ? String(misOrdenesActivas[0].id_service) : ""
  );
  const [reserveQty, setReserveQty] = useState(1);
  const [reserving, setReserving] = useState(false);

  // Modal solicitar compra/reposición al taller
  const [restockOpen, setRestockOpen] = useState(false);
  const [restockRef, setRestockRef] = useState<RefaccionTaller | null>(null);
  const [customPartName, setCustomPartName] = useState("");
  const [restockQty, setRestockQty] = useState(2);
  const [restockOrderId, setRestockOrderId] = useState("");
  const [restockNote, setRestockNote] = useState("");
  const [requestingRestock, setRequestingRestock] = useState(false);

  const reloadData = async () => {
    try {
      const res = await fetch("/api/tecnico/refacciones", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data.refacciones)) setRefacciones(data.refacciones);
      if (Array.isArray(data.solicitudes)) setSolicitudes(data.solicitudes);
    } catch {
      // silencioso
    }
  };

  const totalUnidades = useMemo(
    () => refacciones.reduce((acc, r) => acc + r.stock, 0),
    [refacciones]
  );
  const criticas = useMemo(
    () => refacciones.filter((r) => r.stock <= r.stock_minimo).length,
    [refacciones]
  );
  const agotadas = useMemo(
    () => refacciones.filter((r) => r.stock === 0).length,
    [refacciones]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return refacciones.filter((r) => {
      if (category !== "TODAS" && r.categoria !== category) return false;
      if (!q) return true;
      return [r.sku, r.nombre, r.compatibilidad, r.ubicacion_estante, r.categoria]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [refacciones, category, query]);

  const handleReserve = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reserveTarget || !reserveOrderId || reserving) return;
    setReserving(true);
    try {
      const res = await fetch("/api/tecnico/refacciones", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "RESERVAR_PIEZA",
          id_refaccion: reserveTarget.id_refaccion,
          id_servicio: parseInt(reserveOrderId, 10),
          cantidad: reserveQty,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        toast.success("Refacción reservada", data.message);
        setReserveTarget(null);
        setReserveQty(1);
        await reloadData();
        router.refresh();
      } else {
        toast.error("No se pudo reservar", data.error || "Verifica el stock disponible.");
      }
    } catch {
      toast.error("Error de red", "No se pudo completar la reserva.");
    } finally {
      setReserving(false);
    }
  };

  const handleRestock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (requestingRestock) return;
    setRequestingRestock(true);
    try {
      const res = await fetch("/api/tecnico/refacciones", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "SOLICITAR_REPOSICION",
          id_refaccion: restockRef?.id_refaccion ?? null,
          nombre_pieza: restockRef ? restockRef.nombre : customPartName.trim(),
          cantidad: restockQty,
          id_servicio: restockOrderId ? parseInt(restockOrderId, 10) : null,
          nota: restockNote.trim(),
        }),
      });
      const data = await res.json();
      if (res.ok) {
        toast.success("Solicitud enviada al taller", data.message);
        setRestockOpen(false);
        setRestockRef(null);
        setCustomPartName("");
        setRestockQty(2);
        setRestockOrderId("");
        setRestockNote("");
        await reloadData();
        router.refresh();
      } else {
        toast.error("No se pudo solicitar", data.error || "Revisa los campos.");
      }
    } catch {
      toast.error("Error de conexión", "No se pudo enviar la solicitud al taller.");
    } finally {
      setRequestingRestock(false);
    }
  };

  return (
    <div className="space-y-6 pb-8">
      {/* Cabecera */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-primary">
            Almacén de Sucursal · {tallerNombre}
          </p>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-foreground mt-1">
            Refacciones y Stock de Banco
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Consulta existencias antes de cotizar, reserva piezas directo a tus órdenes y solicita reposiciones al encargado.
          </p>
        </div>

        <Button
          type="button"
          onClick={() => {
            setRestockRef(null);
            setCustomPartName("");
            setRestockQty(1);
            setRestockOpen(true);
          }}
          className="h-10 rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 text-xs font-semibold w-fit cursor-pointer"
        >
          <PackagePlus className="w-4 h-4 mr-1.5" aria-hidden="true" />
          Pedir pieza especial al taller
        </Button>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <KpiMetricCard
          label="Existencias en almacén"
          value={String(totalUnidades)}
          delta={`${refacciones.length} SKUs`}
          subtitle={`Disponibles en ${tallerNombre}`}
          positive
        />
        <KpiMetricCard
          label="Stock bajo / agotado"
          value={String(criticas)}
          delta={agotadas > 0 ? `${agotadas} agotada${agotadas === 1 ? "" : "s"}` : "Controlado"}
          positive={criticas === 0}
          subtitle="Requieren reposición preventiva"
        />
        <KpiMetricCard
          label="Pedidos al taller"
          value={String(solicitudes.length)}
          delta={
            solicitudes.filter((s) => s.estado === "PENDIENTE").length > 0
              ? `${solicitudes.filter((s) => s.estado === "PENDIENTE").length} pendientes`
              : "Al día"
          }
          subtitle="Solicitudes de compra registradas"
          positive
        />
      </div>

      {/* Filtros y búsqueda */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Filtrar refacciones por categoría"
          className="flex flex-wrap items-center gap-1 rounded-xl bg-muted/70 p-1 w-fit"
        >
          {CATEGORIES.map((cat) => {
            const active = category === cat;
            return (
              <button
                key={cat}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setCategory(cat)}
                className={cn(
                  "relative h-9 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer",
                  active ? "text-foreground" : "text-muted-foreground hover:text-foreground"
                )}
              >
                {active && (
                  <motion.span
                    layoutId="tec-parts-cat-pill"
                    transition={{ type: "spring", stiffness: 420, damping: 34 }}
                    aria-hidden="true"
                    className="absolute inset-0 rounded-lg bg-card shadow-2xs border border-border"
                  />
                )}
                <span className="relative z-10">{cat === "TODAS" ? "Todas" : cat}</span>
              </button>
            );
          })}
        </div>

        <label className="relative lg:w-72">
          <span className="sr-only">Buscar refacción por SKU, modelo o estante</span>
          <Search
            className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar SKU, modelo o estante..."
            className="w-full h-10 rounded-xl border border-input bg-card pl-9 pr-3 text-xs text-foreground placeholder:text-muted-foreground outline-none focus:border-primary"
          />
        </label>
      </div>

      {/* Grid de Refacciones */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-border bg-card p-12 text-center space-y-2">
          <Package className="w-9 h-9 text-muted-foreground/50 mx-auto" aria-hidden="true" />
          <p className="text-sm font-semibold text-foreground">Sin refacciones coincidentes</p>
          <p className="text-xs text-muted-foreground">
            Si necesitas una pieza fuera de catálogo, usa &ldquo;Pedir pieza especial al taller&rdquo;.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((ref) => {
            const isOut = ref.stock === 0;
            const isLow = ref.stock > 0 && ref.stock <= ref.stock_minimo;

            return (
              <article
                key={ref.id_refaccion}
                className={cn(
                  "rounded-2xl border bg-card p-5 shadow-2xs flex flex-col justify-between gap-4 transition-colors",
                  isOut
                    ? "border-destructive/35"
                    : isLow
                      ? "border-amber-500/35"
                      : "border-border hover:border-primary/40"
                )}
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-primary bg-primary/10 px-2 py-0.5 rounded-md">
                      {ref.sku}
                    </span>
                    <Badge
                      variant="outline"
                      className={cn(
                        "font-mono text-[10px] uppercase shrink-0",
                        isOut
                          ? "border-destructive/35 bg-destructive/10 text-destructive"
                          : isLow
                            ? "border-amber-500/35 bg-amber-500/10 text-amber-700 dark:text-amber-300"
                            : "border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                      )}
                    >
                      {isOut ? "Agotado" : isLow ? `Stock bajo (${ref.stock})` : `${ref.stock} en stock`}
                    </Badge>
                  </div>

                  <div>
                    <h2 className="text-sm font-bold text-foreground leading-snug">
                      {ref.nombre}
                    </h2>
                    <p className="text-xs text-muted-foreground mt-0.5">{ref.compatibilidad}</p>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border text-xs">
                    <span className="inline-flex items-center gap-1 text-muted-foreground">
                      <MapPin className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
                      {ref.ubicacion_estante}
                    </span>
                    <div className="text-right font-mono tabular-nums">
                      <span className="block text-xs font-bold text-foreground">
                        ${ref.precio_sugerido.toLocaleString("es-MX")} MXN
                      </span>
                      <span className="block text-[10px] text-muted-foreground">
                        Costo: ${ref.costo_unitario.toLocaleString("es-MX")}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-2 border-t border-border">
                  {!isOut ? (
                    <Button
                      type="button"
                      size="sm"
                      disabled={misOrdenesActivas.length === 0}
                      onClick={() => {
                        setReserveTarget(ref);
                        setReserveQty(1);
                        if (!reserveOrderId && misOrdenesActivas[0]) {
                          setReserveOrderId(String(misOrdenesActivas[0].id_service));
                        }
                      }}
                      className="flex-1 h-9 rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 text-xs font-semibold cursor-pointer"
                    >
                      <ClipboardPlus className="w-3.5 h-3.5 mr-1.5" aria-hidden="true" />
                      Reservar para orden
                    </Button>
                  ) : (
                    <span className="flex-1 inline-flex items-center gap-1.5 text-xs font-semibold text-destructive">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      Sin existencias
                    </span>
                  )}

                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setRestockRef(ref);
                      setRestockQty(Math.max(2, ref.stock_minimo));
                      setRestockOpen(true);
                    }}
                    className="h-9 rounded-xl text-xs font-semibold cursor-pointer"
                  >
                    <ShoppingCart className="w-3.5 h-3.5 mr-1 text-primary" aria-hidden="true" />
                    Reponer
                  </Button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Solicitudes recientes al dueño del taller */}
      {solicitudes.length > 0 && (
        <section className="rounded-2xl border border-border bg-card shadow-2xs overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-border flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-foreground">
                Pedidos de reposición enviados al taller ({solicitudes.length})
              </h2>
              <p className="text-xs text-muted-foreground">
                El encargado del taller actualiza el estado cuando la compra va en camino o entra a almacén.
              </p>
            </div>
          </div>
          <div className="divide-y divide-border">
            {solicitudes.map((sol) => (
              <div
                key={sol.id_solicitud_ref}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
              >
                <div className="space-y-0.5">
                  <p className="font-bold text-foreground">
                    {sol.cantidad}× {sol.nombre_pieza}
                    {sol.id_servicio && (
                      <span className="ml-2 font-mono text-[11px] text-primary">
                        Orden #{sol.id_servicio}
                      </span>
                    )}
                  </p>
                  <p className="text-muted-foreground">
                    {sol.nota} · Solicitó {sol.tecnicoNombre}
                  </p>
                </div>
                <Badge
                  variant="outline"
                  className={cn(
                    "font-mono text-[10px] uppercase w-fit",
                    sol.estado === "RECIBIDA"
                      ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                      : sol.estado === "EN_CAMINO"
                        ? "border-primary/35 bg-primary/10 text-primary"
                        : "border-amber-500/35 bg-amber-500/10 text-amber-700 dark:text-amber-300"
                  )}
                >
                  {sol.estado === "RECIBIDA"
                    ? "En almacén"
                    : sol.estado === "EN_CAMINO"
                      ? "Compra en camino"
                      : "Pendiente"}
                </Badge>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Modal Reservar Pieza para Orden Activa */}
      <Dialog open={!!reserveTarget} onOpenChange={(o) => !o && setReserveTarget(null)}>
        <DialogContent className="sm:max-w-[440px] rounded-2xl bg-card border-border">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-foreground flex items-center gap-2">
              <Wrench className="w-4 h-4 text-primary" aria-hidden="true" />
              Reservar refacción para orden
            </DialogTitle>
            <DialogDescription>
              Descuenta del stock local y agrega la refacción automáticamente al desglose técnico de la orden.
            </DialogDescription>
          </DialogHeader>
          {reserveTarget && (
            <form onSubmit={handleReserve} className="space-y-4 pt-1">
              <div className="rounded-xl border border-border bg-muted/40 p-3.5 space-y-1 text-xs">
                <p className="font-mono text-[10px] font-bold text-primary">{reserveTarget.sku}</p>
                <p className="font-bold text-foreground">{reserveTarget.nombre}</p>
                <p className="text-muted-foreground">
                  Ubicación: {reserveTarget.ubicacion_estante} · Disponibles: {reserveTarget.stock} · Precio cliente: ${reserveTarget.precio_sugerido.toLocaleString("es-MX")} MXN
                </p>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="res-order" className="text-xs font-semibold text-foreground">
                  Orden asignada *
                </label>
                <select
                  id="res-order"
                  required
                  value={reserveOrderId}
                  onChange={(e) => setReserveOrderId(e.target.value)}
                  className="w-full h-10 rounded-xl border border-input bg-background px-3 text-xs text-foreground outline-none focus:border-primary"
                >
                  {misOrdenesActivas.map((o) => (
                    <option key={o.id_service} value={o.id_service}>
                      #{o.id_service} · {o.equipo} ({o.cliente})
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="res-qty" className="text-xs font-semibold text-foreground">
                  Cantidad (máx. {reserveTarget.stock})
                </label>
                <input
                  id="res-qty"
                  type="number"
                  min={1}
                  max={reserveTarget.stock}
                  value={reserveQty}
                  onChange={(e) =>
                    setReserveQty(Math.max(1, Math.min(reserveTarget.stock, Number(e.target.value) || 1)))
                  }
                  className="w-full h-10 rounded-xl border border-input bg-background px-3 font-mono text-sm text-foreground outline-none focus:border-primary"
                />
              </div>

              <Button
                type="submit"
                disabled={reserving || !reserveOrderId}
                className="w-full h-11 rounded-xl bg-primary text-primary-foreground text-xs font-semibold cursor-pointer"
              >
                {reserving ? (
                  <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 mr-1.5" aria-hidden="true" />
                )}
                Confirmar reserva (${(reserveTarget.precio_sugerido * reserveQty).toLocaleString("es-MX")} MXN)
              </Button>
            </form>
          )}
        </DialogContent>
      </Dialog>

      {/* Modal Solicitar Reposición al Dueño del Taller */}
      <Dialog open={restockOpen} onOpenChange={setRestockOpen}>
        <DialogContent className="sm:max-w-[440px] rounded-2xl bg-card border-border">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-foreground">
              {restockRef ? "Solicitar reposición de stock" : "Pedir pieza especial al taller"}
            </DialogTitle>
            <DialogDescription>
              El dueño de {tallerNombre} recibirá este pedido en su panel para autorizar la compra.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleRestock} className="space-y-3.5 pt-1">
            {restockRef ? (
              <div className="rounded-xl border border-border bg-muted/40 p-3 text-xs">
                <span className="font-mono text-[10px] font-bold text-primary">{restockRef.sku}</span>
                <p className="font-bold text-foreground mt-0.5">{restockRef.nombre}</p>
              </div>
            ) : (
              <div className="space-y-1.5">
                <label htmlFor="req-part-name" className="text-xs font-semibold text-foreground">
                  Pieza o refacción requerida *
                </label>
                <input
                  id="req-part-name"
                  required
                  value={customPartName}
                  onChange={(e) => setCustomPartName(e.target.value)}
                  placeholder="Ej. Ventilador derecho MacBook Pro 14 M3 (A2918)"
                  className="w-full h-10 rounded-xl border border-input bg-background px-3 text-xs text-foreground outline-none focus:border-primary"
                />
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label htmlFor="req-qty" className="text-xs font-semibold text-foreground">
                  Unidades *
                </label>
                <input
                  id="req-qty"
                  type="number"
                  min={1}
                  max={50}
                  value={restockQty}
                  onChange={(e) => setRestockQty(Math.max(1, Number(e.target.value) || 1))}
                  className="w-full h-10 rounded-xl border border-input bg-background px-3 font-mono text-sm text-foreground outline-none focus:border-primary"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="req-order" className="text-xs font-semibold text-foreground">
                  Orden vinculada (opc.)
                </label>
                <select
                  id="req-order"
                  value={restockOrderId}
                  onChange={(e) => setRestockOrderId(e.target.value)}
                  className="w-full h-10 rounded-xl border border-input bg-background px-2.5 text-xs text-foreground outline-none focus:border-primary"
                >
                  <option value="">Stock general</option>
                  {misOrdenesActivas.map((o) => (
                    <option key={o.id_service} value={o.id_service}>
                      #{o.id_service} · {o.equipo}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="req-note" className="text-xs font-semibold text-foreground">
                Urgencia / proveedor sugerido
              </label>
              <textarea
                id="req-note"
                rows={2}
                value={restockNote}
                onChange={(e) => setRestockNote(e.target.value)}
                placeholder="Ej. Urgente para entrega de mañana, calidad OEM original."
                className="w-full rounded-xl border border-input bg-background p-2.5 text-xs text-foreground outline-none focus:border-primary resize-none"
              />
            </div>

            <Button
              type="submit"
              disabled={requestingRestock}
              className="w-full h-11 rounded-xl bg-primary text-primary-foreground text-xs font-semibold cursor-pointer"
            >
              {requestingRestock ? (
                <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />
              ) : (
                <ShoppingCart className="w-4 h-4 mr-1.5" aria-hidden="true" />
              )}
              Enviar solicitud al dueño del taller
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
