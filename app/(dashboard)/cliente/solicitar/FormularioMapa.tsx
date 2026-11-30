"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  MapPin,
  Laptop,
  Smartphone,
  Monitor,
  Printer,
  AlertCircle,
  CheckCircle2,
  ArrowLeft,
  ArrowRight,
  Crosshair,
  Loader2,
  ShieldCheck,
  Store,
  Clock,
} from "lucide-react";
import { cn } from "@/lib/utils";

const MapaSelector = dynamic(
  () => import("@/components/ui/MapaSelector").then((mod) => mod.default),
  {
    ssr: false,
    loading: () => (
      <div className="h-full w-full bg-muted/40 flex items-center justify-center animate-pulse">
        <Loader2 className="w-6 h-6 animate-spin text-primary" />
      </div>
    ),
  }
);

const DEVICE_TYPES = [
  { id: "1", label: "Laptop", icon: Laptop },
  { id: "2", label: "Celular", icon: Smartphone },
  { id: "3", label: "PC Escritorio", icon: Monitor },
  { id: "4", label: "Impresora", icon: Printer },
] as const;

const QUICK_SYMPTOMS = [
  "No enciende",
  "Pantalla estrellada o sin imagen",
  "Batería se descarga rápido",
  "Sobrecalentamiento o ruido",
  "Puerto de carga dañado",
  "Lentitud o error de sistema",
];

