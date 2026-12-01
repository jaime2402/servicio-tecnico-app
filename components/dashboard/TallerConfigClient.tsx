"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Save, Store, Truck } from "lucide-react";
import { Button } from "@/components/ui/button";
import AppearanceSettingsCard from "@/components/ui/AppearanceSettingsCard";
import { useToast } from "@/components/ui/ToastProvider";
import { cn } from "@/lib/utils";

const SPECIALTY_OPTIONS = [
  "Laptops",
  "Smartphones",
  "Apple",
  "Microsoldadura",
  "Pantallas OLED",
  "Baterías",
  "Consolas",
  "Recuperación Datos",
];

export default function TallerConfigClient({
  initialData,
}: {
  initialData: {
    razon_social: string;
    rfc: string;
    direccion: string;
    telefono: string;
    horario: string;
    tiempo_espera: string;
    descripcion: string;
    servicio_domicilio: boolean;
    abierto: boolean;
    especialidades: string[];
  };
}) {
  const router = useRouter();
  const toast = useToast();
  const [razonSocial, setRazonSocial] = useState(initialData.razon_social);
  const [direccion, setDireccion] = useState(initialData.direccion);
  const [telefono, setTelefono] = useState(initialData.telefono);
  const [horario, setHorario] = useState(initialData.horario);
  const [tiempoEspera, setTiempoEspera] = useState(initialData.tiempo_espera);
  const [descripcion, setDescripcion] = useState(initialData.descripcion);
  const [domicilio, setDomicilio] = useState(initialData.servicio_domicilio);
  const [abierto, setAbierto] = useState(initialData.abierto);
  const [especialidades, setEspecialidades] = useState<string[]>(initialData.especialidades);
  const [saving, setSaving] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/taller/dashboard", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "ACTUALIZAR_LOCAL",
          razon_social: razonSocial,
          direccion,
          telefono,
          horario,
          tiempo_espera: tiempoEspera,
          descripcion,
          servicio_domicilio: domicilio,
          abierto,
          especialidades,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        toast.success("Local actualizado", data.message);
        router.refresh();
      } else {
        toast.error("Error", data.error || "Revisa los campos.");
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="w-full space-y-6 pb-10">
      <div>
        <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-primary">
          Ficha Pública en el Mapa
        </p>
        <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-foreground mt-1">
          Configuración de Mi Local
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          Mantén actualizados tus horarios, dirección y especialidades visibles para los clientes.
        </p>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      <form
        onSubmit={handleSave}
        className="xl:col-span-6 rounded-2xl border border-border bg-card p-6 space-y-5 shadow-2xs"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label htmlFor="loc-razon" className="text-xs font-semibold text-foreground">
              Nombre comercial del taller *
            </label>
            <input
              id="loc-razon"
              required
              value={razonSocial}
              onChange={(e) => setRazonSocial(e.target.value)}
              className="w-full h-11 rounded-xl border border-input bg-background px-3.5 text-sm text-foreground outline-none focus:border-primary"
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="loc-tel" className="text-xs font-semibold text-foreground">
              Teléfono de atención
            </label>
            <input
              id="loc-tel"
              type="tel"
              value={telefono}
              onChange={(e) => setTelefono(e.target.value)}
              className="w-full h-11 rounded-xl border border-input bg-background px-3.5 text-sm text-foreground outline-none focus:border-primary"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="loc-dir" className="text-xs font-semibold text-foreground">
            Dirección del local *
          </label>
          <input
            id="loc-dir"
            required
            value={direccion}
            onChange={(e) => setDireccion(e.target.value)}
            className="w-full h-11 rounded-xl border border-input bg-background px-3.5 text-sm text-foreground outline-none focus:border-primary"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label htmlFor="loc-horario" className="text-xs font-semibold text-foreground">
              Horario de atención
            </label>
            <input
              id="loc-horario"
              value={horario}
              onChange={(e) => setHorario(e.target.value)}
              className="w-full h-11 rounded-xl border border-input bg-background px-3.5 text-sm text-foreground outline-none focus:border-primary"
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="loc-espera" className="text-xs font-semibold text-foreground">
              Tiempo promedio de espera
            </label>
            <input
              id="loc-espera"
              value={tiempoEspera}
              onChange={(e) => setTiempoEspera(e.target.value)}
              placeholder="Ej. 15 min"
              className="w-full h-11 rounded-xl border border-input bg-background px-3.5 text-sm text-foreground outline-none focus:border-primary"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="loc-desc" className="text-xs font-semibold text-foreground">
            Descripción comercial del local
          </label>
          <textarea
            id="loc-desc"
            rows={3}
            maxLength={320}
            value={descripcion}
            onChange={(e) => setDescripcion(e.target.value)}
            className="w-full rounded-xl border border-input bg-background p-3 text-sm text-foreground outline-none focus:border-primary resize-none"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="flex items-center justify-between gap-3 rounded-xl border border-border bg-muted/35 px-4 py-3 cursor-pointer">
            <span className="inline-flex items-center gap-2 text-xs font-semibold text-foreground">
              <Store className="w-4 h-4 text-emerald-500" aria-hidden="true" />
              Local abierto al público
            </span>
            <input
              type="checkbox"
              checked={abierto}
              onChange={(e) => setAbierto(e.target.checked)}
              className="accent-primary size-4"
            />
          </label>

          <label className="flex items-center justify-between gap-3 rounded-xl border border-border bg-muted/35 px-4 py-3 cursor-pointer">
            <span className="inline-flex items-center gap-2 text-xs font-semibold text-foreground">
              <Truck className="w-4 h-4 text-primary" aria-hidden="true" />
              Servicio técnico a domicilio
            </span>
            <input
              type="checkbox"
              checked={domicilio}
              onChange={(e) => setDomicilio(e.target.checked)}
              className="accent-primary size-4"
            />
          </label>
        </div>

        <fieldset className="space-y-2">
          <legend className="text-xs font-semibold text-foreground">
            Especialidades visibles en el mapa
          </legend>
          <div className="flex flex-wrap gap-2">
            {SPECIALTY_OPTIONS.map((esp) => {
              const active = especialidades.includes(esp);
              return (
                <button
                  key={esp}
                  type="button"
                  aria-pressed={active}
                  onClick={() =>
                    setEspecialidades((prev) =>
                      prev.includes(esp) ? prev.filter((x) => x !== esp) : [...prev, esp]
                    )
                  }
                  className={cn(
                    "h-9 px-3 rounded-xl border text-xs font-semibold transition-colors cursor-pointer",
                    active
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-border bg-muted/30 text-muted-foreground hover:text-foreground"
                  )}
                >
                  {esp}
                </button>
              );
            })}
          </div>
        </fieldset>

        <Button
          type="submit"
          disabled={saving}
          className="h-11 px-5 rounded-xl bg-primary text-primary-foreground text-xs font-semibold uppercase tracking-wider"
        >
          {saving ? (
            <Loader2 className="w-4 h-4 mr-2 animate-spin" aria-hidden="true" />
          ) : (
            <Save className="w-4 h-4 mr-2" aria-hidden="true" />
          )}
          Guardar cambios del local
        </Button>
      </form>

      {/* Personalización visual y temas para el dueño del taller */}
      <div className="xl:col-span-6">
        <AppearanceSettingsCard />
      </div>
      </div>
    </div>
  );
}
