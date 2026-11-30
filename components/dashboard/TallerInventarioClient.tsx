"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  CheckCircle2,
  Loader2,
  MapPin,
  Minus,
  Package,
  PackagePlus,
  Plus,
  Search,
  ShoppingCart,
  Trash2,
  Truck,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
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

interface SolicitudRefTaller {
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

const CATEGORIES: ("TODAS" | CategoriaRefaccion)[] = [
  "TODAS",
  "Pantallas",
  "Baterías",
  "Microsoldadura",
  "Térmico",
  "Puertos y Flex",
];

export default function TallerInventarioClient({
  tallerNombre,
  initialRefacciones,
  initialSolicitudes,
}: {
  tallerNombre: string;
  initialRefacciones: RefaccionTaller[];
  initialSolicitudes: SolicitudRefTaller[];
}) {
  const router = useRouter();
  const toast = useToast();

  const [refacciones, setRefacciones] = useState<RefaccionTaller[]>(initialRefacciones);
  const [solicitudes, setSolicitudes] = useState<SolicitudRefTaller[]>(initialSolicitudes);
  const [category, setCategory] = useState<"TODAS" | CategoriaRefaccion>("TODAS");
  const [query, setQuery] = useState("");
  const [busyId, setBusyId] = useState<number | null>(null);
  const [busySolId, setBusySolId] = useState<number | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<RefaccionTaller | null>(null);

  // Modal nueva refacción
  const [addOpen, setAddOpen] = useState(false);
  const [nombre, setNombre] = useState("");
  const [sku, setSku] = useState("");
  const [catNew, setCatNew] = useState<CategoriaRefaccion>("Pantallas");
  const [compat, setCompat] = useState("");
  const [stockNew, setStockNew] = useState("4");
  const [minNew, setMinNew] = useState("2");
  const [costoNew, setCostoNew] = useState("650");
  const [precioNew, setPrecioNew] = useState("1150");
  const [estanteNew, setEstanteNew] = useState("Estante A-01");
  const [savingNew, setSavingNew] = useState(false);

  const reload = async () => {
    const res = await fetch("/api/taller/inventario", { cache: "no-store" });
    if (!res.ok) return;
    const data = await res.json();
    if (Array.isArray(data.refacciones)) setRefacciones(data.refacciones);
    if (Array.isArray(data.solicitudes)) setSolicitudes(data.solicitudes);
  };

  const valorAlmacen = useMemo(
    () => refacciones.reduce((acc, r) => acc + r.stock * r.costo_unitario, 0),
    [refacciones]
  );
  const totalPiezas = useMemo(
    () => refacciones.reduce((acc, r) => acc + r.stock, 0),
    [refacciones]
  );
  const alertasCriticas = useMemo(
    () => refacciones.filter((r) => r.stock <= r.stock_minimo).length,
    [refacciones]
  );
  const pedidosPendientes = useMemo(
    () => solicitudes.filter((s) => s.estado !== "RECIBIDA").length,
    [solicitudes]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return refacciones.filter((r) => {
      if (category !== "TODAS" && r.categoria !== category) return false;
      if (!q) return true;
      return [r.sku, r.nombre, r.compatibilidad, r.ubicacion_estante]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [refacciones, category, query]);

  const handleAdjustStock = async (idRef: number, delta: number) => {
    setBusyId(idRef);
    try {
      const res = await fetch("/api/taller/inventario", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "AJUSTAR_STOCK", id_refaccion: idRef, delta }),
      });
      const data = await res.json();
      if (res.ok && data.refaccion) {
        setRefacciones((prev) =>
          prev.map((r) => (r.id_refaccion === idRef ? data.refaccion : r))
        );
        toast.info("Stock actualizado", data.message);
        router.refresh();
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleCreatePart = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingNew) return;
    setSavingNew(true);
    try {
      const res = await fetch("/api/taller/inventario", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nombre,
          sku,
          categoria: catNew,
          compatibilidad: compat,
          stock: Number(stockNew),
          stock_minimo: Number(minNew),
          costo_unitario: Number(costoNew),
          precio_sugerido: Number(precioNew),
          ubicacion_estante: estanteNew,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        toast.success("Refacción agregada", data.message);
        setAddOpen(false);
        setNombre("");
        setSku("");
        setCompat("");
        await reload();
        router.refresh();
      } else {
        toast.error("No se pudo guardar", data.error || "Revisa los campos.");
      }
    } finally {
      setSavingNew(false);
    }
  };

  const handleResolveRequest = async (idSol: number, estado: "EN_CAMINO" | "RECIBIDA") => {
    setBusySolId(idSol);
    try {
      const res = await fetch("/api/taller/inventario", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "RESOLVER_SOLICITUD",
          id_solicitud_ref: idSol,
          estado,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        toast.success("Almacén actualizado", data.message);
        await reload();
        router.refresh();
      }
    } finally {
      setBusySolId(null);
    }
  };

  const handleDeletePart = async () => {
    if (!deleteTarget) return;
    setBusyId(deleteTarget.id_refaccion);
    try {
      const res = await fetch(`/api/taller/inventario?id=${deleteTarget.id_refaccion}`, {
        method: "DELETE",
      });
      if (res.ok) {
        setRefacciones((prev) =>
          prev.filter((r) => r.id_refaccion !== deleteTarget.id_refaccion)
        );
        toast.info("SKU eliminado", "La refacción se retiró del almacén.");
        setDeleteTarget(null);
        router.refresh();
      }
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6 pb-10">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-primary">
            Almacén Sincronizado con Técnicos · {tallerNombre}
          </p>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-foreground mt-1">
            Inventario y Refacciones
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Administra existencias, costos y precios sugeridos. Todo cambio se refleja al instante en el banco de tus técnicos.
          </p>
        </div>

        <Button
          type="button"
          onClick={() => setAddOpen(true)}
          className="h-10 rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 text-xs font-semibold w-fit cursor-pointer"
        >
          <PackagePlus className="w-4 h-4 mr-1.5" aria-hidden="true" />
          Registrar refacción
        </Button>
      </div>

      {/* KPIs de Almacén (21st.dev Inventory Dashboard pattern) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiMetricCard
          label="Valor en almacén"
          value={`$${valorAlmacen.toLocaleString("es-MX", { maximumFractionDigits: 0 })}`}
          subtitle="Costo total de inventario (MXN)"
          positive
        />
        <KpiMetricCard
          label="Existencias totales"
          value={String(totalPiezas)}
          delta={`${refacciones.length} SKUs`}
          subtitle="Piezas listas para reservar"
          positive
        />
        <KpiMetricCard
          label="Stock crítico"
          value={String(alertasCriticas)}
          delta={alertasCriticas > 0 ? "Reponer pronto" : "Saludable"}
          positive={alertasCriticas === 0}
          subtitle="Por debajo del mínimo definido"
        />
        <KpiMetricCard
          label="Pedidos de técnicos"
          value={String(pedidosPendientes)}
          delta={pedidosPendientes > 0 ? "Atender" : "Al día"}
          positive={pedidosPendientes === 0}
          subtitle="Solicitudes desde el banco técnico"
        />
      </div>

      {/* Solicitudes entrantes desde /tecnico/refacciones */}
      {solicitudes.length > 0 && (
        <section className="rounded-2xl border border-amber-500/35 bg-card shadow-2xs overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-border bg-amber-500/[0.06] flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <ShoppingCart className="w-4 h-4 text-amber-600 dark:text-amber-400" aria-hidden="true" />
              <div>
                <h2 className="text-sm font-bold text-foreground">
                  Pedidos de reposición enviados por tus técnicos ({solicitudes.length})
                </h2>
                <p className="text-xs text-muted-foreground">
                  Al marcar &ldquo;Recibido (+Stock)&rdquo;, la cantidad se suma automáticamente al catálogo del banco técnico.
                </p>
              </div>
            </div>
          </div>

          <div className="divide-y divide-border">
            {solicitudes.map((sol) => (
              <div
                key={sol.id_solicitud_ref}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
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
                    Solicitó <strong>{sol.tecnicoNombre}</strong> · {sol.nota}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {sol.estado === "PENDIENTE" && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={busySolId === sol.id_solicitud_ref}
                      onClick={() => handleResolveRequest(sol.id_solicitud_ref, "EN_CAMINO")}
                      className="h-9 rounded-xl text-xs font-semibold cursor-pointer"
                    >
                      <Truck className="w-3.5 h-3.5 mr-1 text-primary" />
                      En camino
                    </Button>
                  )}
                  {sol.estado !== "RECIBIDA" ? (
                    <Button
                      type="button"
                      size="sm"
                      disabled={busySolId === sol.id_solicitud_ref}
                      onClick={() => handleResolveRequest(sol.id_solicitud_ref, "RECIBIDA")}
                      className="h-9 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 mr-1" />
                      Recibido (+Stock)
                    </Button>
                  ) : (
                    <Badge
                      variant="outline"
                      className="border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 font-mono text-[10px]"
                    >
                      SUMADO A STOCK
                    </Badge>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Filtros + Búsqueda */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Filtrar inventario por categoría"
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
                    layoutId="taller-inv-cat-pill"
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
          <span className="sr-only">Buscar refacción por SKU, nombre o estante</span>
          <Search
            className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar SKU, modelo o estante..."
            className="w-full h-10 rounded-xl border border-input bg-card pl-9 pr-3 text-xs text-foreground outline-none focus:border-primary"
          />
        </label>
      </div>

      {/* Catálogo interactivo estilo 21st.dev Inventory Table */}
      <div className="rounded-2xl border border-border bg-card shadow-2xs overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-12 text-center space-y-2">
            <Package className="w-9 h-9 text-muted-foreground/50 mx-auto" aria-hidden="true" />
            <p className="text-sm font-semibold text-foreground">Sin refacciones en esta categoría</p>
            <p className="text-xs text-muted-foreground">
              Registra una nueva pieza arriba para que tus técnicos la puedan reservar en sus órdenes.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-border">
            {filtered.map((ref) => {
              const isOut = ref.stock === 0;
              const isLow = ref.stock > 0 && ref.stock <= ref.stock_minimo;
              const margen =
                ref.costo_unitario > 0
                  ? Math.round(((ref.precio_sugerido - ref.costo_unitario) / ref.precio_sugerido) * 100)
                  : 0;

              return (
                <div
                  key={ref.id_refaccion}
                  className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-muted/20 transition-colors"
                >
                  <div className="space-y-1 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-[10px] font-bold uppercase text-primary bg-primary/10 px-2 py-0.5 rounded-md">
                        {ref.sku}
                      </span>
                      <Badge
                        variant="outline"
                        className={cn(
                          "font-mono text-[10px] uppercase",
                          isOut
                            ? "border-destructive/35 bg-destructive/10 text-destructive"
                            : isLow
                              ? "border-amber-500/35 bg-amber-500/10 text-amber-700 dark:text-amber-300"
                              : "border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                        )}
                      >
                        {isOut ? "AGOTADO" : isLow ? `BAJO (mín. ${ref.stock_minimo})` : "EN STOCK"}
                      </Badge>
                      <span className="text-[11px] text-muted-foreground inline-flex items-center gap-1">
                        <MapPin className="w-3 h-3 text-primary" aria-hidden="true" />
                        {ref.ubicacion_estante}
                      </span>
                    </div>

                    <p className="text-sm font-bold text-foreground">{ref.nombre}</p>
                    <p className="text-xs text-muted-foreground">
                      {ref.compatibilidad} · {ref.categoria}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center justify-between lg:justify-end gap-4 shrink-0">
                    {/* Precios y margen */}
                    <div className="text-left lg:text-right font-mono tabular-nums">
                      <p className="text-xs font-bold text-foreground">
                        Cliente: ${ref.precio_sugerido.toLocaleString("es-MX")} MXN
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        Costo: ${ref.costo_unitario.toLocaleString("es-MX")} ·{" "}
                        <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                          +{margen}% margen
                        </span>
                      </p>
                    </div>

                    {/* Control rápido de existencias */}
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={busyId === ref.id_refaccion || ref.stock === 0}
                        onClick={() => handleAdjustStock(ref.id_refaccion, -1)}
                        aria-label={`Restar 1 unidad a ${ref.nombre}`}
                        className="size-9 rounded-xl border border-border bg-background hover:bg-muted inline-flex items-center justify-center text-foreground cursor-pointer disabled:opacity-40"
                      >
                        <Minus className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      <span className="w-10 text-center font-mono text-sm font-bold text-foreground tabular-nums">
                        {busyId === ref.id_refaccion ? (
                          <Loader2 className="w-4 h-4 animate-spin mx-auto text-primary" />
                        ) : (
                          ref.stock
                        )}
                      </span>
                      <button
                        type="button"
                        disabled={busyId === ref.id_refaccion}
                        onClick={() => handleAdjustStock(ref.id_refaccion, 1)}
                        aria-label={`Sumar 1 unidad a ${ref.nombre}`}
                        className="size-9 rounded-xl border border-border bg-background hover:bg-muted inline-flex items-center justify-center text-foreground cursor-pointer disabled:opacity-40"
                      >
                        <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        disabled={busyId === ref.id_refaccion}
                        onClick={() => handleAdjustStock(ref.id_refaccion, 5)}
                        className="h-9 px-2.5 rounded-xl border border-primary/30 bg-primary/8 hover:bg-primary/15 font-mono text-[11px] font-bold text-primary cursor-pointer"
                      >
                        +5
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(ref)}
                        aria-label={`Eliminar ${ref.nombre}`}
                        className="size-9 rounded-xl text-muted-foreground hover:text-destructive hover:bg-destructive/10 inline-flex items-center justify-center cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Modal Registrar Nueva Refacción */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="sm:max-w-[480px] rounded-2xl bg-card border-border">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-foreground">
              Registrar refacción en {tallerNombre}
            </DialogTitle>
            <DialogDescription>
              Aparecerá inmediatamente disponible para que tus técnicos la reserven en sus cotizaciones y reparaciones.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreatePart} className="space-y-3.5 pt-1">
            <div className="space-y-1">
              <label htmlFor="inv-nom" className="text-xs font-semibold text-foreground">
                Nombre de la refacción *
              </label>
              <input
                id="inv-nom"
                required
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                placeholder="Ej. Módulo Pantalla OLED Original iPhone 15"
                className="w-full h-10 rounded-xl border border-input bg-background px-3 text-xs text-foreground outline-none focus:border-primary"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label htmlFor="inv-sku" className="text-xs font-semibold text-foreground">
                  SKU (opcional)
                </label>
                <input
                  id="inv-sku"
                  value={sku}
                  onChange={(e) => setSku(e.target.value.toUpperCase())}
                  placeholder="LFX-DSP-IP15"
                  className="w-full h-10 rounded-xl border border-input bg-background px-3 font-mono text-xs uppercase text-foreground outline-none focus:border-primary"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="inv-cat" className="text-xs font-semibold text-foreground">
                  Categoría
                </label>
                <select
                  id="inv-cat"
                  value={catNew}
                  onChange={(e) => setCatNew(e.target.value as CategoriaRefaccion)}
                  className="w-full h-10 rounded-xl border border-input bg-background px-3 text-xs font-semibold text-foreground outline-none focus:border-primary"
                >
                  {CATEGORIES.filter((c) => c !== "TODAS").map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label htmlFor="inv-compat" className="text-xs font-semibold text-foreground">
                  Compatibilidad
                </label>
                <input
                  id="inv-compat"
                  value={compat}
                  onChange={(e) => setCompat(e.target.value)}
                  placeholder="Ej. iPhone 15 / 15 Plus"
                  className="w-full h-10 rounded-xl border border-input bg-background px-3 text-xs text-foreground outline-none focus:border-primary"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="inv-estante" className="text-xs font-semibold text-foreground">
                  Ubicación / estante
                </label>
                <input
                  id="inv-estante"
                  value={estanteNew}
                  onChange={(e) => setEstanteNew(e.target.value)}
                  className="w-full h-10 rounded-xl border border-input bg-background px-3 text-xs text-foreground outline-none focus:border-primary"
                />
              </div>
            </div>

            <div className="grid grid-cols-4 gap-2.5">
              <div className="space-y-1">
                <label htmlFor="inv-stock" className="text-xs font-semibold text-foreground">
                  Stock *
                </label>
                <input
                  id="inv-stock"
                  type="number"
                  min={0}
                  required
                  value={stockNew}
                  onChange={(e) => setStockNew(e.target.value)}
                  className="w-full h-10 rounded-xl border border-input bg-background px-2.5 font-mono text-xs text-foreground"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="inv-min" className="text-xs font-semibold text-foreground">
                  Mínimo
                </label>
                <input
                  id="inv-min"
                  type="number"
                  min={1}
                  value={minNew}
                  onChange={(e) => setMinNew(e.target.value)}
                  className="w-full h-10 rounded-xl border border-input bg-background px-2.5 font-mono text-xs text-foreground"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="inv-cost" className="text-xs font-semibold text-foreground">
                  Costo ($)
                </label>
                <input
                  id="inv-cost"
                  type="number"
                  min={0}
                  required
                  value={costoNew}
                  onChange={(e) => setCostoNew(e.target.value)}
                  className="w-full h-10 rounded-xl border border-input bg-background px-2.5 font-mono text-xs text-foreground"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="inv-price" className="text-xs font-semibold text-foreground">
                  Precio ($)
                </label>
                <input
                  id="inv-price"
                  type="number"
                  min={0}
                  required
                  value={precioNew}
                  onChange={(e) => setPrecioNew(e.target.value)}
                  className="w-full h-10 rounded-xl border border-input bg-background px-2.5 font-mono text-xs text-foreground"
                />
              </div>
            </div>

            <Button
              type="submit"
              disabled={savingNew}
              className="w-full h-11 rounded-xl bg-primary text-primary-foreground text-xs font-semibold cursor-pointer"
            >
              {savingNew ? "Guardando..." : "Agregar al almacén del taller"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
        title={`¿Eliminar ${deleteTarget?.sku || ""}?`}
        description="Esta refacción desaparecerá del almacén local y de la vista de tus técnicos."
        confirmLabel="Sí, eliminar"
        cancelLabel="Conservar"
        variant="destructive"
        loading={deleteTarget !== null && busyId === deleteTarget.id_refaccion}
        onConfirm={handleDeletePart}
      />
    </div>
  );
}
