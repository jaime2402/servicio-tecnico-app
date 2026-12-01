"use client";

import { useState, useEffect, useRef, useSyncExternalStore } from "react";
import { MapContainer, TileLayer, Marker, Popup, Tooltip, useMap } from "react-leaflet";
import { useTheme } from "next-themes";
import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { Crosshair, Layers, MapPin, Megaphone, Sparkles, Star, Store, Wrench } from "lucide-react";
import { isDarkTheme } from "@/lib/themes";
import { cn } from "@/lib/utils";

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

function createCenterPin(selected: boolean) {
  const color = selected ? "var(--primary)" : "#10b981";
  const ring = selected
    ? `<span style="position:absolute;inset:-8px;border-radius:9999px;background:${color};opacity:0.28;animation:ping 1.6s cubic-bezier(0,0,0.2,1) infinite;"></span>`
    : "";
  return L.divIcon({
    className: "linkfix-admin-pin",
    iconSize: [28, 28],
    iconAnchor: [14, 14],
    popupAnchor: [0, -14],
    html: `
      <div style="position:relative;width:28px;height:28px;display:flex;align-items:center;justify-content:center;">
        ${ring}
        <span style="position:relative;width:${selected ? 20 : 16}px;height:${selected ? 20 : 16}px;border-radius:9999px;background:${color};border:3px solid #ffffff;box-shadow:0 6px 14px rgba(15,23,42,0.45);display:block;"></span>
      </div>
    `,
  });
}

