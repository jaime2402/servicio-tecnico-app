"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Circle,
  MapContainer,
  Marker,
  TileLayer,
  ZoomControl,
  useMap,
  useMapEvents,
} from "react-leaflet";
import { useTheme } from "next-themes";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { Layers, Loader2, MapPin, Search, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { isDarkTheme } from "@/lib/themes";

type MapStyleKey = "light" | "dark" | "satellite";

const TILE_LAYERS: Record<
  MapStyleKey,
  {
    label: string;
    url: string;
    attribution: string;
    darkFilter: boolean;
    maxZoom: number;
  }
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

interface SearchSuggestion {
  place_id: number;
  display_name: string;
  lat: string;
  lon: string;
}

function createSelectionPin() {
  return L.divIcon({
    className: "linkfix-select-pin",
    iconSize: [30, 30],
    iconAnchor: [15, 15],
    html: `
      <div style="position:relative;width:30px;height:30px;display:flex;align-items:center;justify-content:center;cursor:grab;">
        <span style="position:absolute;inset:-6px;border-radius:9999px;background:var(--primary);opacity:0.28;animation:ping 1.6s cubic-bezier(0,0,0.2,1) infinite;"></span>
        <span style="position:relative;width:18px;height:18px;border-radius:9999px;background:var(--primary);border:3px solid #ffffff;box-shadow:0 4px 14px rgba(15,23,42,0.5);display:block;"></span>
      </div>
    `,
  });
}

interface MapaSelectorProps {
  onLocationSelect: (coords: string, address: string) => void;
  externalCoords?: { lat: number; lng: number } | null;
  accuracyMeters?: number | null;
}

function MapController({
  target,
  zoom = 16,
}: {
  target?: { lat: number; lng: number } | null;
  zoom?: number;
}) {
  const map = useMap();

  useEffect(() => {
    const container = map.getContainer();
    const timer = window.setTimeout(() => {
      try {
        map.invalidateSize({ animate: false });
      } catch {
        // contenedor oculto
      }
    }, 180);
    const observer =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(() => {
            try {
              map.invalidateSize({ animate: false });
            } catch {
              // contenedor oculto
            }
          })
        : null;
    observer?.observe(container);
    return () => {
      window.clearTimeout(timer);
      observer?.disconnect();
    };
  }, [map]);

  useEffect(() => {
    if (!target || !Number.isFinite(target.lat) || !Number.isFinite(target.lng)) {
      return;
    }
    try {
      map.invalidateSize(false);
      const size = map.getSize();
      if (size.x > 0 && size.y > 0) {
        map.flyTo([target.lat, target.lng], zoom, { duration: 0.7 });
      } else {
        map.setView([target.lat, target.lng], zoom, { animate: false });
      }
    } catch {
      map.setView([target.lat, target.lng], zoom, { animate: false });
    }
  }, [target, zoom, map]);

  return null;
}

async function reverseGeocode(lat: number, lng: number): Promise<string | null> {
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&addressdetails=1`
    );
    if (!res.ok) return null;
    const data = await res.json();
    if (!data?.address) {
      return typeof data?.display_name === "string" ? data.display_name : null;
    }
    const a = data.address;
    const calle = [a.road || a.pedestrian || a.street || a.building, a.house_number].filter(Boolean).join(" ");
    const colonia = a.suburb || a.neighbourhood || a.residential || a.quarter || "";
    const ciudad = a.city || a.town || a.municipality || a.county || "";
    const cp = a.postcode ? `CP ${a.postcode}` : "";
    const estado = a.state || "";

    const parts = [calle, colonia ? `Col. ${colonia}` : "", ciudad, cp, estado].filter(Boolean);
    return parts.length > 0 ? parts.join(", ") : (data.display_name || null);
  } catch {
    return null;
  }
}

interface MapEventsProps {
  position: [number, number] | null;
  accuracyRadius: number | null;
  onPick: (lat: number, lng: number) => void;
}

const MapEvents = ({ position, accuracyRadius, onPick }: MapEventsProps) => {
  const markerRef = useRef<L.Marker | null>(null);
  const icon = useMemo(() => createSelectionPin(), []);

  useMapEvents({
    click(e) {
      onPick(e.latlng.lat, e.latlng.lng);
    },
  });

  if (!position) return null;

  return (
    <>
      {accuracyRadius && accuracyRadius > 30 && (
        <Circle
          center={position}
          radius={Math.min(accuracyRadius, 800)}
          pathOptions={{
            color: accuracyRadius > 150 ? "#f59e0b" : "#10b981",
            fillColor: accuracyRadius > 150 ? "#f59e0b" : "#10b981",
            fillOpacity: 0.12,
            weight: 1.5,
            dashArray: "4 4",
          }}
        />
      )}
      <Marker
        ref={markerRef}
        position={position}
        icon={icon}
        draggable
        eventHandlers={{
          dragend() {
            const m = markerRef.current;
            if (!m) return;
            const { lat, lng } = m.getLatLng();
            onPick(lat, lng);
          },
        }}
      />
    </>
  );
};

function formatAccuracy(meters: number): string {
  if (meters >= 1000) return `±${(meters / 1000).toFixed(1)} km`;
  return `±${Math.round(meters)} m`;
}

export default function MapaSelector({
  onLocationSelect,
  externalCoords,
  accuracyMeters = null,
}: MapaSelectorProps) {
  const { resolvedTheme } = useTheme();
  const validExternal =
    externalCoords &&
    Number.isFinite(externalCoords.lat) &&
    Number.isFinite(externalCoords.lng)
      ? externalCoords
      : null;

  const [prevExternal, setPrevExternal] = useState(validExternal);
  const [position, setPosition] = useState<[number, number] | null>(() =>
    validExternal ? [validExternal.lat, validExternal.lng] : null
  );
  const [flyTarget, setFlyTarget] = useState<{ lat: number; lng: number } | null>(
    validExternal
  );
  const [flyZoom, setFlyZoom] = useState(16);
  const [manualAdjusted, setManualAdjusted] = useState(false);

  if (validExternal !== prevExternal) {
    setPrevExternal(validExternal);
    if (validExternal) {
      setPosition([validExternal.lat, validExternal.lng]);
      setFlyTarget(validExternal);
      setFlyZoom(accuracyMeters && accuracyMeters > 500 ? 14 : 16);
      setManualAdjusted(false);
    }
  }

  const [manualStyle, setManualStyle] = useState<MapStyleKey | null>(null);
  const mapStyle: MapStyleKey =
    manualStyle ?? (isDarkTheme(resolvedTheme) ? "dark" : "light");

  // Buscador de direcciones (Nominatim)
  const [searchQuery, setSearchQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [suggestions, setSuggestions] = useState<SearchSuggestion[]>([]);
  const [searchError, setSearchError] = useState("");

  const handleManualPick = async (lat: number, lng: number) => {
    const coordsFormatted = `${lat.toFixed(5)},${lng.toFixed(5)}`;
    const fallbackLabel = `Punto seleccionado (${lat.toFixed(4)}, ${lng.toFixed(4)})`;
    setPosition([lat, lng]);
    setManualAdjusted(true);
    onLocationSelect(coordsFormatted, fallbackLabel);
    const resolved = await reverseGeocode(lat, lng);
    if (resolved) {
      onLocationSelect(coordsFormatted, resolved);
    }
  };

  const runAddressSearch = async () => {
    const q = searchQuery.trim();
    if (q.length < 3) return;
    setSearching(true);
    setSearchError("");
    try {
      const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&countrycodes=mx&limit=5&viewbox=-93.2,18.2,-92.6,17.8&q=${encodeURIComponent(
        q
      )}`;
      const res = await fetch(url);
      if (!res.ok) throw new Error("search failed");
      const data: SearchSuggestion[] = await res.json();
      if (Array.isArray(data) && data.length > 0) {
        setSuggestions(data);
      } else {
        setSuggestions([]);
        setSearchError("No encontramos esa dirección. Prueba con calle y ciudad.");
      }
    } catch {
      setSearchError("No se pudo consultar el buscador. Toca el mapa para fijar el pin.");
    } finally {
      setSearching(false);
    }
  };

  const handleSelectSuggestion = (item: SearchSuggestion) => {
    const lat = parseFloat(item.lat);
    const lng = parseFloat(item.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
    const coordsFormatted = `${lat.toFixed(5)},${lng.toFixed(5)}`;
    setPosition([lat, lng]);
    setFlyTarget({ lat, lng });
    setFlyZoom(17);
    setManualAdjusted(true);
    setSuggestions([]);
    setSearchError("");
    setSearchQuery(item.display_name.split(",").slice(0, 2).join(","));
    onLocationSelect(coordsFormatted, item.display_name);
  };

  const activeTile = TILE_LAYERS[mapStyle];
  const effectiveAccuracy = manualAdjusted ? null : accuracyMeters;
  const isLowAccuracy = Boolean(effectiveAccuracy && effectiveAccuracy > 150);

  return (
    <div
      className={cn(
        "linkfix-map relative h-full w-full z-0",
        activeTile.darkFilter && "linkfix-map-dark"
      )}
    >
      {/* Buscador de calle / colonia / CP sobre el mapa */}
      <div
        className="absolute top-3 left-3 z-[1000] w-[calc(100%-1.5rem)] sm:w-[270px] max-w-[calc(100%-11rem)]"
        onClick={(e) => e.stopPropagation()}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-1 rounded-xl border border-border bg-card/95 backdrop-blur-md px-2.5 h-9 shadow-md">
          <Search className="w-3.5 h-3.5 text-muted-foreground shrink-0" aria-hidden="true" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setSearchError("");
              if (!e.target.value.trim()) setSuggestions([]);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                void runAddressSearch();
              }
            }}
            placeholder="Buscar calle, colonia o CP..."
            aria-label="Buscar dirección en el mapa"
            className="flex-1 min-w-0 bg-transparent text-xs text-foreground placeholder:text-muted-foreground outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery("");
                setSuggestions([]);
                setSearchError("");
              }}
              aria-label="Limpiar búsqueda"
              className="p-0.5 text-muted-foreground hover:text-foreground cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            disabled={searching || searchQuery.trim().length < 3}
            onClick={() => void runAddressSearch()}
            className="h-6 px-2 rounded-lg bg-primary text-primary-foreground text-[10px] font-semibold disabled:opacity-45 cursor-pointer shrink-0"
          >
            {searching ? <Loader2 className="w-3 h-3 animate-spin" /> : "Ir"}
          </button>
        </div>

        {searchError && (
          <div className="mt-1.5 rounded-xl border border-amber-500/35 bg-card/95 backdrop-blur-md px-3 py-2 text-[11px] text-amber-700 dark:text-amber-300 shadow-lg">
            {searchError}
          </div>
        )}

        {suggestions.length > 0 && (
          <ul className="mt-1.5 rounded-xl border border-border bg-card/98 backdrop-blur-md shadow-xl divide-y divide-border max-h-48 overflow-y-auto">
            {suggestions.map((s) => (
              <li key={s.place_id}>
                <button
                  type="button"
                  onClick={() => handleSelectSuggestion(s)}
                  className="w-full text-left px-3 py-2 text-[11px] text-foreground hover:bg-muted/70 transition-colors flex items-start gap-2 cursor-pointer"
                >
                  <MapPin className="w-3.5 h-3.5 text-primary shrink-0 mt-0.5" aria-hidden="true" />
                  <span className="line-clamp-2 leading-snug">{s.display_name}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Selector de estilo de mapa */}
      <div className="absolute top-3 right-3 z-[1000] hidden sm:flex items-center gap-1 rounded-xl border border-border bg-card/95 backdrop-blur-md p-1 shadow-md">
        <Layers className="w-3.5 h-3.5 text-muted-foreground ml-1.5 mr-0.5" aria-hidden="true" />
        {(Object.keys(TILE_LAYERS) as MapStyleKey[]).map((key) => (
          <button
            key={key}
            type="button"
            aria-pressed={mapStyle === key}
            onClick={() => setManualStyle(key)}
            className={cn(
              "h-7 px-2.5 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer",
              mapStyle === key
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            {TILE_LAYERS[key].label}
          </button>
        ))}
      </div>

      {/* Indicador inferior de coordenadas / precisión / arrastre */}
      <div className="absolute bottom-3 left-3 right-12 z-[1000] pointer-events-none flex flex-wrap items-center gap-1.5">
        <div
          className={cn(
            "inline-flex items-center gap-1.5 rounded-xl border backdrop-blur-md px-3 py-1.5 shadow-md text-[11px] font-medium max-w-full",
            isLowAccuracy
              ? "border-amber-500/45 bg-card/95 text-amber-700 dark:text-amber-300"
              : "border-border bg-card/95 text-foreground"
          )}
        >
          <MapPin className="w-3.5 h-3.5 text-primary shrink-0" aria-hidden="true" />
          <span className="truncate">
            {isLowAccuracy && effectiveAccuracy
              ? `Ubicación aprox. de PC/Wi-Fi (${formatAccuracy(effectiveAccuracy)}) · Busca tu calle o arrastra el pin`
              : position
                ? `${position[0].toFixed(5)}, ${position[1].toFixed(5)} · Arrastra el pin para ajustar`
                : "Busca tu calle o toca el mapa para fijar tu pin"}
          </span>
        </div>
      </div>

      <MapContainer
        center={[17.9895, -92.9475]}
        zoom={14}
        zoomControl={false}
        zoomSnap={0.5}
        zoomDelta={0.5}
        wheelDebounceTime={40}
        wheelPxPerZoomLevel={90}
        className="h-full w-full"
      >
        <ZoomControl position="bottomright" />
        <TileLayer
          key={activeTile.url}
          url={activeTile.url}
          attribution={activeTile.attribution}
          maxZoom={activeTile.maxZoom}
          keepBuffer={4}
          updateWhenZooming={false}
        />
        <MapController target={flyTarget} zoom={flyZoom} />
        <MapEvents
          position={position}
          accuracyRadius={effectiveAccuracy}
          onPick={(lat, lng) => void handleManualPick(lat, lng)}
        />
      </MapContainer>
    </div>
  );
}
