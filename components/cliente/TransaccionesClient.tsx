"use client";

import { useState, useMemo, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { QRCodeSVG } from "qrcode.react";
import {
  buildVerificationPath,
  buildVerificationUrl,
  generateReceiptQrToken,
} from "@/lib/qr-links";
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  Clock,
  CreditCard,
  Download,
  FileCode2,
  FileSpreadsheet,
  FileText,
  Loader2,
  PieChart,
  Plus,
  Printer,
  Receipt,
  Search,
  ShieldCheck,
  Star,
  Store,
  Trash2,
  Wallet,
} from "lucide-react";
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
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import KpiMetricCard from "@/components/dashboard/KpiMetricCard";
import { useToast } from "@/components/ui/ToastProvider";
import type {
  CotizacionDesgloseItem,
  DatosFiscales,
  MetodoPagoGuardado,
} from "@/lib/mock-data";
import { cn } from "@/lib/utils";

export interface TransaccionItem {
  id_service: number;
  tallerNombre: string;
  equipo: string;
  diagnostico: string;
  fechaIso: string;
  costoTotal: number;
  estadoServicio: string;
  pagado: boolean;
  metodoPago: "Tarjeta" | "Transferencia" | "Efectivo";
  facturaSolicitada?: boolean;
  facturaFolio?: string | null;
  desglose?: CotizacionDesgloseItem[];
}

interface TransaccionesClientProps {
  itemsIniciales: TransaccionItem[];
  datosFiscales?: DatosFiscales | null;
  metodosIniciales?: MetodoPagoGuardado[];
  initialPayOrderId?: number | null;
}

function formatCardNumberPreview(raw: string): string {
  const digits = raw.replace(/\D/g, "").slice(0, 16);
  const padded = digits.padEnd(16, "•");
  return padded.replace(/(.{4})/g, "$1 ").trim();
}

function buildCfdiXmlString(item: TransaccionItem, fiscal: DatosFiscales): string {
  const subtotal = (item.costoTotal / 1.16).toFixed(2);
  const iva = (item.costoTotal - item.costoTotal / 1.16).toFixed(2);
  const fecha = new Date(item.fechaIso).toISOString().slice(0, 19);
  const usoClave = fiscal.uso_cfdi.split(" ")[0] || "G03";
  const regimenClave = fiscal.regimen_fiscal.split(" ")[0] || "612";

  return `<?xml version="1.0" encoding="UTF-8"?>
<cfdi:Comprobante xmlns:cfdi="http://www.sat.gob.mx/cfd/4" Version="4.0" Serie="LFX" Folio="${item.id_service}" Fecha="${fecha}" SubTotal="${subtotal}" Moneda="MXN" Total="${item.costoTotal.toFixed(2)}" TipoDeComprobante="I" MetodoPago="PUE" LugarExpedicion="86000">
  <cfdi:Emisor Rfc="LFX260101VHA" Nombre="LINKFIX SERVICIOS TECNICOS SA DE CV" RegimenFiscal="601" />
  <cfdi:Receptor Rfc="${fiscal.rfc}" Nombre="${fiscal.razon_social}" DomicilioFiscalReceptor="${fiscal.cp_fiscal}" RegimenFiscalReceptor="${regimenClave}" UsoCFDI="${usoClave}" />
  <cfdi:Conceptos>
    <cfdi:Concepto ClaveProdServ="81111812" Cantidad="1" ClaveUnidad="E48" Descripcion="Reparación ${item.equipo} - ${item.diagnostico}" ValorUnitario="${subtotal}" Importe="${subtotal}" ObjetoImp="02">
      <cfdi:Impuestos>
        <cfdi:Traslados>
          <cfdi:Traslado Base="${subtotal}" Impuesto="002" TipoFactor="Tasa" TasaOCuota="0.160000" Importe="${iva}" />
        </cfdi:Traslados>
      </cfdi:Impuestos>
    </cfdi:Concepto>
  </cfdi:Conceptos>
  <cfdi:Impuestos TotalImpuestosTrasladados="${iva}">
    <cfdi:Traslados>
      <cfdi:Traslado Base="${subtotal}" Impuesto="002" TipoFactor="Tasa" TasaOCuota="0.160000" Importe="${iva}" />
    </cfdi:Traslados>
  </cfdi:Impuestos>
  <!-- Folio interno LinkFix: ${item.facturaFolio || `CFDI-LFX-${item.id_service}`} -->
</cfdi:Comprobante>`;
}

