"use client";

import { useState } from "react";
import Link from "next/link";
import { QRCodeSVG } from "qrcode.react";
import { Check, Copy, Cpu, ExternalLink, QrCode, Ticket } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useOrigin } from "@/hooks/useOrigin";
import {
  buildVerificationPath,
  buildVerificationUrl,
  generateEquipmentQrToken,
  generateOrderQrToken,
} from "@/lib/qr-links";
import { cn } from "@/lib/utils";

interface OrderQrPassProps {
  idServicio: number;
  idEquipo?: number;
  equipo: string;
  estado: string;
  codigoQrOrden?: string;
  codigoQrEquipo?: string;
  numeroSerie?: string | null;
}

export default function OrderQrPass({
  idServicio,
  idEquipo = 1,
  equipo,
  codigoQrOrden,
  codigoQrEquipo,
  numeroSerie,
}: OrderQrPassProps) {
  const [mode, setMode] = useState<"EQUIPO" | "ORDEN">("EQUIPO");
  const origin = useOrigin();
  const [copied, setCopied] = useState(false);

  const resolvedEqQr =
    codigoQrEquipo || generateEquipmentQrToken(idEquipo, equipo, "", numeroSerie);
  const resolvedOrdQr =
    codigoQrOrden || generateOrderQrToken(idServicio, idEquipo);

  const activeCode = mode === "EQUIPO" ? resolvedEqQr : resolvedOrdQr;
  const qrUrl = buildVerificationUrl(activeCode, origin);
  const qrPath = buildVerificationPath(activeCode);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(qrUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div className="rounded-2xl border border-border bg-card p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-primary">
          <QrCode className="w-3.5 h-3.5" aria-hidden="true" />
          Identificador QR Funcional y Único
        </p>

        <div className="inline-flex rounded-lg border border-border bg-muted/60 p-0.5">
          <button
            type="button"
            onClick={() => setMode("EQUIPO")}
            className={cn(
              "inline-flex items-center gap-1 h-7 px-2.5 rounded-md text-[11px] font-semibold transition-colors cursor-pointer",
              mode === "EQUIPO"
                ? "bg-card text-foreground shadow-2xs"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <Cpu className="w-3 h-3 text-primary" aria-hidden="true" />
            QR Equipo
          </button>
          <button
            type="button"
            onClick={() => setMode("ORDEN")}
            className={cn(
              "inline-flex items-center gap-1 h-7 px-2.5 rounded-md text-[11px] font-semibold transition-colors cursor-pointer",
              mode === "ORDEN"
                ? "bg-card text-foreground shadow-2xs"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <Ticket className="w-3 h-3 text-primary" aria-hidden="true" />
            Pase Orden
          </button>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row items-center gap-4">
        <Link
          href={qrPath}
          title="Abrir página oficial de verificación QR"
          className="group p-3 rounded-xl bg-white border border-slate-200 hover:border-primary transition-colors shrink-0 shadow-2xs"
        >
          <QRCodeSVG value={qrUrl} size={96} level="M" />
        </Link>

        <div className="min-w-0 flex-1 space-y-2 text-center sm:text-left">
          <div>
            <p className="text-sm font-bold text-foreground truncate">
              {equipo} · Orden #{idServicio}
            </p>
            <p className="font-mono text-[11px] font-semibold text-primary break-all mt-0.5">
              {activeCode}
            </p>
            {numeroSerie && (
              <p className="font-mono text-[10px] text-muted-foreground mt-0.5">
                Serie vinculada: {numeroSerie}
              </p>
            )}
          </div>

          <p className="text-xs text-muted-foreground leading-relaxed">
            {mode === "EQUIPO"
              ? "Código único permanente de esta unidad física. Al escanearlo muestra su identidad, garantía e historial."
              : "Pase digital de recepción y entrega vinculado a esta orden en sucursal."}
          </p>

          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 pt-0.5">
            <Button
              asChild
              variant="outline"
              size="sm"
              className="h-8 rounded-lg text-xs font-semibold"
            >
              <Link href={qrPath}>
                <ExternalLink className="w-3.5 h-3.5 mr-1 text-primary" aria-hidden="true" />
                Probar QR
              </Link>
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleCopy}
              className="h-8 rounded-lg text-xs font-semibold text-muted-foreground hover:text-foreground cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 mr-1 text-emerald-500" aria-hidden="true" />
                  Enlace copiado
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 mr-1" aria-hidden="true" />
                  Copiar enlace
                </>
              )}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
