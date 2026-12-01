"use client";

import { useEffect, useState, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import {
  ArrowRight,
  CalendarClock,
  Check,
  Clock,
  Copy,
  Loader2,
  MapPin,
  Megaphone,
  Phone,
  Search,
  Sparkles,
  Star,
  Store,
  Truck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import type { TallerMapItem } from "@/components/ui/MapaTalleres";
import { cn } from "@/lib/utils";

const MapaIntegrado = dynamic(() => import("@/components/ui/MapaTalleres"), {
  ssr: false,
  loading: () => (
    <div className="w-full h-full flex flex-col items-center justify-center bg-muted/40 gap-2">
      <Loader2 className="w-6 h-6 animate-spin text-primary" />
      <p className="font-mono text-xs uppercase tracking-wider text-muted-foreground">
        Cargando mapa interactivo...
      </p>
    </div>
  ),
});

const FILTER_TAGS = ["Todos", "Laptops", "Smartphones", "Consolas", "A domicilio"] as const;

export default function ExploradorTalleres() {
  const router = useRouter();
  const [talleres, setTalleres] = useState<TallerMapItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [query, setQuery] = useState("");
  const [activeTag, setActiveTag] = useState<(typeof FILTER_TAGS)[number]>("Todos");
  const [copiedId, setCopiedId] = useState<number | null>(null);

  useEffect(() => {
    const fetchTalleres = async () => {
      try {
        const res = await fetch("/api/talleres", { cache: "no-store" });
        const data: TallerMapItem[] = await res.json();
        setTalleres(data);
        if (data.length > 0) setSelectedId(data[0].id_taller);
      } catch (error) {
        console.error("Error cargando talleres", error);
      } finally {
        setLoading(false);
      }
    };
    fetchTalleres();
  }, []);

  const filteredTalleres = useMemo(() => {
    const q = query.trim().toLowerCase();
    return talleres.filter((t) => {
      if (activeTag === "A domicilio" && !t.servicio_domicilio) return false;
      if (
        activeTag !== "Todos" &&
        activeTag !== "A domicilio" &&
        !(t.especialidades || []).some((e) =>
          e.toLowerCase().includes(activeTag.toLowerCase())
        )
      ) {
        return false;
      }
      if (!q) return true;
      return (
        t.razon_social.toLowerCase().includes(q) ||
        (t.direcciones?.calle_numero || "").toLowerCase().includes(q) ||
        (t.especialidades || []).some((e) => e.toLowerCase().includes(q))
      );
    });
  }, [talleres, query, activeTag]);

  const handleSolicitar = (idTaller: number) => {
    router.push(`/nuevo-servicio?taller_id=${idTaller}`);
  };

  const handleAgendar = (idTaller: number) => {
    router.push(`/nuevo-servicio?taller_id=${idTaller}&modalidad=TALLER`);
  };

  const handleCopyAddress = (taller: TallerMapItem) => {
    const addr = taller.direcciones?.calle_numero;
    if (!addr) return;
    navigator.clipboard?.writeText(addr);
    setCopiedId(taller.id_taller);
    setTimeout(() => setCopiedId(null), 1800);
  };

  return (
    <div className="space-y-5">
      {/* Cabecera */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-primary">
            Red Certificada LinkFix
          </p>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-foreground mt-1">
            Mapa de Talleres y Sucursales
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Explora centros cercanos, revisa tiempos de espera y agenda tu cita o servicio a domicilio.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            asChild
            variant="outline"
            size="sm"
            className="rounded-xl h-10 px-4 text-xs font-semibold cursor-pointer"
          >
            <Link href="/cliente/anuncios">
              <Megaphone className="w-4 h-4 mr-1.5 text-amber-500" aria-hidden="true" />
              Ver anuncios y ofertas
            </Link>
          </Button>
          <Button
            size="sm"
            onClick={() => router.push("/nuevo-servicio?modalidad=TALLER")}
            className="rounded-xl h-10 px-4 text-xs font-semibold bg-primary text-primary-foreground hover:bg-primary/90 cursor-pointer w-fit"
          >
            <CalendarClock className="w-4 h-4 mr-1.5" aria-hidden="true" />
            Agendar cita en taller
          </Button>
        </div>
      </div>

      {/* Split-View Directorio + Mapa Interactivo (estilo Store Locator / 21st.dev) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Columna Izquierda: Buscador + Filtros + Tarjetas */}
        <div className="lg:col-span-5 xl:col-span-4 rounded-2xl border border-border bg-card flex flex-col overflow-hidden h-[360px] sm:h-[440px] lg:h-[620px]">
          <div className="p-4 border-b border-border space-y-3">
            <label className="relative flex items-center">
              <span className="sr-only">Buscar taller</span>
              <Search
                className="w-4 h-4 text-muted-foreground absolute left-3 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Buscar sucursal, colonia o especialidad..."
                className="w-full h-9 rounded-xl border border-input bg-background pl-9 pr-3 text-xs text-foreground placeholder:text-muted-foreground outline-none focus:border-primary focus:ring-3 focus:ring-primary/15"
              />
            </label>

            <div className="flex flex-wrap gap-1.5">
              {FILTER_TAGS.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => setActiveTag(tag)}
                  className={cn(
                    "h-7 px-2.5 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer",
                    activeTag === tag
                      ? "bg-primary text-primary-foreground"
                      : "bg-muted text-muted-foreground hover:text-foreground"
                  )}
                >
                  {tag}
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain divide-y divide-border">
            {loading ? (
              <div className="p-10 flex flex-col items-center justify-center gap-2 text-muted-foreground">
                <Loader2 className="w-5 h-5 animate-spin text-primary" />
                <span className="text-xs">Cargando sucursales...</span>
              </div>
            ) : filteredTalleres.length === 0 ? (
              <div className="p-10 text-center text-xs text-muted-foreground">
                No hay talleres con ese filtro.
              </div>
            ) : (
              filteredTalleres.map((taller) => {
                const isSelected = taller.id_taller === selectedId;
                return (
                  <div
                    key={taller.id_taller}
                    role="button"
                    tabIndex={0}
                    onClick={() => setSelectedId(taller.id_taller)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setSelectedId(taller.id_taller);
                      }
                    }}
                    className={cn(
                      "p-4 cursor-pointer transition-colors space-y-3 outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
                      isSelected
                        ? "bg-primary/5 border-l-2 border-l-primary"
                        : "hover:bg-muted/40"
                    )}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Store className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
                          <h2 className="text-sm font-bold text-foreground truncate">
                            {taller.razon_social}
                          </h2>
                          {taller.visibilidad_activa && (
                            <span
                              className={cn(
                                "inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider shrink-0",
                                taller.plan_suscripcion === "PARTNER"
                                  ? "bg-primary/15 text-primary border border-primary/25"
                                  : "bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/25"
                              )}
                            >
                              <Sparkles className="w-2.5 h-2.5" aria-hidden="true" />
                              {taller.plan_suscripcion === "PARTNER" ? "Partner" : "Destacado"}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground mt-1 flex items-start gap-1">
                          <MapPin className="w-3.5 h-3.5 shrink-0 mt-0.5 text-muted-foreground" aria-hidden="true" />
                          <span className="line-clamp-2">
                            {taller.direcciones?.calle_numero || "Villahermosa, Tabasco"}
                          </span>
                        </p>
                      </div>

                      <div className="flex flex-col items-end gap-1 shrink-0">
                        <span className="inline-flex items-center gap-1 rounded-md bg-amber-500/12 px-2 py-0.5 font-mono text-[11px] font-semibold text-amber-700 dark:text-amber-400">
                          <Star
                            className={cn(
                              "w-3 h-3",
                              (taller.rating_promedio_calculado ?? 0) > 0
                                ? "fill-amber-400 text-amber-400"
                                : "text-muted-foreground"
                            )}
                            aria-hidden="true"
                          />
                          {(taller.rating_promedio_calculado ?? 0) > 0
                            ? taller.rating_promedio_calculado!.toFixed(1)
                            : "Sin calificaciones"}
                        </span>
                        <span
                          className={cn(
                            "text-[10px] font-semibold",
                            taller.abierto === false
                              ? "text-muted-foreground"
                              : "text-emerald-600 dark:text-emerald-400"
                          )}
                        >
                          {taller.abierto === false ? "Cerrado" : "Abierto"}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3 h-3" aria-hidden="true" />
                        Espera {taller.tiempo_espera || "15 min"}
                      </span>
                      {taller.telefono && (
                        <span className="inline-flex items-center gap-1 font-mono">
                          <Phone className="w-3 h-3" aria-hidden="true" />
                          {taller.telefono}
                        </span>
                      )}
                      {taller.servicio_domicilio && (
                        <Badge
                          variant="outline"
                          className="text-[10px] py-0 px-1.5 border-primary/30 text-primary bg-primary/5"
                        >
                          <Truck className="w-2.5 h-2.5 mr-1" aria-hidden="true" />
                          Domicilio
                        </Badge>
                      )}
                    </div>

                    {taller.visibilidad_activa && taller.anuncio_destacado && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          const params = new URLSearchParams({
                            taller_id: String(taller.id_taller),
                            modalidad: "TALLER",
                            promo: `${taller.anuncio_destacado!.etiqueta_promo} · ${taller.anuncio_destacado!.titulo}`,
                            anuncio_id: String(taller.anuncio_destacado!.id_anuncio),
                          });
                          router.push(`/nuevo-servicio?${params.toString()}`);
                        }}
                        className="w-full text-left rounded-xl border border-amber-500/30 bg-amber-500/10 hover:bg-amber-500/15 px-3 py-2 flex items-center justify-between gap-2 transition-colors cursor-pointer"
                      >
                        <div className="flex items-center gap-1.5 min-w-0">
                          <Sparkles className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" aria-hidden="true" />
                          <span className="text-[11px] font-semibold text-amber-800 dark:text-amber-300 truncate">
                            {taller.anuncio_destacado.etiqueta_promo}: {taller.anuncio_destacado.titulo}
                          </span>
                        </div>
                        <ArrowRight className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400 shrink-0" aria-hidden="true" />
                      </button>
                    )}

                    {taller.especialidades && taller.especialidades.length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {taller.especialidades.map((esp) => (
                          <span
                            key={esp}
                            className="rounded-md bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground"
                          >
                            {esp}
                          </span>
                        ))}
                      </div>
                    )}

                    <div className="flex items-center gap-2 pt-1">
                      <Button
                        type="button"
                        size="sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleSolicitar(taller.id_taller);
                        }}
                        className="flex-1 h-8 rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-semibold cursor-pointer"
                      >
                        Solicitar
                        <ArrowRight className="w-3.5 h-3.5 ml-1" aria-hidden="true" />
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleAgendar(taller.id_taller);
                        }}
                        className="flex-1 h-8 rounded-lg text-xs font-semibold cursor-pointer"
                      >
                        Cita
                      </Button>
                      <button
                        type="button"
                        title="Copiar dirección"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleCopyAddress(taller);
                        }}
                        className="h-8 w-8 rounded-lg border border-border bg-background hover:bg-muted flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors cursor-pointer shrink-0"
                      >
                        {copiedId === taller.id_taller ? (
                          <Check className="w-3.5 h-3.5 text-emerald-500" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Columna Derecha: Mapa interactivo full height */}
        <div className="lg:col-span-7 xl:col-span-8 rounded-2xl border border-border bg-card overflow-hidden h-[380px] sm:h-[480px] lg:h-[620px] relative shadow-2xs">
          {loading ? (
            <div className="h-full flex items-center justify-center">
              <Loader2 className="w-7 h-7 animate-spin text-primary" />
            </div>
          ) : (
            <MapaIntegrado
              talleres={filteredTalleres}
              selectedId={selectedId}
              onSelectTaller={setSelectedId}
              onSolicitar={handleSolicitar}
              onAgendar={handleAgendar}
            />
          )}
        </div>
      </div>
    </div>
  );
}