export default function TransaccionesClient({
  itemsIniciales,
  datosFiscales = null,
  metodosIniciales = [],
  initialPayOrderId = null,
}: TransaccionesClientProps) {
  const router = useRouter();
  const toast = useToast();
  const origin = useSyncExternalStore(
    () => () => {},
    () => window.location.origin,
    () => "http://localhost:3000"
  );

  const [items, setItems] = useState<TransaccionItem[]>(itemsIniciales);
  const [metodos, setMetodos] = useState<MetodoPagoGuardado[]>(metodosIniciales);
  const [filter, setFilter] = useState<"ALL" | "PAID" | "UNPAID" | "CFDI">("ALL");
  const [query, setQuery] = useState("");

  // Modales de pago, recibo y tarjeta
  const [receiptItem, setReceiptItem] = useState<TransaccionItem | null>(null);
  const [payItem, setPayItem] = useState<TransaccionItem | null>(() =>
    initialPayOrderId
      ? itemsIniciales.find((i) => i.id_service === initialPayOrderId && !i.pagado) || null
      : null
  );
  const [payMethod, setPayMethod] = useState<"Tarjeta" | "Transferencia" | "Efectivo">("Tarjeta");
  const [paying, setPaying] = useState(false);
  const [requestingCfdiId, setRequestingCfdiId] = useState<number | null>(null);

  // Modal agregar tarjeta
  const [addCardOpen, setAddCardOpen] = useState(false);
  const [cardNum, setCardNum] = useState("");
  const [cardHolder, setCardHolder] = useState("");
  const [cardExp, setCardExp] = useState("");
  const [cardDefault, setCardDefault] = useState(true);
  const [savingCard, setSavingCard] = useState(false);
  const [deleteCardTarget, setDeleteCardTarget] = useState<MetodoPagoGuardado | null>(null);
  const [deletingCard, setDeletingCard] = useState(false);

  const defaultCard = metodos.find((m) => m.predeterminado) || metodos[0] || null;

  const totalPagado = items
    .filter((i) => i.pagado)
    .reduce((acc, i) => acc + i.costoTotal, 0);
  const saldoPendiente = items
    .filter((i) => !i.pagado)
    .reduce((acc, i) => acc + i.costoTotal, 0);
  const totalFacturadas = items.filter((i) => i.facturaSolicitada).length;

  // Distribución visual: Refacciones vs Mano de obra vs IVA
  const breakdownStats = useMemo(() => {
    let refacciones = 0;
    let manoObra = 0;
    for (const it of items) {
      if (it.desglose && it.desglose.length > 0) {
        for (const row of it.desglose) {
          if (row.tipo === "REFACCION") refacciones += row.costo;
          else manoObra += row.costo;
        }
      } else {
        refacciones += it.costoTotal * 0.65;
        manoObra += it.costoTotal * 0.35;
      }
    }
    const total = Math.max(1, refacciones + manoObra);
    const totalBruto = items.reduce((a, b) => a + b.costoTotal, 0);
    const ivaTotal = totalBruto - totalBruto / 1.16;
    return {
      refacciones,
      manoObra,
      ivaTotal,
      refPct: Math.round((refacciones / total) * 100),
      laborPct: Math.round((manoObra / total) * 100),
    };
  }, [items]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((item) => {
      if (filter === "PAID" && !item.pagado) return false;
      if (filter === "UNPAID" && item.pagado) return false;
      if (filter === "CFDI" && !item.facturaSolicitada) return false;
      if (!q) return true;
      return (
        String(item.id_service).includes(q) ||
        item.equipo.toLowerCase().includes(q) ||
        item.tallerNombre.toLowerCase().includes(q) ||
        (item.facturaFolio || "").toLowerCase().includes(q)
      );
    });
  }, [items, filter, query]);

  const handleExportCsv = () => {
    const headers = [
      "Folio",
      "Fecha",
      "Equipo",
      "Taller",
      "Estado Pago",
      "Metodo",
      "Subtotal MXN",
      "IVA MXN",
      "Total MXN",
      "Folio CFDI",
    ];
    const rows = items.map((it) => {
      const sub = (it.costoTotal / 1.16).toFixed(2);
      const iva = (it.costoTotal - it.costoTotal / 1.16).toFixed(2);
      return [
        `#${it.id_service}`,
        new Date(it.fechaIso).toLocaleDateString("es-MX"),
        `"${it.equipo.replace(/"/g, '""')}"`,
        `"${it.tallerNombre.replace(/"/g, '""')}"`,
        it.pagado ? "PAGADO" : "PENDIENTE",
        it.metodoPago,
        sub,
        iva,
        it.costoTotal.toFixed(2),
        it.facturaFolio || "N/A",
      ].join(",");
    });
    const csv = `\uFEFF${headers.join(",")}\n${rows.join("\n")}`;
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `linkfix-estado-cuenta-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast.success("Estado de cuenta exportado", "Archivo CSV listo para Excel o contabilidad.");
  };

  const handleDownloadXml = (item: TransaccionItem) => {
    if (!datosFiscales) {
      toast.info("Configura tu RFC", "Guarda tus datos fiscales en Mi Cuenta primero.");
      router.push("/cliente/perfil?tab=fiscal");
      return;
    }
    const xml = buildCfdiXmlString(item, datosFiscales);
    const blob = new Blob([xml], { type: "application/xml;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${item.facturaFolio || `CFDI-LFX-${item.id_service}`}.xml`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast.success("XML CFDI 4.0 descargado", "Comprobante fiscal guardado en tu dispositivo.");
  };

  const handleAddCard = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingCard(true);
    try {
      const res = await fetch("/api/pagos/metodos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          numero: cardNum,
          titular: cardHolder,
          expiracion: cardExp,
          predeterminado: cardDefault,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setMetodos(data.metodos);
        setCardNum("");
        setCardHolder("");
        setCardExp("");
        setAddCardOpen(false);
        toast.success(
          "Tarjeta guardada",
          `${data.metodo.marca} terminación ${data.metodo.ultimos4} lista para pagos rápidos.`
        );
      } else {
        toast.error("Verifica la tarjeta", data.error || "Revisa los datos ingresados.");
      }
    } catch {
      toast.error("Error de conexión", "No pudimos registrar la tarjeta.");
    } finally {
      setSavingCard(false);
    }
  };

  const handleSetDefaultCard = async (idMetodo: string) => {
    try {
      const res = await fetch("/api/pagos/metodos", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id_metodo: idMetodo }),
      });
      if (res.ok) {
        const data = await res.json();
        setMetodos(data.metodos);
        toast.success("Tarjeta predeterminada actualizada");
      }
    } catch {
      toast.error("No se pudo actualizar");
    }
  };

  const handleDeleteCard = async () => {
    if (!deleteCardTarget) return;
    setDeletingCard(true);
    try {
      const res = await fetch(
        `/api/pagos/metodos?id=${encodeURIComponent(deleteCardTarget.id_metodo)}`,
        { method: "DELETE" }
      );
      if (res.ok) {
        const data = await res.json();
        setMetodos(data.metodos);
        setDeleteCardTarget(null);
        toast.info("Tarjeta eliminada", "Se retiró de tu billetera LinkFix.");
      }
    } catch {
      toast.error("No se pudo eliminar la tarjeta");
    } finally {
      setDeletingCard(false);
    }
  };

  const handleRequestCfdi = async (item: TransaccionItem) => {
    if (!datosFiscales) {
      toast.info(
        "Configura tu RFC primero",
        "Te llevamos a Mi Cuenta → Facturación CFDI para guardar tus datos fiscales."
      );
      router.push("/cliente/perfil?tab=fiscal");
      return;
    }
    setRequestingCfdiId(item.id_service);
    try {
      const res = await fetch(`/api/servicios/${item.id_service}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "SOLICITAR_FACTURA" }),
      });
      if (res.ok) {
        const updated = await res.json();
        setItems((prev) =>
          prev.map((it) =>
            it.id_service === item.id_service
              ? { ...it, facturaSolicitada: true, facturaFolio: updated.facturaFolio }
              : it
          )
        );
        if (receiptItem?.id_service === item.id_service) {
          setReceiptItem((prev) =>
            prev
              ? { ...prev, facturaSolicitada: true, facturaFolio: updated.facturaFolio }
              : null
          );
        }
        toast.success(
          "Factura CFDI 4.0 timbrada",
          `Folio ${updated.facturaFolio} vinculado a ${datosFiscales.rfc}.`
        );
        router.refresh();
      } else {
        const err = await res.json().catch(() => ({}));
        toast.error("No se pudo facturar", err.error || "Revisa tus datos fiscales.");
      }
    } catch {
      toast.error("Error de conexión", "No pudimos generar la factura CFDI.");
    } finally {
      setRequestingCfdiId(null);
    }
  };

  const handleConfirmPayment = async () => {
    if (!payItem) return;
    setPaying(true);
    try {
      const res = await fetch("/api/pagos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id_servicio: payItem.id_service,
          metodo_pago: payMethod,
        }),
      });
      if (res.ok) {
        setItems((prev) =>
          prev.map((it) =>
            it.id_service === payItem.id_service
              ? { ...it, pagado: true, metodoPago: payMethod }
              : it
          )
        );
        const updated = { ...payItem, pagado: true, metodoPago: payMethod };
        setPayItem(null);
        setReceiptItem(updated);
        toast.success(
          "Pago confirmado",
          `Orden #${updated.id_service} liquidada mediante ${payMethod}.`
        );
        router.refresh();
      } else {
        const err = await res.json().catch(() => ({}));
        toast.error("No se pudo procesar el pago", err.error || "Intenta nuevamente.");
      }
    } catch {
      toast.error("Error de conexión", "No pudimos completar la operación.");
    } finally {
      setPaying(false);
    }
  };

  return (
    <div className="space-y-6 pb-10">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-primary">
            Centro Financiero y Facturación CFDI 4.0
          </p>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-foreground mt-1">
            Pagos y Facturas
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Administra tus tarjetas guardadas, liquida cotizaciones, descarga facturas XML CFDI y exporta tu estado de cuenta.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleExportCsv}
            disabled={items.length === 0}
            className="h-10 px-3.5 rounded-xl text-xs font-semibold cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4 mr-1.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
            Exportar CSV
          </Button>
          <Button
            asChild
            variant="outline"
            size="sm"
            className="h-10 px-3.5 rounded-xl text-xs font-semibold"
          >
            <Link href="/cliente/perfil?tab=fiscal">
              <FileText className="w-4 h-4 mr-1.5 text-primary" aria-hidden="true" />
              {datosFiscales ? `RFC: ${datosFiscales.rfc}` : "Configurar RFC"}
            </Link>
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={() => setAddCardOpen(true)}
            className="h-10 px-4 rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 text-xs font-semibold cursor-pointer"
          >
            <Plus className="w-4 h-4 mr-1.5" aria-hidden="true" />
            Agregar tarjeta
          </Button>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiMetricCard
          label="Saldo pendiente"
          value={`$${saldoPendiente.toLocaleString("es-MX", { minimumFractionDigits: 2 })}`}
          delta={saldoPendiente > 0 ? "Por liquidar" : "Al día"}
          positive={saldoPendiente === 0}
          subtitle={saldoPendiente > 0 ? "Cotizaciones listas para pago" : "Sin adeudos activos"}
        />
        <KpiMetricCard
          label="Total liquidado"
          value={`$${totalPagado.toLocaleString("es-MX", { minimumFractionDigits: 2 })}`}
          subtitle="MXN cubiertos con garantía"
          positive
        />
        <KpiMetricCard
          label="Facturas CFDI emitidas"
          value={String(totalFacturadas)}
          delta={datosFiscales ? "RFC Activo" : "Sin RFC"}
          subtitle="Comprobantes fiscales XML/PDF"
          positive={Boolean(datosFiscales)}
        />
        <KpiMetricCard
          label="Tarjetas guardadas"
          value={String(metodos.length)}
          subtitle={defaultCard ? `Principal: •••• ${defaultCard.ultimos4}` : "Agrega pago en 1 clic"}
          positive
        />
      </div>

      {/* Grid Billetera de Tarjetas + Desglose Financiero */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Billetera de Métodos Guardados (21st.dev Saved Payment Methods pattern) */}
        <section className="lg:col-span-7 rounded-2xl border border-border bg-card p-5 space-y-4 shadow-2xs">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="size-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                <Wallet className="w-4 h-4" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-foreground">
                  Billetera y Métodos de Pago
                </h2>
                <p className="text-xs text-muted-foreground">
                  Paga tus reparaciones en 1 clic con tu tarjeta predeterminada.
                </p>
              </div>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setAddCardOpen(true)}
              className="h-8 rounded-lg text-xs font-semibold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 mr-1" aria-hidden="true" />
              Nueva
            </Button>
          </div>

          {metodos.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border p-6 text-center space-y-2.5">
              <p className="text-xs font-semibold text-foreground">
                No tienes tarjetas guardadas todavía
              </p>
              <p className="text-[11px] text-muted-foreground">
                Agrega una Visa, Mastercard o Amex para aprobar y liquidar cotizaciones sin capturar datos cada vez.
              </p>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setAddCardOpen(true)}
                className="h-9 rounded-xl text-xs font-semibold cursor-pointer"
              >
                Agregar mi primera tarjeta
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {metodos.map((card) => (
                <div
                  key={card.id_metodo}
                  style={
                    card.predeterminado
                      ? {
                          background:
                            "linear-gradient(135deg, color-mix(in srgb, var(--primary) 16%, var(--card)), var(--card) 75%)",
                        }
                      : undefined
                  }
                  className={cn(
                    "rounded-xl border p-4 flex flex-col justify-between gap-3 transition-all text-foreground",
                    card.predeterminado
                      ? "border-primary/45 shadow-sm"
                      : "border-border bg-muted/35"
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-primary">
                        {card.marca}
                      </span>
                      <p className="font-mono text-sm font-bold tracking-wider mt-1 tabular-nums text-foreground">
                        •••• •••• •••• {card.ultimos4}
                      </p>
                    </div>
                    {card.predeterminado && (
                      <Badge className="bg-primary text-primary-foreground font-mono text-[9.5px]">
                        PRINCIPAL
                      </Badge>
                    )}
                  </div>

                  <div className="flex items-end justify-between gap-2 pt-2 border-t border-border/80">
                    <div className="min-w-0">
                      <p className="text-[10px] truncate font-medium text-foreground/85">
                        {card.titular}
                      </p>
                      <p className="font-mono text-[10px] tabular-nums text-muted-foreground">
                        Vence {card.expiracion}
                      </p>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      {!card.predeterminado && (
                        <button
                          type="button"
                          onClick={() => handleSetDefaultCard(card.id_metodo)}
                          title="Usar como principal"
                          className="h-7 px-2 rounded-lg border border-border bg-card hover:bg-muted text-[10px] font-semibold text-foreground cursor-pointer inline-flex items-center gap-1"
                        >
                          <Star className="w-3 h-3 text-amber-500" aria-hidden="true" />
                          Principal
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setDeleteCardTarget(card)}
                        aria-label={`Eliminar tarjeta ${card.marca} terminación ${card.ultimos4}`}
                        className="size-7 rounded-lg flex items-center justify-center transition-colors cursor-pointer text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Distribución financiera visual */}
        <section className="lg:col-span-5 rounded-2xl border border-border bg-card p-5 flex flex-col justify-between gap-4 shadow-2xs">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-foreground flex items-center gap-2">
                <PieChart className="w-4 h-4 text-primary" aria-hidden="true" />
                Desglose de reparaciones
              </h2>
              <span className="font-mono text-[10px] uppercase text-muted-foreground">
                IVA 16% incluido
              </span>
            </div>

            <div className="h-3 w-full rounded-full bg-muted overflow-hidden flex">
              <div
                className="h-full bg-primary transition-all duration-500"
                style={{ width: `${breakdownStats.refPct}%` }}
                title={`Refacciones: ${breakdownStats.refPct}%`}
              />
              <div
                className="h-full bg-emerald-500 transition-all duration-500"
                style={{ width: `${breakdownStats.laborPct}%` }}
                title={`Mano de obra: ${breakdownStats.laborPct}%`}
              />
            </div>

            <div className="space-y-2 pt-1 text-xs">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-muted-foreground">
                  <span className="size-2.5 rounded-full bg-primary" />
                  Refacciones y piezas OEM ({breakdownStats.refPct}%)
                </span>
                <span className="font-mono font-bold text-foreground tabular-nums">
                  ${breakdownStats.refacciones.toLocaleString("es-MX", { minimumFractionDigits: 2 })}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-muted-foreground">
                  <span className="size-2.5 rounded-full bg-emerald-500" />
                  Mano de obra y pruebas QA ({breakdownStats.laborPct}%)
                </span>
                <span className="font-mono font-bold text-foreground tabular-nums">
                  ${breakdownStats.manoObra.toLocaleString("es-MX", { minimumFractionDigits: 2 })}
                </span>
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-border">
                <span className="text-muted-foreground">IVA acreditable desglosado (16%)</span>
                <span className="font-mono font-semibold text-primary tabular-nums">
                  ${breakdownStats.ivaTotal.toLocaleString("es-MX", { minimumFractionDigits: 2 })}
                </span>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/8 p-3 flex items-center gap-2.5 text-xs">
            <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden="true" />
            <span className="text-foreground">
              Pagos protegidos con respaldo de garantía digital de <strong>90 días</strong>.
            </span>
          </div>
        </section>
      </div>

      {/* Tabla de Facturas e Historial */}
      <section className="rounded-2xl border border-border bg-card shadow-2xs overflow-hidden">
        <div className="p-4 md:p-5 border-b border-border flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div
            role="tablist"
            aria-label="Filtrar pagos"
            className="flex flex-wrap items-center gap-1 rounded-xl bg-muted/70 p-1 w-fit"
          >
            {(
              [
                { id: "ALL", label: "Todas" },
                { id: "PAID", label: "Liquidadas" },
                { id: "UNPAID", label: "Pendientes" },
                { id: "CFDI", label: "Con CFDI" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={filter === tab.id}
                onClick={() => setFilter(tab.id)}
                className={cn(
                  "h-9 sm:h-8 px-3 rounded-lg text-xs font-semibold transition-all cursor-pointer",
                  filter === tab.id
                    ? "bg-card text-foreground shadow-2xs border border-border"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <label className="relative flex items-center w-full sm:w-64">
            <span className="sr-only">Buscar comprobante</span>
            <Search
              className="w-4 h-4 text-muted-foreground absolute left-3"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar ticket, taller o CFDI..."
              className="w-full h-9 rounded-xl border border-input bg-background pl-9 pr-3 text-xs text-foreground outline-none focus:border-primary"
            />
          </label>
        </div>

        {/* Vista móvil en tarjetas */}
        <div className="md:hidden divide-y divide-border">
          {filtered.length === 0 ? (
            <div className="py-14 px-6 text-center text-sm text-muted-foreground">
              No se encontraron transacciones con ese filtro.
            </div>
          ) : (
            filtered.map((item) => (
              <article key={item.id_service} className="p-4 space-y-3">
                <div className="flex items-start justify-between gap-2.5">
                  <div className="min-w-0">
                    <span className="font-mono text-xs font-semibold text-primary tabular-nums">
                      #{item.id_service}
                    </span>
                    <p className="text-sm font-bold text-foreground truncate mt-0.5">
                      {item.equipo}
                    </p>
                    <p className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5 truncate">
                      <Store className="w-3 h-3 text-primary shrink-0" aria-hidden="true" />
                      <span className="truncate">{item.tallerNombre}</span>
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-mono text-base font-bold tabular-nums text-foreground">
                      ${item.costoTotal.toLocaleString("es-MX", { minimumFractionDigits: 2 })}
                    </p>
                    <span className="text-[11px] text-muted-foreground tabular-nums">
                      {new Date(item.fechaIso).toLocaleDateString("es-MX", {
                        day: "2-digit",
                        month: "short",
                      })}
                    </span>
                  </div>
                </div>

                <Badge
                  variant="outline"
                  className={cn(
                    "font-mono text-[10px] font-semibold uppercase tracking-wider px-2.5 py-1 rounded-md",
                    item.pagado
                      ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                      : "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400"
                  )}
                >
                  {item.pagado ? (
                    <span className="inline-flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                      Liquidado · {item.metodoPago}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3 h-3" aria-hidden="true" />
                      Pendiente
                    </span>
                  )}
                </Badge>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {!item.pagado && (
                    <Button
                      type="button"
                      onClick={() => setPayItem(item)}
                      className="flex-1 h-10 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-semibold"
                    >
                      <CreditCard className="w-3.5 h-3.5 mr-1.5" aria-hidden="true" />
                      Pagar
                    </Button>
                  )}
                  {item.pagado &&
                    (item.facturaSolicitada ? (
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => handleDownloadXml(item)}
                        className="flex-1 h-10 rounded-xl text-xs font-semibold text-primary border-primary/30"
                      >
                        <FileCode2 className="w-3.5 h-3.5 mr-1.5" aria-hidden="true" />
                        XML CFDI
                      </Button>
                    ) : (
                      <Button
                        type="button"
                        variant="outline"
                        disabled={requestingCfdiId === item.id_service}
                        onClick={() => handleRequestCfdi(item)}
                        className="flex-1 h-10 rounded-xl text-xs font-semibold"
                      >
                        <FileText className="w-3.5 h-3.5 mr-1.5 text-primary" aria-hidden="true" />
                        Facturar
                      </Button>
                    ))}
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setReceiptItem(item)}
                    className="flex-1 h-10 rounded-xl text-xs font-semibold"
                  >
                    <Receipt className="w-3.5 h-3.5 mr-1.5" aria-hidden="true" />
                    Recibo
                  </Button>
                  <Button asChild variant="outline" size="icon-lg" className="rounded-xl shrink-0">
                    <Link
                      href={`/cliente/servicio/${item.id_service}`}
                      aria-label={`Ver detalle de la orden #${item.id_service}`}
                    >
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </Link>
                  </Button>
                </div>
              </article>
            ))
          )}
        </div>

        {/* Vista escritorio en tabla */}
        <div className="hidden md:block overflow-x-auto">
          <Table>
            <TableHeader className="bg-muted/40">
              <TableRow className="border-border hover:bg-transparent">
                <TableHead className="pl-5 font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                  Folio
                </TableHead>
                <TableHead className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                  Equipo y Taller
                </TableHead>
                <TableHead className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                  Fecha
                </TableHead>
                <TableHead className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground text-center">
                  Estado
                </TableHead>
                <TableHead className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground text-right">
                  Total MXN
                </TableHead>
                <TableHead className="pr-5 font-mono text-[11px] uppercase tracking-wider text-muted-foreground text-right">
                  Acciones
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="py-16 text-center text-sm text-muted-foreground">
                    No se encontraron transacciones con ese filtro.
                  </TableCell>
                </TableRow>
              ) : (
                filtered.map((item) => (
                  <TableRow key={item.id_service} className="border-border hover:bg-muted/35">
                    <TableCell className="pl-5 font-mono text-xs font-semibold text-primary tabular-nums">
                      #{item.id_service}
                    </TableCell>
                    <TableCell>
                      <p className="text-sm font-semibold text-foreground">{item.equipo}</p>
                      <p className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5">
                        <Store className="w-3 h-3 text-primary" aria-hidden="true" />
                        {item.tallerNombre}
                      </p>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground tabular-nums">
                      <span className="inline-flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                        {new Date(item.fechaIso).toLocaleDateString("es-MX", {
                          day: "2-digit",
                          month: "short",
                          year: "numeric",
                        })}
                      </span>
                    </TableCell>
                    <TableCell className="text-center">
                      <Badge
                        variant="outline"
                        className={cn(
                          "font-mono text-[10px] font-semibold uppercase tracking-wider px-2.5 py-1 rounded-md",
                          item.pagado
                            ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                            : "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400"
                        )}
                      >
                        {item.pagado ? (
                          <span className="inline-flex items-center gap-1">
                            <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                            Liquidado · {item.metodoPago}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1">
                            <Clock className="w-3 h-3" aria-hidden="true" />
                            Pendiente
                          </span>
                        )}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right font-mono text-sm font-bold tabular-nums text-foreground">
                      ${item.costoTotal.toLocaleString("es-MX", { minimumFractionDigits: 2 })}
                    </TableCell>
                    <TableCell className="pr-5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {!item.pagado && (
                          <Button
                            type="button"
                            size="sm"
                            onClick={() => setPayItem(item)}
                            className="h-8 px-3 rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-semibold cursor-pointer"
                          >
                            <CreditCard className="w-3.5 h-3.5 mr-1" aria-hidden="true" />
                            Pagar
                          </Button>
                        )}
                        {item.pagado &&
                          (item.facturaSolicitada ? (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => handleDownloadXml(item)}
                              className="h-8 px-2.5 rounded-lg text-xs font-semibold text-primary border-primary/30 cursor-pointer"
                            >
                              <Download className="w-3.5 h-3.5 mr-1" aria-hidden="true" />
                              XML
                            </Button>
                          ) : (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              disabled={requestingCfdiId === item.id_service}
                              onClick={() => handleRequestCfdi(item)}
                              className="h-8 px-2.5 rounded-lg text-xs font-semibold cursor-pointer"
                            >
                              <FileText className="w-3.5 h-3.5 mr-1 text-primary" aria-hidden="true" />
                              Facturar
                            </Button>
                          ))}
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setReceiptItem(item)}
                          className="h-8 px-2.5 rounded-lg text-xs font-semibold cursor-pointer"
                        >
                          <Receipt className="w-3.5 h-3.5 mr-1" aria-hidden="true" />
                          Recibo
                        </Button>
                        <Button asChild variant="ghost" size="icon-sm" className="rounded-lg">
                          <Link
                            href={`/cliente/servicio/${item.id_service}`}
                            aria-label={`Ver detalle de la orden #${item.id_service}`}
                          >
                            <ArrowRight className="w-4 h-4" aria-hidden="true" />
                          </Link>
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </section>

      {/* Modal Agregar Tarjeta con vista previa bancaria en vivo */}
      <Dialog open={addCardOpen} onOpenChange={setAddCardOpen}>
        <DialogContent className="sm:max-w-[430px] rounded-2xl bg-card border-border">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold text-foreground">
              Agregar método de pago
            </DialogTitle>
            <DialogDescription>
              Guarda una tarjeta en tu billetera para pagar cotizaciones en un clic.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 pt-1">
            {/* Vista previa en vivo de tarjeta */}
            <div
              style={{
                background:
                  "linear-gradient(135deg, color-mix(in srgb, var(--primary) 18%, var(--card)), var(--card) 75%)",
              }}
              className="rounded-2xl text-foreground p-5 border border-primary/40 shadow-md space-y-5"
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-primary">
                  LINKFIX WALLET
                </span>
                <CreditCard className="w-5 h-5 text-primary/80" aria-hidden="true" />
              </div>
              <p className="font-mono text-base sm:text-lg font-bold tracking-[0.16em] tabular-nums text-foreground">
                {formatCardNumberPreview(cardNum)}
              </p>
              <div className="flex items-center justify-between text-xs pt-2 border-t border-border/70">
                <div>
                  <span className="block font-mono text-[9px] uppercase text-muted-foreground">
                    Titular
                  </span>
                  <span className="font-semibold uppercase text-foreground">
                    {cardHolder.trim() || "TU NOMBRE AQUÍ"}
                  </span>
                </div>
                <div className="text-right">
                  <span className="block font-mono text-[9px] uppercase text-muted-foreground">
                    Vigencia
                  </span>
                  <span className="font-mono font-semibold text-foreground">
                    {cardExp.trim() || "MM/AA"}
                  </span>
                </div>
              </div>
            </div>

            <form onSubmit={handleAddCard} className="space-y-3.5">
              <div className="space-y-1.5">
                <label htmlFor="wallet-num" className="text-xs font-semibold text-foreground">
                  Número de tarjeta *
                </label>
                <input
                  id="wallet-num"
                  required
                  inputMode="numeric"
                  maxLength={19}
                  value={cardNum}
                  onChange={(e) => {
                    const clean = e.target.value.replace(/\D/g, "").slice(0, 16);
                    setCardNum(clean.replace(/(.{4})/g, "$1 ").trim());
                  }}
                  placeholder="4555 1234 5678 9012"
                  className="w-full h-10 rounded-xl border border-input bg-background px-3.5 font-mono text-sm text-foreground outline-none focus:border-primary"
                />
              </div>
              <div className="grid grid-cols-12 gap-3">
                <div className="col-span-7 space-y-1.5">
                  <label htmlFor="wallet-holder" className="text-xs font-semibold text-foreground">
                    Nombre del titular *
                  </label>
                  <input
                    id="wallet-holder"
                    required
                    value={cardHolder}
                    onChange={(e) => setCardHolder(e.target.value.toUpperCase())}
                    placeholder="CARLOS MENDEZ"
                    className="w-full h-10 rounded-xl border border-input bg-background px-3 text-xs uppercase text-foreground outline-none focus:border-primary"
                  />
                </div>
                <div className="col-span-5 space-y-1.5">
                  <label htmlFor="wallet-exp" className="text-xs font-semibold text-foreground">
                    Vigencia *
                  </label>
                  <input
                    id="wallet-exp"
                    required
                    inputMode="numeric"
                    maxLength={5}
                    value={cardExp}
                    onChange={(e) => {
                      const d = e.target.value.replace(/\D/g, "").slice(0, 4);
                      setCardExp(d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d);
                    }}
                    placeholder="08/29"
                    className="w-full h-10 rounded-xl border border-input bg-background px-3 font-mono text-sm text-foreground outline-none focus:border-primary"
                  />
                </div>
              </div>
              <label className="flex items-center gap-2 text-xs font-medium text-foreground cursor-pointer">
                <input
                  type="checkbox"
                  checked={cardDefault}
                  onChange={(e) => setCardDefault(e.target.checked)}
                  className="size-4 accent-primary rounded"
                />
                Establecer como tarjeta predeterminada
              </label>
              <Button
                type="submit"
                disabled={savingCard}
                className="w-full h-10 rounded-xl bg-primary text-primary-foreground text-xs font-semibold cursor-pointer"
              >
                {savingCard ? "Guardando tarjeta..." : "Guardar en mi billetera"}
              </Button>
            </form>
          </div>
        </DialogContent>
      </Dialog>

      {/* Modal Checkout en Línea */}
      <Dialog open={!!payItem} onOpenChange={(o) => !o && setPayItem(null)}>
        <DialogContent className="sm:max-w-[400px] rounded-2xl bg-card border-border">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold text-foreground">
              Liquidar Orden #{payItem?.id_service}
            </DialogTitle>
            <DialogDescription>
              Elige tu método de pago preferido para emitir tu comprobante con QR y CFDI.
            </DialogDescription>
          </DialogHeader>
          {payItem && (
            <div className="space-y-4 pt-1">
              <div className="rounded-xl border border-border bg-muted/40 p-4 flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold text-foreground">{payItem.equipo}</p>
                  <p className="text-[11px] text-muted-foreground">{payItem.tallerNombre}</p>
                </div>
                <p className="font-mono text-lg font-bold text-foreground">
                  ${payItem.costoTotal.toLocaleString("es-MX", { minimumFractionDigits: 2 })}
                </p>
              </div>

              <div className="space-y-2">
                <p id="pay-method-label" className="text-xs font-semibold text-foreground">
                  Método de pago
                </p>
                <div
                  role="radiogroup"
                  aria-labelledby="pay-method-label"
                  className="grid grid-cols-3 gap-2"
                >
                  {(["Tarjeta", "Transferencia", "Efectivo"] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      role="radio"
                      aria-checked={payMethod === m}
                      onClick={() => setPayMethod(m)}
                      className={cn(
                        "h-10 rounded-xl border text-xs font-semibold transition-colors cursor-pointer",
                        payMethod === m
                          ? "border-primary bg-primary/10 text-primary"
                          : "border-border bg-background text-muted-foreground hover:text-foreground"
                      )}
                    >
                      {m}
                    </button>
                  ))}
                </div>
                {payMethod === "Tarjeta" && defaultCard && (
                  <p className="font-mono text-[11px] text-muted-foreground">
                    Cargo rápido a {defaultCard.marca} terminación •••• {defaultCard.ultimos4}
                  </p>
                )}
              </div>

              <Button
                type="button"
                disabled={paying}
                onClick={handleConfirmPayment}
                className="w-full h-11 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold uppercase tracking-wider cursor-pointer"
              >
                {paying ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Procesando pago...
                  </>
                ) : (
                  <>Confirmar pago · ${payItem.costoTotal.toLocaleString("es-MX")} MXN</>
                )}
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Modal Recibo Digital Térmico + Desglose + XML CFDI */}
      <Dialog open={!!receiptItem} onOpenChange={(o) => !o && setReceiptItem(null)}>
        <DialogContent className="sm:max-w-[410px] rounded-2xl bg-card border-border">
          <DialogHeader>
            <DialogTitle className="font-mono text-sm uppercase tracking-wider text-foreground">
              Comprobante Digital LinkFix
            </DialogTitle>
            <DialogDescription>
              Desglose de conceptos, IVA y certificado fiscal descargable.
            </DialogDescription>
          </DialogHeader>
          {receiptItem && (
            <div className="space-y-4 font-mono text-xs max-h-[75vh] overflow-y-auto pr-1">
              <div className="rounded-xl border border-dashed border-border bg-muted/40 p-4 space-y-2.5">
                <div className="text-center pb-2.5 border-b border-dashed border-border">
                  <p className="font-bold text-sm text-foreground">LINKFIX SYSTEMS</p>
                  <p className="text-[10px] text-muted-foreground">{receiptItem.tallerNombre}</p>
                  <p className="text-[10px] text-muted-foreground mt-0.5">
                    FOLIO #LFX-{receiptItem.id_service} ·{" "}
                    {new Date(receiptItem.fechaIso).toLocaleDateString("es-MX")}
                  </p>
                </div>

                <div className="space-y-1.5 text-[11px]">
                  <div className="flex justify-between gap-2">
                    <span className="text-muted-foreground">EQUIPO</span>
                    <span className="font-semibold text-foreground text-right">
                      {receiptItem.equipo}
                    </span>
                  </div>

                  {receiptItem.desglose && receiptItem.desglose.length > 0 ? (
                    <div className="pt-1.5 border-t border-dashed border-border space-y-1">
                      {receiptItem.desglose.map((row, idx) => (
                        <div key={idx} className="flex justify-between gap-2 text-[10px]">
                          <span className="text-muted-foreground truncate max-w-[220px]">
                            • {row.concepto}
                          </span>
                          <span className="tabular-nums text-foreground shrink-0">
                            ${row.costo.toFixed(2)}
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="flex justify-between gap-2">
                      <span className="text-muted-foreground">SERVICIO</span>
                      <span className="text-foreground text-right max-w-[180px] truncate">
                        {receiptItem.diagnostico}
                      </span>
                    </div>
                  )}

                  <div className="flex justify-between gap-2 pt-2 border-t border-dashed border-border">
                    <span className="text-muted-foreground">SUBTOTAL</span>
                    <span className="tabular-nums text-foreground">
                      ${(receiptItem.costoTotal / 1.16).toFixed(2)}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-muted-foreground">IVA (16%)</span>
                    <span className="tabular-nums text-foreground">
                      ${(receiptItem.costoTotal - receiptItem.costoTotal / 1.16).toFixed(2)}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2 pt-2 border-t border-dashed border-border text-sm font-bold text-foreground">
                    <span>TOTAL MXN</span>
                    <span className="tabular-nums">${receiptItem.costoTotal.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between gap-2 text-[10px] text-emerald-600 dark:text-emerald-400 pt-1">
                    <span>ESTADO</span>
                    <span>
                      {receiptItem.pagado ? `PAGADO (${receiptItem.metodoPago})` : "PENDIENTE"}
                    </span>
                  </div>

                  {receiptItem.facturaSolicitada && datosFiscales && (
                    <div className="pt-2 mt-1 border-t border-dashed border-border space-y-1 text-[10px] text-primary">
                      <div className="flex justify-between gap-2">
                        <span>FOLIO CFDI</span>
                        <span className="font-bold">{receiptItem.facturaFolio}</span>
                      </div>
                      <div className="flex justify-between gap-2">
                        <span>RFC RECEPTOR</span>
                        <span>{datosFiscales.rfc}</span>
                      </div>
                      <div className="flex justify-between gap-2">
                        <span>USO CFDI</span>
                        <span className="truncate max-w-[170px]">{datosFiscales.uso_cfdi}</span>
                      </div>
                    </div>
                  )}
                </div>

                <div className="pt-3 border-t border-dashed border-border flex flex-col items-center gap-2">
                  <Link
                    href={buildVerificationPath(generateReceiptQrToken(receiptItem.id_service))}
                    className="p-2 rounded-lg bg-white border border-slate-200 hover:border-primary transition-colors"
                    title="Abrir certificado del recibo"
                  >
                    <QRCodeSVG
                      value={buildVerificationUrl(
                        generateReceiptQrToken(receiptItem.id_service),
                        origin
                      )}
                      size={88}
                    />
                  </Link>
                  <p className="font-mono text-[10px] font-semibold text-primary">
                    {generateReceiptQrToken(receiptItem.id_service)}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 font-sans">
                {receiptItem.pagado &&
                  (receiptItem.facturaSolicitada ? (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => handleDownloadXml(receiptItem)}
                      className="h-10 rounded-xl text-xs font-semibold text-primary border-primary/30 cursor-pointer"
                    >
                      <FileCode2 className="w-4 h-4 mr-1.5" aria-hidden="true" />
                      Descargar XML
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      variant="outline"
                      disabled={requestingCfdiId === receiptItem.id_service}
                      onClick={() => handleRequestCfdi(receiptItem)}
                      className="h-10 rounded-xl text-xs font-semibold cursor-pointer"
                    >
                      <FileText className="w-4 h-4 mr-1.5 text-primary" aria-hidden="true" />
                      Emitir CFDI
                    </Button>
                  ))}
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => window.print()}
                  className={cn(
                    "h-10 rounded-xl text-xs font-semibold cursor-pointer",
                    !receiptItem.pagado && "sm:col-span-2"
                  )}
                >
                  <Printer className="w-4 h-4 mr-1.5" aria-hidden="true" />
                  Imprimir / PDF
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!deleteCardTarget}
        onOpenChange={(o) => !o && setDeleteCardTarget(null)}
        title={`¿Quitar tarjeta ${deleteCardTarget?.marca} •••• ${deleteCardTarget?.ultimos4}?`}
        description="Ya no aparecerá como método de pago guardado. Podrás agregarla de nuevo cuando desees."
        confirmLabel="Sí, quitar tarjeta"
        cancelLabel="Conservar"
        loading={deletingCard}
        onConfirm={handleDeleteCard}
      />
    </div>
  );
}
