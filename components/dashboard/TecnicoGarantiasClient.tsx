"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  Calendar,
  CheckCircle2,
  Clock,
  Cpu,
  History,
  QrCode,
  Search,
  ShieldAlert,
  ShieldCheck,
  Wrench,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import KpiMetricCard from "@/components/dashboard/KpiMetricCard";
import { buildVerificationPath } from "@/lib/qr-links";
import { cn } from "@/lib/utils";
import type { TecnicoGarantiaItem } from "@/app/(dashboard)/tecnico/garantias/page";

interface Props {
  items: TecnicoGarantiaItem[];
  tecnicoNombre: string;
}

export default function TecnicoGarantiasClient({ items, tecnicoNombre }: Props) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"ALL" | "ACTIVE" | "EXPIRED" | "CLAIM">("ALL");

  const counts = useMemo(() => {
    return {
      all: items.length,
      active: items.filter((i) => i.garantiaActiva).length,
      expired: items.filter((i) => !i.garantiaActiva).length,
      claims: items.filter((i) => i.tieneReclamoAbierto).length,
    };
  }, [items]);

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((item) => {
      if (filter === "ACTIVE" && !item.garantiaActiva) return false;
      if (filter === "EXPIRED" && item.garantiaActiva) return false;
      if (filter === "CLAIM" && !item.tieneReclamoAbierto) return false;
      if (!q) return true;
      return (
        String(item.id_service).includes(q) ||
        item.marca.toLowerCase().includes(q) ||
        item.modelo.toLowerCase().includes(q) ||
        item.clienteNombre.toLowerCase().includes(q) ||
        item.problemaReportado.toLowerCase().includes(q)
      );
    });
  }, [items, query, filter]);

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
            <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
            Control de Calidad · Garantía Digital LinkFix
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground mt-1.5">
            Garantías y Reclamos
          </h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Monitorea el estatus de cobertura de tus reparaciones finalizadas y da atención a reingresos en garantía.
          </p>
        </div>

        <Button
          asChild
          variant="outline"
          className="h-9 rounded-xl text-xs font-semibold cursor-pointer shrink-0"
        >
          <Link href="/tecnico/historial">
            <History className="w-3.5 h-3.5 mr-1.5 text-primary" aria-hidden="true" />
            Ver Historial Completo
          </Link>
        </Button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <KpiMetricCard
          label="Garantías Activas"
          value={String(counts.active)}
          subtitle="Equipos protegidos"
        />
        <KpiMetricCard
          label="Reclamos en Curso"
          value={String(counts.claims)}
          subtitle={counts.claims > 0 ? "Atención prioritaria" : "Sin incidencias"}
          positive={counts.claims === 0}
        />
        <KpiMetricCard
          label="Garantías Vencidas"
          value={String(counts.expired)}
          subtitle="Ciclo 90 días cubierto"
        />
        <KpiMetricCard
          label="Total Intervenciones"
          value={String(counts.all)}
          subtitle="Historial cerrado"
        />
      </div>

      {/* Tabla con Filtros y Buscador */}
      <div className="rounded-2xl border border-border bg-card shadow-2xs overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-border flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 bg-muted/50 p-1 rounded-xl">
            {(
              [
                { id: "ALL", label: `Todas (${counts.all})` },
                { id: "ACTIVE", label: `Activas (${counts.active})` },
                { id: "CLAIM", label: `Reclamos (${counts.claims})` },
                { id: "EXPIRED", label: `Vencidas (${counts.expired})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={cn(
                  "px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer",
                  filter === tab.id
                    ? "bg-card text-foreground shadow-2xs"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative w-full md:w-72">
            <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-2.5 pointer-events-none" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar #folio, equipo o cliente..."
              className="w-full h-9 rounded-xl border border-input bg-background pl-9 pr-3 text-xs text-foreground outline-none focus:border-primary"
            />
          </div>
        </div>

        {filteredItems.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <ShieldCheck className="w-8 h-8 text-muted-foreground/40 mx-auto" />
            <p className="text-sm font-semibold text-foreground">No se encontraron garantías</p>
            <p className="text-xs text-muted-foreground max-w-sm mx-auto">
              {query
                ? "No hay coincidencias con tu búsqueda. Intenta con otro folio o nombre."
                : "No hay registros en esta categoría de garantía."}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="border-border hover:bg-transparent">
                  <TableHead className="w-[120px] font-mono text-[10px] font-bold uppercase tracking-wider">Folio / QR</TableHead>
                  <TableHead className="font-mono text-[10px] font-bold uppercase tracking-wider">Dispositivo</TableHead>
                  <TableHead className="font-mono text-[10px] font-bold uppercase tracking-wider">Cliente</TableHead>
                  <TableHead className="font-mono text-[10px] font-bold uppercase tracking-wider">Estado Garantía</TableHead>
                  <TableHead className="font-mono text-[10px] font-bold uppercase tracking-wider">Días Restantes</TableHead>
                  <TableHead className="font-mono text-[10px] font-bold uppercase tracking-wider">Fecha Cierre</TableHead>
                  <TableHead className="text-right font-mono text-[10px] font-bold uppercase tracking-wider">Acción</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredItems.map((item) => (
                  <TableRow key={item.id_service} className="border-border">
                    <TableCell className="font-mono text-xs font-bold text-foreground">
                      <div className="flex items-center gap-1.5">
                        <span className="text-primary">#{item.id_service}</span>
                        {item.tieneReclamoAbierto && (
                          <Badge className="bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/30 text-[9px] px-1 py-0">
                            RECLAMO #{item.reclamoFolio}
                          </Badge>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <p className="text-xs font-semibold text-foreground">
                        {item.marca} {item.modelo}
                      </p>
                      <p className="text-[11px] text-muted-foreground truncate max-w-[220px]">
                        {item.diagnosticoTecnico || item.problemaReportado}
                      </p>
                    </TableCell>
                    <TableCell>
                      <p className="text-xs font-medium text-foreground">{item.clienteNombre}</p>
                      {item.telefonoCliente && (
                        <p className="font-mono text-[10px] text-muted-foreground">{item.telefonoCliente}</p>
                      )}
                    </TableCell>
                    <TableCell>
                      {item.garantiaActiva ? (
                        <Badge className="border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 font-mono text-[10px]">
                          VIGENTE
                        </Badge>
                      ) : (
                        <Badge variant="outline" className="border-border text-muted-foreground font-mono text-[10px]">
                          EXPIRADA
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className="font-mono text-xs">
                      {item.garantiaActiva ? (
                        <span className="font-bold text-emerald-600 dark:text-emerald-400">
                          {item.garantiaDiasRestantes} días
                        </span>
                      ) : (
                        <span className="text-muted-foreground">0 días</span>
                      )}
                    </TableCell>
                    <TableCell className="font-mono text-[11px] text-muted-foreground">
                      {new Date(item.fechaFinalizacionIso).toLocaleDateString("es-MX", {
                        day: "2-digit",
                        month: "short",
                        year: "numeric",
                      })}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        asChild
                        variant="outline"
                        size="sm"
                        className="h-8 rounded-xl text-xs font-semibold cursor-pointer"
                      >
                        <Link href={`/tecnico/servicio/${item.id_service}`}>
                          Expediente
                          <ArrowRight className="w-3.5 h-3.5 ml-1" />
                        </Link>
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </div>
    </div>
  );
}