export default function FormularioMapa({
  taller,
  registrarSolicitud,
}: {
  taller: { razon_social: string; tiempo_espera?: string | null };
  registrarSolicitud: (formData: FormData) => Promise<void>;
}) {
  const [tipoEquipo, setTipoEquipo] = useState("1");
  const [problema, setProblema] = useState("");
  const [coords, setCoords] = useState("");
  const [direccion, setDireccion] = useState("");
  const [loading, setLoading] = useState(false);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [gpsError, setGpsError] = useState("");
  const [externalCoords, setExternalCoords] = useState<{ lat: number; lng: number } | null>(null);

  const handleGetCurrentLocation = () => {
    setGpsError("");
    if (!navigator.geolocation) {
      setGpsError("Tu navegador no soporta geolocalización.");
      return;
    }
    setGpsLoading(true);

    const applyPosition = async (pos: GeolocationPosition) => {
      const location = { lat: pos.coords.latitude, lng: pos.coords.longitude };
      setGpsError("");
      setExternalCoords(location);
      setCoords(`${location.lat.toFixed(5)},${location.lng.toFixed(5)}`);
      setDireccion(`Punto GPS (${location.lat.toFixed(4)}, ${location.lng.toFixed(4)})`);
      try {
        const res = await fetch(
          `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${location.lat}&lon=${location.lng}`
        );
        if (res.ok) {
          const data = await res.json();
          if (data?.display_name) {
            setDireccion(data.display_name);
          }
        }
      } catch {
        // Conserva la etiqueta de coordenadas GPS ya confirmada
      } finally {
        setGpsLoading(false);
      }
    };

    navigator.geolocation.getCurrentPosition(
      applyPosition,
      (err) => {
        if (err.code !== err.PERMISSION_DENIED) {
          navigator.geolocation.getCurrentPosition(
            applyPosition,
            () => {
              setGpsLoading(false);
              setGpsError("No se pudo obtener tu GPS. Toca directamente un punto en el mapa.");
            },
            { enableHighAccuracy: false, timeout: 10000, maximumAge: 120000 }
          );
          return;
        }
        setGpsLoading(false);
        setGpsError("Permiso de ubicación denegado o no disponible. Toca un punto en el mapa.");
      },
      { enableHighAccuracy: true, timeout: 6000, maximumAge: 30000 }
    );
  };

  const handleLocationUpdate = (newCoords: string, newAddress: string) => {
    setCoords(newCoords);
    setDireccion(newAddress);
    setGpsError("");
  };

  const appendSymptom = (text: string) => {
    setProblema((prev) => {
      if (!prev.trim()) return text;
      if (prev.toLowerCase().includes(text.toLowerCase())) return prev;
      return `${prev.trim()}. ${text}`;
    });
  };

  return (
    <div className="space-y-6">
      {/* Cabecera */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <Link
            href="/cliente/talleres"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-primary transition-colors mb-1"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Cambiar sucursal en mapa
          </Link>
          <p className="font-mono text-[11px] font-semibold uppercase tracking-widest text-primary">
            Recepción de Orden Directa
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
            Solicitar reparación en taller
          </h1>
          <p className="text-sm text-muted-foreground">
            Registra tu dispositivo y fija tu ubicación de recolección para acelerar el diagnóstico.
          </p>
        </div>

        {/* Sucursal seleccionada */}
        <div className="rounded-2xl border border-primary/25 bg-primary/5 px-4 py-3 flex items-center gap-3 max-w-sm">
          <span className="size-10 rounded-xl bg-primary text-primary-foreground flex items-center justify-center shrink-0">
            <Store className="w-5 h-5" />
          </span>
          <div className="min-w-0">
            <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-primary">
              Sucursal asignada
            </p>
            <p className="text-sm font-bold text-foreground truncate">{taller.razon_social}</p>
            <p className="text-[11px] text-muted-foreground truncate flex items-center gap-1">
              <Clock className="w-3 h-3 shrink-0" />
              Espera estimada: {taller.tiempo_espera || "15 min"}
            </p>
          </div>
        </div>
      </div>

      {/* Formulario principal en 2 columnas */}
      <form
        action={async (formData) => {
          setLoading(true);
          formData.set("id_tipo", tipoEquipo);
          formData.set("problema", problema);
          formData.set("direccion", direccion);
          formData.set("coordenadas", coords);
          await registrarSolicitud(formData);
        }}
        className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
      >
        {/* Columna izquierda: Equipo y Falla */}
        <div className="lg:col-span-6 space-y-5">
          {/* Paso 1: Equipo */}
          <div className="rounded-2xl border border-border bg-card p-6 space-y-5 shadow-2xs">
            <div className="flex items-center gap-3 pb-3 border-b border-border">
              <span className="size-8 rounded-lg bg-primary/10 text-primary font-mono text-xs font-bold flex items-center justify-center">
                01
              </span>
              <div>
                <h2 className="text-sm font-bold text-foreground">Identificación del equipo</h2>
                <p className="text-xs text-muted-foreground">
                  Indica el tipo, marca y modelo exacto
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <span className="text-xs font-semibold text-foreground block">
                Categoría del dispositivo *
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {DEVICE_TYPES.map((item) => {
                  const Icon = item.icon;
                  const active = tipoEquipo === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setTipoEquipo(item.id)}
                      className={cn(
                        "flex flex-col items-center justify-center gap-1.5 rounded-xl border p-3 text-xs font-semibold transition-all cursor-pointer",
                        active
                          ? "border-primary bg-primary/10 text-primary shadow-2xs"
                          : "border-border bg-background text-muted-foreground hover:text-foreground hover:border-primary/40"
                      )}
                    >
                      <Icon className="w-4 h-4" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>
              <input type="hidden" name="id_tipo" value={tipoEquipo} />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label htmlFor="sol-marca" className="text-xs font-semibold text-foreground">
                  Marca *
                </label>
                <input
                  id="sol-marca"
                  required
                  name="marca"
                  placeholder="Ej. Dell, Apple, Lenovo"
                  className="w-full h-11 rounded-xl border border-input bg-background px-3.5 text-sm text-foreground placeholder:text-muted-foreground outline-none transition-all focus:border-primary focus:ring-3 focus:ring-primary/15"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="sol-modelo" className="text-xs font-semibold text-foreground">
                  Modelo *
                </label>
                <input
                  id="sol-modelo"
                  required
                  name="modelo"
                  placeholder="Ej. Latitude 5420"
                  className="w-full h-11 rounded-xl border border-input bg-background px-3.5 text-sm text-foreground placeholder:text-muted-foreground outline-none transition-all focus:border-primary focus:ring-3 focus:ring-primary/15"
                />
              </div>
            </div>
          </div>

          {/* Paso 2: Diagnóstico inicial */}
          <div className="rounded-2xl border border-border bg-card p-6 space-y-4 shadow-2xs">
            <div className="flex items-center gap-3 pb-3 border-b border-border">
              <span className="size-8 rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400 font-mono text-xs font-bold flex items-center justify-center">
                02
              </span>
              <div>
                <h2 className="text-sm font-bold text-foreground">Síntomas y falla reportada</h2>
                <p className="text-xs text-muted-foreground">
                  Selecciona síntomas rápidos o detalla qué ocurrió
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {QUICK_SYMPTOMS.map((symptom) => (
                <button
                  key={symptom}
                  type="button"
                  onClick={() => appendSymptom(symptom)}
                  className="rounded-lg border border-border bg-muted/40 hover:bg-primary/10 hover:border-primary/35 hover:text-primary px-2.5 py-1 text-[11px] font-medium text-muted-foreground transition-colors cursor-pointer"
                >
                  + {symptom}
                </button>
              ))}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="sol-problema" className="text-xs font-semibold text-foreground">
                Descripción detallada *
              </label>
              <textarea
                id="sol-problema"
                required
                name="problema"
                value={problema}
                onChange={(e) => setProblema(e.target.value)}
                rows={4}
                placeholder="Describe cuándo comenzó la falla, golpes, líquidos o mensajes de error..."
                className="w-full rounded-xl border border-input bg-background p-3.5 text-sm text-foreground placeholder:text-muted-foreground outline-none transition-all focus:border-primary focus:ring-3 focus:ring-primary/15 resize-none"
              />
            </div>
          </div>
        </div>

        {/* Columna derecha: Mapa y Confirmación */}
        <div className="lg:col-span-6 space-y-5">
          <div className="rounded-2xl border border-border bg-card p-6 space-y-4 shadow-2xs">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-border">
              <div className="flex items-center gap-3">
                <span className="size-8 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-mono text-xs font-bold flex items-center justify-center">
                  03
                </span>
                <div>
                  <h2 className="text-sm font-bold text-foreground">Punto de recolección GPS</h2>
                  <p className="text-xs text-muted-foreground">
                    Toca el mapa o usa tu ubicación actual
                  </p>
                </div>
              </div>

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleGetCurrentLocation}
                disabled={gpsLoading}
                className="h-9 rounded-xl border-border text-xs font-semibold cursor-pointer"
              >
                {gpsLoading ? (
                  <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                ) : (
                  <Crosshair className="w-3.5 h-3.5 mr-1.5 text-primary" />
                )}
                Mi GPS actual
              </Button>
            </div>

            {gpsError && (
              <div className="flex items-center gap-2 rounded-xl border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-xs font-medium text-destructive">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{gpsError}</span>
              </div>
            )}

            <div className="h-[300px] w-full rounded-xl overflow-hidden border border-border relative z-0">
              <MapaSelector
                onLocationSelect={handleLocationUpdate}
                externalCoords={externalCoords}
              />
            </div>

            {coords ? (
              <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5 flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                    Ubicación confirmada ({coords})
                  </p>
                  <p className="text-xs font-medium text-foreground mt-0.5 leading-snug">
                    {direccion}
                  </p>
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-border bg-muted/30 p-3.5 flex items-center gap-2.5 text-xs text-muted-foreground">
                <MapPin className="w-4 h-4 text-primary shrink-0" />
                <span>Marca un punto en el mapa para habilitar el envío de la orden.</span>
              </div>
            )}

            <div className="space-y-1.5">
              <label htmlFor="sol-ref" className="text-xs font-semibold text-foreground">
                Referencias de domicilio{" "}
                <span className="text-muted-foreground font-normal">(opcional)</span>
              </label>
              <input
                id="sol-ref"
                name="referencia"
                placeholder="Ej. Casa blanca con portón gris, entre calle Juárez y 27 de Febrero"
                className="w-full h-11 rounded-xl border border-input bg-background px-3.5 text-sm text-foreground placeholder:text-muted-foreground outline-none transition-all focus:border-primary focus:ring-3 focus:ring-primary/15"
              />
            </div>

            <Button
              type="submit"
              disabled={loading || !coords}
              className="w-full h-11 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground font-semibold text-sm shadow-xs transition-all cursor-pointer disabled:opacity-50"
            >
              {loading ? (
                <span className="flex items-center justify-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Registrando orden...
                </span>
              ) : (
                <span className="flex items-center justify-center gap-2">
                  Confirmar y enviar solicitud
                  <ArrowRight className="w-4 h-4" />
                </span>
              )}
            </Button>

            <p className="text-[11px] text-muted-foreground flex items-center gap-1.5 justify-center">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
              Sin cargo anticipado · Recibirás presupuesto para autorizar antes de reparar.
            </p>
          </div>
        </div>
      </form>
    </div>
  );
}