function FlyAdmin({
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
    const timer = window.setTimeout(() => map.invalidateSize({ animate: false }), 180);
    const observer =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(() => map.invalidateSize({ animate: false }))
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

export interface AdminTallerMapItem {
  id_taller: number;
  razon_social: string;
  rating_promedio_calculado?: number;
  visibilidad_activa?: boolean;
  plan_suscripcion?: "FREE" | "PRO" | "PARTNER";
  anuncios_activos_count?: number;
  direcciones?: {
    calle_numero?: string;
    coordenadas_gps?: string | null;
  } | null;
  tecnicos?: {
    id_tecnico: number;
    nom_1: string;
    apellido_1: string;
  }[];
}

function parseCoords(taller: AdminTallerMapItem): [number, number] {
  if (taller.direcciones?.coordenadas_gps) {
    const parts = taller.direcciones.coordenadas_gps.split(",");
    if (parts.length === 2) {
      const lat = parseFloat(parts[0].trim());
      const lng = parseFloat(parts[1].trim());
      if (!isNaN(lat) && !isNaN(lng)) return [lat, lng];
    }
  }
  return DEFAULT_CENTER;
}

export default function MapaCentros({ talleres }: { talleres: AdminTallerMapItem[] }) {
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
  const [selectedId, setSelectedId] = useState<number | null>(
    talleres[0]?.id_taller ?? null
  );

  if (!isMounted) {
    return (
      <div className="w-full h-[620px] bg-card rounded-2xl flex items-center justify-center border border-border animate-pulse">
        <p className="font-mono text-xs uppercase tracking-widest text-muted-foreground">
          Sincronizando red de sucursales...
        </p>
      </div>
    );
  }

  const selectedTaller = talleres.find((t) => t.id_taller === selectedId);
  const targetCoords = selectedTaller ? parseCoords(selectedTaller) : null;
  const activeTile = TILE_LAYERS[mapStyle];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
      {/* Directorio lateral de centros */}
      <div className="lg:col-span-4 rounded-2xl border border-border bg-card overflow-hidden flex flex-col h-[340px] sm:h-[420px] lg:h-[620px]">
        <div className="p-4 border-b border-border flex items-center justify-between shrink-0">
          <span className="text-xs font-bold text-foreground">
            Sucursales ({talleres.length})
          </span>
          <span className="font-mono text-[10px] text-emerald-600 dark:text-emerald-400">
            ● En línea
          </span>
        </div>
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain divide-y divide-border">
          {talleres.map((taller) => {
            const active = taller.id_taller === selectedId;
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
                  "p-4 cursor-pointer transition-colors space-y-2.5 outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
                  active ? "bg-primary/5 border-l-2 border-l-primary" : "hover:bg-muted/40"
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <h3 className="text-sm font-bold text-foreground truncate">
                        {taller.razon_social}
                      </h3>
                      <span
                        className={cn(
                          "inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider shrink-0 border",
                          taller.plan_suscripcion === "PARTNER"
                            ? "bg-primary/15 text-primary border-primary/25"
                            : taller.plan_suscripcion === "PRO"
                              ? "bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/25"
                              : "bg-muted text-muted-foreground border-border"
                        )}
                      >
                        {taller.visibilidad_activa && <Sparkles className="w-2.5 h-2.5" />}
                        {taller.plan_suscripcion || "FREE"}
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">
                      {taller.direcciones?.calle_numero || "Dirección no registrada"}
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-md bg-amber-500/12 px-2 py-0.5 font-mono text-[11px] font-semibold text-amber-700 dark:text-amber-400 shrink-0 tabular-nums">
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
                <div className="flex flex-wrap gap-1.5">
                  {taller.tecnicos && taller.tecnicos.length > 0 ? (
                    taller.tecnicos.map((tec) => (
                      <span
                        key={tec.id_tecnico}
                        className="inline-flex items-center gap-1 rounded-md bg-muted px-2 py-0.5 text-[11px] font-medium text-foreground"
                      >
                        <Wrench className="w-3 h-3 text-primary" />
                        {tec.nom_1} {tec.apellido_1}
                      </span>
                    ))
                  ) : (
                    <span className="text-[11px] text-muted-foreground italic">
                      Sin técnicos asignados
                    </span>
                  )}
                  {(taller.anuncios_activos_count ?? 0) > 0 && (
                    <span className="inline-flex items-center gap-1 rounded-md bg-amber-500/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-amber-700 dark:text-amber-400">
                      <Megaphone className="w-3 h-3" />
                      {taller.anuncios_activos_count} anuncio{taller.anuncios_activos_count === 1 ? "" : "s"}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Mapa principal */}
      <div
        className={cn(
          "linkfix-map lg:col-span-8 rounded-2xl overflow-hidden border border-border relative z-0 h-[380px] sm:h-[480px] lg:h-[620px] shadow-2xs",
          activeTile.darkFilter && "linkfix-map-dark"
        )}
      >
        <div className="absolute top-3 right-3 z-[1000] flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setResetTick((prev) => prev + 1)}
            title="Centrar mapa"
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

        <MapContainer
          center={targetCoords || DEFAULT_CENTER}
          zoom={13}
          zoomSnap={0.5}
          zoomDelta={0.5}
          wheelDebounceTime={40}
          wheelPxPerZoomLevel={90}
          className="w-full h-full"
        >
          <TileLayer
            key={activeTile.url}
            attribution={activeTile.attribution}
            url={activeTile.url}
            maxZoom={activeTile.maxZoom}
            keepBuffer={4}
            updateWhenZooming={false}
          />
          <FlyAdmin target={targetCoords} resetTick={resetTick} />

          {talleres.map((taller) => {
            const coords = parseCoords(taller);
            const active = taller.id_taller === selectedId;
            return (
              <Marker
                key={taller.id_taller}
                position={coords}
                icon={createCenterPin(active)}
                eventHandlers={{
                  click: () => setSelectedId(taller.id_taller),
                }}
              >
                <Tooltip direction="top" offset={[0, -14]} opacity={0.96}>
                  <span className="font-semibold text-xs text-foreground">
                    {taller.razon_social}
                  </span>
                </Tooltip>
                <Popup maxWidth={280}>
                  <div className="w-[240px] font-sans text-card-foreground space-y-2.5">
                    <div className="flex items-center gap-2 pb-2 border-b border-border">
                      <span className="size-7 rounded-lg bg-primary text-primary-foreground flex items-center justify-center shrink-0">
                        <Store className="w-3.5 h-3.5" />
                      </span>
                      <span className="font-bold text-xs text-foreground truncate">
                        {taller.razon_social}
                      </span>
                    </div>
                    <p className="text-[11px] text-muted-foreground flex items-start gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-primary shrink-0 mt-0.5" />
                      {taller.direcciones?.calle_numero || "Sin dirección"}
                    </p>
                    <p className="text-[11px] font-semibold text-foreground tabular-nums">
                      Técnicos asignados: {taller.tecnicos?.length ?? 0} · Plan: {taller.plan_suscripcion || "FREE"}
                    </p>
                  </div>
                </Popup>
              </Marker>
            );
          })}
        </MapContainer>
      </div>
    </div>
  );
}
