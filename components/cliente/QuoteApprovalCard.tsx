"use client";

import { useEffect, useState } from "react";
import { useTheme } from "next-themes";
import { isDarkTheme } from "@/lib/themes";
import { BorderBeam } from "border-beam";
import {
  Ban,
  Camera,
  CheckCircle2,
  Clock,
  Loader2,
  Receipt,
  ShieldCheck,
  Wrench,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import ConfirmDialog from "@/components/ui/ConfirmDialog";

export interface QuoteBreakdownItem {
  concepto: string;
  tipo: "REFACCION" | "MANO_OBRA";
  costo: number;
}

export interface QuoteEvidenceItem {
  url: string;
  caption: string;
  etapa: "CLIENTE" | "DIAGNOSTICO" | "DESPUES";
}

interface QuoteApprovalCardProps {
  diagnostico: string;
  costoTotal: number;
  desglose?: QuoteBreakdownItem[];
  evidencias?: QuoteEvidenceItem[];
  etaEstimada?: string | null;
  garantiaDias?: number;
  onRespondQuote?: (decision: "COTIZACIÓN ACEPTADA" | "CANCELADO") => Promise<void>;
  responderCotizacion?: (formData: FormData) => Promise<void>;
}

export default function QuoteApprovalCard({
  diagnostico,
  costoTotal,
  desglose = [],
  evidencias = [],
  etaEstimada,
  garantiaDias = 90,
  onRespondQuote,
  responderCotizacion,
}: QuoteApprovalCardProps) {
  const { resolvedTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const [pendingDecision, setPendingDecision] = useState<string | null>(null);
  const [confirmRejectOpen, setConfirmRejectOpen] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const theme = mounted && isDarkTheme(resolvedTheme) ? "dark" : "light";
  const subtotal = costoTotal / 1.16;
  const iva = costoTotal - subtotal;
  const diagnosticPhotos = evidencias.filter((e) => e.etapa === "DIAGNOSTICO" || e.etapa === "CLIENTE");

  const handleDecision = async (decision: "COTIZACIÓN ACEPTADA" | "CANCELADO") => {
    if (!onRespondQuote) return;
    setPendingDecision(decision);
    try {
      await onRespondQuote(decision);
      if (decision === "CANCELADO") {
        setConfirmRejectOpen(false);
      }
    } finally {
      setPendingDecision(null);
    }
  };

  return (
    <BorderBeam
      size="pulse-inner"
      colorVariant="ocean"
      theme={theme}
      strength={0.75}
      className="rounded-2xl"
    >
      <div className="rounded-2xl border border-primary/35 bg-card p-6 md:p-7 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-primary/10 text-primary">
              <Receipt className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <p className="font-mono text-[11px] font-semibold uppercase tracking-widest text-primary">
                Decisión requerida
              </p>
              <h3 className="text-lg font-bold text-foreground">
                Cotización desglosada lista para aprobar
              </h3>
            </div>
          </div>
          <div className="sm:text-right">
            <span className="block font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
              Total con IVA incluido
            </span>
            <span className="text-2xl md:text-3xl font-bold tabular-nums text-foreground">
              ${Number(costoTotal).toLocaleString("es-MX", { minimumFractionDigits: 2 })}
            </span>
          </div>
        </div>

        {/* Diagnóstico + Promesas ETA y Garantía */}
        <div className="rounded-xl border border-border bg-muted/45 p-4 space-y-3">
          <div>
            <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-1">
              Diagnóstico del técnico
            </p>
            <p className="text-sm font-medium text-foreground leading-relaxed">
              &ldquo;{diagnostico}&rdquo;
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-border/70">
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary">
              <Clock className="w-3.5 h-3.5" aria-hidden="true" />
              {etaEstimada || "Entrega estimada: 24–48 h tras aprobar"}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500/12 px-2.5 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
              <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
              Garantía digital {garantiaDias} días incluida
            </span>
          </div>
        </div>

        {/* Desglose transparente: Refacciones + Mano de obra + IVA */}
        {desglose.length > 0 && (
          <div className="rounded-xl border border-border bg-background overflow-hidden">
            <div className="px-4 py-2.5 bg-muted/40 border-b border-border flex items-center justify-between">
              <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                <Wrench className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
                Desglose de piezas y mano de obra
              </span>
              <span className="font-mono text-[11px] text-muted-foreground">MXN</span>
            </div>
            <div className="divide-y divide-border">
              {desglose.map((item, idx) => (
                <div
                  key={idx}
                  className="px-4 py-3 flex items-center justify-between gap-3 text-xs sm:text-sm"
                >
                  <div className="flex flex-wrap items-center gap-2 min-w-0">
                    <Badge
                      variant="outline"
                      className={
                        item.tipo === "REFACCION"
                          ? "font-mono text-[10px] border-primary/30 bg-primary/8 text-primary shrink-0"
                          : "font-mono text-[10px] border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 shrink-0"
                      }
                    >
                      {item.tipo === "REFACCION" ? "Refacción" : "Mano de obra"}
                    </Badge>
                    <span className="font-medium text-foreground">{item.concepto}</span>
                  </div>
                  <span className="font-mono font-semibold tabular-nums text-foreground shrink-0">
                    ${item.costo.toLocaleString("es-MX", { minimumFractionDigits: 2 })}
                  </span>
                </div>
              ))}
            </div>
            <div className="px-4 py-2.5 bg-muted/30 border-t border-border flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-muted-foreground">
              <span>
                Subtotal: ${subtotal.toLocaleString("es-MX", { minimumFractionDigits: 2 })} · IVA (16%): $
                {iva.toLocaleString("es-MX", { minimumFractionDigits: 2 })}
              </span>
              <span className="font-bold text-foreground">
                Total: ${costoTotal.toLocaleString("es-MX", { minimumFractionDigits: 2 })} MXN
              </span>
            </div>
          </div>
        )}

        {/* Evidencia fotográfica del diagnóstico */}
        {diagnosticPhotos.length > 0 && (
          <div className="space-y-2.5">
            <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
              <Camera className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
              Evidencia fotográfica del diagnóstico ({diagnosticPhotos.length})
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {diagnosticPhotos.map((ev, idx) => (
                <figure
                  key={idx}
                  className="rounded-xl border border-border overflow-hidden bg-muted/30"
                >
                  <img
                    src={ev.url}
                    alt={ev.caption}
                    className="w-full h-36 object-cover"
                  />
                  <figcaption className="px-3 py-2 text-xs text-muted-foreground flex items-center justify-between gap-2">
                    <span className="truncate">{ev.caption}</span>
                    <span className="font-mono text-[10px] uppercase text-primary shrink-0">
                      {ev.etapa === "DIAGNOSTICO" ? "Laboratorio" : "Cliente"}
                    </span>
                  </figcaption>
                </figure>
              ))}
            </div>
          </div>
        )}

        {onRespondQuote ? (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <Button
                type="button"
                disabled={!!pendingDecision}
                onClick={() => setConfirmRejectOpen(true)}
                variant="outline"
                className="h-11 rounded-xl border-destructive/40 text-destructive hover:bg-destructive/10 font-semibold text-xs uppercase tracking-wider cursor-pointer"
              >
                {pendingDecision === "CANCELADO" ? (
                  <Loader2 className="w-4 h-4 mr-1.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Ban className="w-4 h-4 mr-1.5" aria-hidden="true" />
                )}
                Rechazar precio
              </Button>
              <Button
                type="button"
                disabled={!!pendingDecision}
                onClick={() => handleDecision("COTIZACIÓN ACEPTADA")}
                className="h-11 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs uppercase tracking-wider cursor-pointer"
              >
                {pendingDecision === "COTIZACIÓN ACEPTADA" ? (
                  <Loader2 className="w-4 h-4 mr-1.5 animate-spin" aria-hidden="true" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 mr-1.5" aria-hidden="true" />
                )}
                Aceptar y reparar
              </Button>
            </div>

            <ConfirmDialog
              open={confirmRejectOpen}
              onOpenChange={setConfirmRejectOpen}
              title="¿Rechazar presupuesto y cancelar orden?"
              description="Si rechazas esta cotización, la orden se marcará como CANCELADA de forma definitiva sin costo de reparación. Si deseas ajustar piezas o precio, te sugerimos escribir primero en el chat con tu técnico."
              confirmLabel="Sí, rechazar y cancelar"
              cancelLabel="Volver a revisar"
              loading={pendingDecision === "CANCELADO"}
              onConfirm={() => handleDecision("CANCELADO")}
            />
          </>
        ) : (
          <form
            action={responderCotizacion}
            className="grid grid-cols-1 sm:grid-cols-2 gap-3"
          >
            <Button
              type="submit"
              name="respuesta"
              value="CANCELADO"
              variant="outline"
              className="h-11 rounded-xl border-destructive/40 text-destructive hover:bg-destructive/10 font-semibold text-xs uppercase tracking-wider cursor-pointer"
            >
              <Ban className="w-4 h-4 mr-1.5" aria-hidden="true" />
              Rechazar precio
            </Button>
            <Button
              type="submit"
              name="respuesta"
              value="COTIZACIÓN ACEPTADA"
              className="h-11 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs uppercase tracking-wider cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4 mr-1.5" aria-hidden="true" />
              Aceptar y reparar
            </Button>
          </form>
        )}
      </div>
    </BorderBeam>
  );
}
