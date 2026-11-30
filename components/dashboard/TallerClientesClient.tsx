"use client";

import { useMemo, useState } from "react";
import { Laptop, Mail, Phone, Search, Star, Users } from "lucide-react";

export interface TallerClientSummary {
  id_usuario: number;
  nombre: string;
  email: string;
  telefono: string | null;
  totalOrdenes: number;
  totalInvertido: number;
  equipos: string[];
  ultimaFechaIso: string;
  ultimaResena: { estrellas: number; comentario: string } | null;
}

export default function TallerClientesClient({
  tallerNombre,
  clientes,
}: {
  tallerNombre: string;
  clientes: TallerClientSummary[];
}) {
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return clientes;
    return clientes.filter((c) =>
      [c.nombre, c.email, c.telefono || "", ...c.equipos]
        .join(" ")
        .toLowerCase()
        .includes(q)
    );
  }, [clientes, query]);

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-primary">
            Cartera Privada · {tallerNombre}
          </p>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-foreground mt-1">
            Mis Clientes ({clientes.length})
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Historial exclusivo de titulares que han reparado equipos en tu taller.
          </p>
        </div>

        <label className="relative sm:w-64">
          <span className="sr-only">Buscar clientes del taller</span>
          <Search
            className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar cliente, correo o equipo..."
            className="w-full h-10 rounded-xl border border-input bg-card pl-9 pr-3 text-xs text-foreground outline-none focus:border-primary"
          />
        </label>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-border bg-card p-12 text-center space-y-2">
          <Users className="w-8 h-8 text-muted-foreground mx-auto" aria-hidden="true" />
          <p className="text-sm font-semibold text-foreground">Sin clientes registrados aquí</p>
          <p className="text-xs text-muted-foreground">
            Conforme recibas solicitudes desde el mapa o tus anuncios, aparecerán en tu cartera.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((c) => (
            <article
              key={c.id_usuario}
              className="rounded-2xl border border-border bg-card p-5 shadow-2xs space-y-3.5"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="text-sm font-bold text-foreground truncate">{c.nombre}</h2>
                  <p className="text-xs text-muted-foreground font-mono flex items-center gap-1.5 mt-0.5">
                    <Mail className="w-3 h-3" aria-hidden="true" />
                    {c.email}
                  </p>
                  {c.telefono && (
                    <p className="text-xs text-muted-foreground font-mono flex items-center gap-1.5 mt-0.5">
                      <Phone className="w-3 h-3" aria-hidden="true" />
                      {c.telefono}
                    </p>
                  )}
                </div>

                <div className="text-right shrink-0">
                  <p className="font-mono text-sm font-bold text-primary tabular-nums">
                    ${c.totalInvertido.toLocaleString("es-MX", { minimumFractionDigits: 2 })}
                  </p>
                  <p className="font-mono text-[10px] text-muted-foreground">
                    {c.totalOrdenes} {c.totalOrdenes === 1 ? "orden" : "órdenes"}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {c.equipos.map((eq) => (
                  <span
                    key={eq}
                    className="inline-flex items-center gap-1 rounded-md border border-border bg-muted/40 px-2 py-0.5 text-[11px] font-medium text-foreground"
                  >
                    <Laptop className="w-3 h-3 text-primary" aria-hidden="true" />
                    {eq}
                  </span>
                ))}
              </div>

              {c.ultimaResena && (
                <div className="rounded-xl border border-amber-500/20 bg-amber-500/6 p-3 text-xs space-y-1">
                  <span className="inline-flex items-center gap-1 font-mono text-[11px] font-bold text-amber-600 dark:text-amber-400">
                    <Star className="w-3 h-3 fill-amber-400 text-amber-400" aria-hidden="true" />
                    {c.ultimaResena.estrellas}.0 · Reseña en tu taller
                  </span>
                  <p className="text-foreground/90 italic">&ldquo;{c.ultimaResena.comentario}&rdquo;</p>
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
