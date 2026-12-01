"use client";

import { useState, useEffect, useMemo, useRef, useSyncExternalStore } from "react";
import { MapContainer, TileLayer, Marker, Popup, Tooltip, useMap } from "react-leaflet";
import { useTheme } from "next-themes";
import "leaflet/dist/leaflet.css";
import L from "leaflet";
import {
  ArrowRight,
  CalendarClock,
  Crosshair,
  Layers,
  MapPin,
  Sparkles,
  Star,
  Store,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { isDarkTheme } from "@/lib/themes";
import { cn } from "@/lib/utils";

export interface TallerMapItem {
  id_taller: number;
  razon_social: string;
  rfc?: string;
  rating_promedio_calculado?: number;
  horario?: string;
  telefono?: string;
  tiempo_espera?: string;
  especialidades?: string[];
  servicio_domicilio?: boolean;
  abierto?: boolean;
  visibilidad_activa?: boolean;
  plan_suscripcion?: "FREE" | "PRO" | "PARTNER";
  anuncios_activos_count?: number;
  anuncio_destacado?: {
    id_anuncio: number;
    titulo: string;
    etiqueta_promo: string;
  } | null;
  direcciones?: {
    calle_numero?: string;
    colonia?: string | null;
    coordenadas_gps?: string | null;
  } | null;
  tecnicos?: { id_tecnico: number; nom_1: string; apellido_1: string }[];
  _count?: { tecnicos: number };
}

type MapStyleKey = "light" | "dark" | "satellite";

const TILE_LAYERS: Record<
  MapStyleKey,
  { label: string; url: string; attribution: string; darkFilter: boolean; maxZoom: number }
> = {
  light: {
    label: "Claro",
    url: "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
    attribution: "&copy; OpenStreetMap contributors",
    darkFilter: false,
    maxZoom: 19,
  },
  dark: {
    label: "Oscuro",
    url: "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
    attribution: "&copy; OpenStreetMap contributors",
    darkFilter: true,
    maxZoom: 19,
  },
  satellite: {
    label: "Satélite",
    url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
    attribution: "&copy; Esri &mdash; World Imagery",
    darkFilter: false,
    maxZoom: 18,
  },
};

const DEFAULT_CENTER: [number, number] = [17.994, -92.938];

export function parseTallerCoords(taller: TallerMapItem): [number, number] {
  const gps = taller.direcciones?.coordenadas_gps;
  if (gps) {
    const parts = gps.split(",");
    if (parts.length === 2) {
      const lat = parseFloat(parts[0].trim());
      const lng = parseFloat(parts[1].trim());
      if (!isNaN(lat) && !isNaN(lng)) return [lat, lng];
    }
  }
  return DEFAULT_CENTER;
}

function createPulsingPin(
  selected: boolean,
  featured: boolean,
  plan?: "FREE" | "PRO" | "PARTNER"
) {
  const isPartner = featured && plan === "PARTNER";
  const isPro = featured && plan === "PRO";
  const color = isPartner
    ? "#f59e0b"
    : isPro
      ? selected
        ? "#10b981"
        : "#059669"
      : selected
        ? "var(--primary)"
        : "var(--chart-2)";
  const ringColor = isPartner ? "#f59e0b" : isPro ? "#10b981" : color;
  const ring =
    selected || featured
      ? `<span style="position:absolute;inset:${selected ? -8 : -5}px;border-radius:9999px;background:${ringColor};opacity:${selected ? 0.34 : 0.24};${selected || isPartner ? "animation:ping 1.6s cubic-bezier(0,0,0.2,1) infinite;" : ""}"></span>`
      : "";
  const size = selected ? (isPartner ? 22 : 20) : isPartner ? 19 : featured ? 17 : 14;

  return L.divIcon({
    className: "linkfix-custom-pin",
    iconSize: [28, 28],
    iconAnchor: [14, 14],
    popupAnchor: [0, -16],
    html: `
      <div style="position:relative;width:28px;height:28px;display:flex;align-items:center;justify-content:center;">
        ${ring}
        <span style="position:relative;width:${size}px;height:${size}px;border-radius:9999px;background:${color};border:3px solid ${isPartner ? "#fef3c7" : "#ffffff"};box-shadow:0 6px 16px ${isPartner ? "rgba(245,158,11,0.55)" : "rgba(15,23,42,0.45)"};display:block;transition:all 180ms ease;"></span>
      </div>
    `,
  });
}

function MapViewportSync({
  target,
  resetTick,
}: {
  target: [number, number] | null;
  resetTick: number;
}) {
  const map = useMap();
  const lastTargetKeyRef = useRef<string | null>(null);

  useEffect(() => {
    const container = map.getContainer();
    const timer = window.setTimeout(() => {
      map.invalidateSize({ animate: false });
    }, 180);
    const observer =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(() => {
            map.invalidateSize({ animate: false });
          })
        : null;
    observer?.observe(container);
    return () => {
      window.clearTimeout(timer);
      observer?.disconnect();
    };
  }, [map]);

  const targetLat = target?.[0] ?? null;
  const targetLng = target?.[1] ?? null;

  useEffect(() => {
    if (targetLat === null || targetLng === null) {
      lastTargetKeyRef.current = null;
      return;
    }
    const key = `${targetLat.toFixed(6)},${targetLng.toFixed(6)}`;
    if (key === lastTargetKeyRef.current) return;
    lastTargetKeyRef.current = key;
    map.flyTo([targetLat, targetLng], 15, { duration: 0.65 });
  }, [targetLat, targetLng, map]);

  useEffect(() => {
    if (resetTick > 0) {
      lastTargetKeyRef.current = null;
      map.flyTo(DEFAULT_CENTER, 13, { duration: 0.7 });
    }
  }, [resetTick, map]);

  return null;
}

interface MapaTalleresProps {
  talleres: TallerMapItem[];
  selectedId?: number | null;
  onSelectTaller?: (idTaller: number) => void;
  onSolicitar: (idTaller: number) => void;
  onAgendar?: (idTaller: number) => void;
}

export default function MapaTalleres({
  talleres,
  selectedId,
  onSelectTaller,
  onSolicitar,
  onAgendar,
}: MapaTalleresProps) {
  const { resolvedTheme } = useTheme();
  const isMounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );
  const [manualStyle, setManualStyle] = useState<MapStyleKey | null>(null);
  const mapStyle: MapStyleKey =
    manualStyle ?? (isDarkTheme(resolvedTheme) ? "dark" : "light");
  const setMapStyle = (next: MapStyleKey) => setManualStyle(next);
  const [resetTick, setResetTick] = useState(0);

  const selectedCoords = useMemo(() => {
    if (!selectedId) return null;
    const found = talleres.find((t) => t.id_taller === selectedId);
    return found ? parseTallerCoords(found) : null;
  }, [selectedId, talleres]);

  if (!isMounted) {
    return (
      <div className="w-full h-full bg-muted/40 flex flex-col items-center justify-center animate-pulse">
        <p className="font-mono text-xs uppercase tracking-widest text-muted-foreground">
          Cargando mapa interactivo LinkFix...
        </p>
      </div>
    );
  }

  const activeTile = TILE_LAYERS[mapStyle];

  return (
    <div
      className={cn(
        "linkfix-map w-full h-full relative z-0",
        activeTile.darkFilter && "linkfix-map-dark"
      )}
    >
      {/* Selector de estilo de mapa + Recentrar */}
      <div className="absolute top-3 right-3 z-[1000] flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => setResetTick((prev) => prev + 1)}
          title="Centrar en Villahermosa"
          aria-label="Centrar mapa en Villahermosa"
          className="h-9 w-9 rounded-xl border border-border bg-card/95 backdrop-blur-md text-muted-foreground hover:text-foreground shadow-md flex items-center justify-center transition-colors cursor-pointer"
        >
          <Crosshair className="w-4 h-4" aria-hidden="true" />
        </button>

        <div className="flex items-center gap-1 rounded-xl border border-border bg-card/95 backdrop-blur-md p-1 shadow-md">
          <Layers className="w-3.5 h-3.5 text-muted-foreground ml-1.5 mr-0.5 hidden sm:block" aria-hidden="true" />
          {(Object.keys(TILE_LAYERS) as MapStyleKey[]).map((key) => (
            <button
              key={key}
              type="button"
              aria-pressed={mapStyle === key}
              onClick={() => setMapStyle(key)}
              className={cn(
                "h-8 sm:h-7 px-2.5 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer",
                mapStyle === key
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              {TILE_LAYERS[key].label}
            </button>
          ))}
        </div>
      </div>

      {/* Location Tag flotante */}
      <div className="absolute bottom-3 left-3 z-[1000] inline-flex items-center gap-2 rounded-xl border border-border bg-card/95 backdrop-blur-md px-3 py-1.5 shadow-md">
        <span className="relative flex size-2">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
          <span className="relative inline-flex rounded-full size-2 bg-emerald-500" />
        </span>
        <span className="font-mono text-[11px] font-semibold text-foreground">
          Villahermosa, Tab.
        </span>
        <span className="text-[11px] text-muted-foreground">
          · {talleres.length} centros activos
        </span>
      </div>

      <MapContainer
        center={selectedCoords || DEFAULT_CENTER}
        zoom={13}
        className="w-full h-full"
        zoomControl={true}
        zoomSnap={0.5}
        zoomDelta={0.5}
        wheelDebounceTime={40}
        wheelPxPerZoomLevel={90}
      >
        <TileLayer
          key={activeTile.url}
          attribution={activeTile.attribution}
          url={activeTile.url}
          maxZoom={activeTile.maxZoom}
          keepBuffer={4}
          updateWhenZooming={false}
        />
        <MapViewportSync target={selectedCoords} resetTick={resetTick} />

        {talleres.map((taller) => {
          const coords = parseTallerCoords(taller);
          const isSelected = taller.id_taller === selectedId;
          const isFeatured = Boolean(taller.visibilidad_activa);

          return (
            <Marker
              key={taller.id_taller}
              position={coords}
              icon={createPulsingPin(isSelected, isFeatured, taller.plan_suscripcion)}
              eventHandlers={{
                click: () => onSelectTaller?.(taller.id_taller),
              }}
            >
              <Tooltip direction="top" offset={[0, -14]} opacity={0.96}>
                <span className="font-semibold text-xs text-foreground">
                  {taller.razon_social}
                  {isFeatured ? " ★" : ""}
                </span>
              </Tooltip>

              <Popup maxWidth={300}>
                <div className="w-[248px] font-sans text-card-foreground space-y-3">
                  <div className="flex items-start justify-between gap-2 pb-2 border-b border-border">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={cn(
                          "size-7 rounded-lg flex items-center justify-center shrink-0",
                          isFeatured
                            ? "bg-amber-500 text-slate-950"
                            : "bg-primary text-primary-foreground"
                        )}
                      >
                        <Store className="w-3.5 h-3.5" />
                      </span>
                      <div className="min-w-0">
                        <p className="font-bold text-xs text-foreground truncate">
                          {taller.razon_social}
                        </p>
                        <p className="text-[10px] text-muted-foreground">
                          {isFeatured
                            ? `${taller.plan_suscripcion === "PARTNER" ? "Partner" : "Pro"} Destacado · `
                            : ""}
                          Espera: {taller.tiempo_espera || "15 min"}
                        </p>
                      </div>
                    </div>
                    <span className="inline-flex items-center gap-0.5 text-[11px] font-bold text-amber-600 dark:text-amber-400 shrink-0 tabular-nums">
                      <Star
                        className={cn(
                          "w-3 h-3",
                          (taller.rating_promedio_calculado ?? 0) > 0
                            ? "fill-amber-400 text-amber-400"
                            : "text-muted-foreground"
                        )}
                      />
                      {(taller.rating_promedio_calculado ?? 0) > 0
                        ? taller.rating_promedio_calculado!.toFixed(1)
                        : "Nuevo"}
                    </span>
                  </div>

                  {isFeatured && taller.anuncio_destacado && (
                    <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-1.5 text-[11px] flex items-center gap-1.5 text-amber-800 dark:text-amber-300">
                      <Sparkles className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate font-semibold">
                        {taller.anuncio_destacado.etiqueta_promo} · {taller.anuncio_destacado.titulo}
                      </span>
                    </div>
                  )}

                  <p className="text-[11px] text-muted-foreground flex items-start gap-1.5 leading-snug">
                    <MapPin className="w-3.5 h-3.5 text-primary shrink-0 mt-0.5" />
                    {taller.direcciones?.calle_numero || "Sucursal certificada"}
                  </p>

                  <div className="grid grid-cols-1 gap-1.5">
                    <Button
                      size="sm"
                      onClick={() => onSolicitar(taller.id_taller)}
                      className="w-full bg-primary hover:bg-primary/90 text-primary-foreground font-semibold text-xs h-8 rounded-lg cursor-pointer"
                    >
                      Solicitar reparación
                      <ArrowRight className="w-3.5 h-3.5 ml-1" />
                    </Button>
                    {onAgendar && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => onAgendar(taller.id_taller)}
                        className="w-full border-border text-foreground hover:bg-muted font-semibold text-xs h-8 rounded-lg cursor-pointer"
                      >
                        <CalendarClock className="w-3.5 h-3.5 mr-1 text-primary" />
                        Agendar cita en taller
                      </Button>
                    )}
                  </div>
                </div>
              </Popup>
            </Marker>
          );
        })}
      </MapContainer>
    </div>
  );
}
