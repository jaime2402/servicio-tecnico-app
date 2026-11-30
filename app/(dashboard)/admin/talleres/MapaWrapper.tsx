"use client";

import dynamic from "next/dynamic";
import { MapPin } from "lucide-react";

const ComponenteMapaInteractivo = dynamic(() => import("./MapaCentros"), {
  ssr: false,
  loading: () => (
    <div className="w-full h-[620px] bg-card rounded-2xl animate-pulse flex flex-col items-center justify-center border border-border gap-3">
      <div className="size-11 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
        <MapPin className="w-5 h-5" />
      </div>
      <p className="font-mono text-xs uppercase tracking-wider text-muted-foreground">
        Cargando mapa de sucursales LinkFix...
      </p>
    </div>
  ),
});

import type { AdminTallerMapItem } from "./MapaCentros";

export default function MapaWrapper({ talleres }: { talleres: AdminTallerMapItem[] }) {
  return <ComponenteMapaInteractivo talleres={talleres} />;
}
