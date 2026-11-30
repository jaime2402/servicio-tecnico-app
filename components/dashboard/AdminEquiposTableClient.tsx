"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import { QRCodeSVG } from "qrcode.react";
import { useOrigin } from "@/hooks/useOrigin";
import {
  Check,
  Copy,
  ExternalLink,
  Hash,
  Laptop,
  Printer,
  QrCode,
  Search,
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  buildVerificationPath,
  buildVerificationUrl,
} from "@/lib/qr-links";

export interface AdminEquipoRow {
  id_equipo: number;
  marca: string;
  modelo: string;
  numero_serie: string | null;
  codigo_qr: string;
  propietarioNombre: string;
  propietarioEmail: string;
  categoriaNombre: string;
}

export default function AdminEquiposTableClient({
  equipos,
}: {
  equipos: AdminEquipoRow[];
}) {
  const [selected, setSelected] = useState<AdminEquipoRow | null>(null);
  const origin = useOrigin();
  const [copied, setCopied] = useState(false);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("ALL");

  const categories = useMemo(() => {
    const unique = Array.from(new Set(equipos.map((e) => e.categoriaNombre)));
    return ["ALL", ...unique];
  }, [equipos]);

  const filteredEquipos = useMemo(() => {
    const q = query.trim().toLowerCase();
    return equipos.filter((eq) => {
      if (category !== "ALL" && eq.categoriaNombre !== category) return false;
      if (!q) return true;
      return (
        String(eq.id_equipo).includes(q) ||
        eq.marca.toLowerCase().includes(q) ||
        eq.modelo.toLowerCase().includes(q) ||
        (eq.numero_serie || "").toLowerCase().includes(q) ||
        eq.codigo_qr.toLowerCase().includes(q) ||
        eq.propietarioNombre.toLowerCase().includes(q) ||
        eq.propietarioEmail.toLowerCase().includes(q)
      );
    });
  }, [equipos, query, category]);

  const hasActiveFilter = query.trim().length > 0 || category !== "ALL";

  return (
    <>
      {/* Barra local de filtro y búsqueda sobre el inventario */}
      <div className="rounded-2xl border border-border bg-card p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 shadow-2xs">
        <div className="flex flex-wrap items-center gap-1.5 rounded-xl bg-muted/70 p-1 w-fit">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={cn(
                "h-8 px-3 rounded-lg text-xs font-semibold transition-all cursor-pointer",
                category === cat
                  ? "bg-card text-foreground shadow-2xs border border-border"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              {cat === "ALL" ? `Todos (${equipos.length})` : cat}
            </button>
          ))}
        </div>

        <label className="relative flex items-center w-full lg:w-80">
          <span className="sr-only">Filtrar inventario técnico</span>
          <Search
            className="w-4 h-4 text-muted-foreground absolute left-3 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filtrar marca, serie, QR o propietario..."
            className="w-full h-9 rounded-xl border border-input bg-background pl-9 pr-3 text-xs text-foreground placeholder:text-muted-foreground outline-none focus:border-primary focus:ring-3 focus:ring-primary/15"
          />
        </label>
      </div>

      {filteredEquipos.length === 0 ? (
        <div className="rounded-2xl border border-border bg-card py-14 px-6 text-center space-y-3 shadow-2xs">
          <div className="mx-auto size-12 rounded-2xl bg-muted flex items-center justify-center text-muted-foreground">
            <Laptop className="w-6 h-6" aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <p className="text-sm font-bold text-foreground">
              Sin equipos que coincidan
            </p>
            <p className="text-xs text-muted-foreground">
              Ajusta el término de búsqueda o selecciona otra categoría de hardware.
            </p>
          </div>
          {hasActiveFilter && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setQuery("");
                setCategory("ALL");
              }}
              className="rounded-xl h-9 text-xs font-semibold"
            >
              Limpiar filtros
            </Button>
          )}
        </div>
      ) : (
      <>
      {/* Vista móvil en tarjetas */}
      <div className="md:hidden space-y-3">
        {filteredEquipos.map((equipo) => (
          <article
            key={equipo.id_equipo}
            className="rounded-2xl border border-border bg-card p-4 shadow-2xs space-y-3"
          >
            <div className="flex items-start justify-between gap-2.5">
              <div className="flex items-center gap-3 min-w-0">
                <span className="size-9 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
                  <Laptop className="w-4 h-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-foreground truncate">
                    #{equipo.id_equipo} · {equipo.marca} {equipo.modelo}
                  </p>
                  <p className="text-xs text-muted-foreground truncate">
                    {equipo.propietarioNombre} ({equipo.propietarioEmail})
                  </p>
                </div>
              </div>
              <Badge
                variant="outline"
                className="border-primary/30 bg-primary/10 text-primary font-mono text-[10px] uppercase shrink-0"
              >
                {equipo.categoriaNombre}
              </Badge>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border">
              <div className="space-y-0.5 min-w-0">
                <span className="inline-flex items-center gap-1 font-mono text-xs text-foreground">
                  <Hash className="w-3 h-3 text-muted-foreground" aria-hidden="true" />
                  {equipo.numero_serie || "S/N"}
                </span>
                <p className="font-mono text-[10px] font-semibold text-primary truncate">
                  {equipo.codigo_qr}
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setCopied(false);
                  setSelected(equipo);
                }}
                className="h-10 px-3.5 rounded-xl text-xs font-semibold shrink-0"
              >
                <QrCode className="w-3.5 h-3.5 mr-1.5 text-primary" aria-hidden="true" />
                QR Único
              </Button>
            </div>
          </article>
        ))}
      </div>

      {/* Vista escritorio en tabla */}
      <div className="hidden md:block rounded-2xl border border-border bg-card shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader className="bg-muted/40">
              <TableRow className="border-border hover:bg-transparent">
                <TableHead className="w-[80px] pl-5 font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                  ID
                </TableHead>
                <TableHead className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                  Dispositivo
                </TableHead>
                <TableHead className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                  Propietario
                </TableHead>
                <TableHead className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                  Serie / QR Único
                </TableHead>
                <TableHead className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground text-center">
                  Categoría
                </TableHead>
                <TableHead className="pr-5 font-mono text-[11px] uppercase tracking-wider text-muted-foreground text-right">
                  Etiqueta QR
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredEquipos.map((equipo) => (
                <TableRow key={equipo.id_equipo} className="border-border hover:bg-muted/35">
                  <TableCell className="pl-5 font-mono text-xs font-semibold text-primary tabular-nums">
                    #{equipo.id_equipo}
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-3">
                      <span className="size-9 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
                        <Laptop className="w-4 h-4" aria-hidden="true" />
                      </span>
                      <div>
                        <p className="text-sm font-semibold text-foreground leading-none">
                          {equipo.marca}
                        </p>
                        <p className="text-xs text-muted-foreground mt-1">
                          {equipo.modelo}
                        </p>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>
                    <p className="text-sm font-medium text-foreground">
                      {equipo.propietarioNombre}
                    </p>
                    <p className="text-xs text-muted-foreground">{equipo.propietarioEmail}</p>
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-col gap-1">
                      <span className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-muted/50 px-2.5 py-0.5 font-mono text-xs text-foreground w-fit">
                        <Hash className="w-3 h-3 text-muted-foreground" aria-hidden="true" />
                        {equipo.numero_serie || "S/N"}
                      </span>
                      <span className="font-mono text-[10px] font-semibold text-primary">
                        {equipo.codigo_qr}
                      </span>
                    </div>
                  </TableCell>
                  <TableCell className="text-center">
                    <Badge
                      variant="outline"
                      className="border-primary/30 bg-primary/10 text-primary font-mono text-[10px] uppercase"
                    >
                      {equipo.categoriaNombre}
                    </Badge>
                  </TableCell>
                  <TableCell className="pr-5 text-right">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setCopied(false);
                        setSelected(equipo);
                      }}
                      className="h-8 rounded-lg text-xs font-semibold cursor-pointer"
                    >
                      <QrCode className="w-3.5 h-3.5 mr-1 text-primary" aria-hidden="true" />
                      QR Único
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </div>
      </>
      )}

      <Dialog open={!!selected} onOpenChange={(o) => !o && setSelected(null)}>
        <DialogContent className="sm:max-w-[390px] rounded-2xl bg-card border-border">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold text-foreground">
              Activo #{selected?.id_equipo} · Etiqueta QR Única
            </DialogTitle>
            <DialogDescription>
              Etiqueta de identificación permanente para control de laboratorio y garantía.
            </DialogDescription>
          </DialogHeader>
          {selected && (
            <div className="flex flex-col items-center text-center gap-4 pt-1">
              <Link
                href={buildVerificationPath(selected.codigo_qr)}
                className="p-4 rounded-2xl bg-white border border-slate-200 hover:border-primary transition-colors shadow-xs"
                title="Abrir ficha verificada"
              >
                <QRCodeSVG
                  value={buildVerificationUrl(selected.codigo_qr, origin)}
                  size={168}
                  level="M"
                />
              </Link>
              <div className="space-y-1">
                <p className="text-sm font-bold text-foreground">
                  {selected.marca} {selected.modelo}
                </p>
                <p className="font-mono text-xs font-semibold text-primary">
                  {selected.codigo_qr}
                </p>
                <p className="text-xs text-muted-foreground">
                  Titular: {selected.propietarioNombre} · Serie: {selected.numero_serie || "S/N"}
                </p>
              </div>
              <div className="grid grid-cols-2 gap-2 w-full">
                <Button
                  asChild
                  className="w-full h-10 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-semibold"
                >
                  <Link href={buildVerificationPath(selected.codigo_qr)}>
                    <ExternalLink className="w-3.5 h-3.5 mr-1.5" aria-hidden="true" />
                    Ficha QR
                  </Link>
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={async () => {
                    await navigator.clipboard.writeText(
                      buildVerificationUrl(selected.codigo_qr, origin)
                    );
                    setCopied(true);
                    setTimeout(() => setCopied(false), 2000);
                  }}
                  className="w-full h-10 rounded-xl text-xs font-semibold cursor-pointer"
                >
                  {copied ? (
                    <>
                      <Check className="w-3.5 h-3.5 mr-1.5 text-emerald-500" aria-hidden="true" />
                      Copiado
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5 mr-1.5" aria-hidden="true" />
                      Copiar URL
                    </>
                  )}
                </Button>
              </div>
              <Button
                type="button"
                variant="ghost"
                onClick={() => window.print()}
                className="w-full h-9 rounded-xl text-xs font-semibold text-muted-foreground hover:text-foreground cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5 mr-1.5" aria-hidden="true" />
                Imprimir etiqueta de taller
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
