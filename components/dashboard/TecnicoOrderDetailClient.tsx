"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  Ban,
  CalendarClock,
  Camera,
  Car,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  FileEdit,
  Gamepad2,
  Home,
  KeyRound,
  Laptop,
  Loader2,
  MapPin,
  MessageSquare,
  Monitor,
  Navigation,
  Package,
  Phone,
  Plus,
  Printer,
  QrCode,
  Receipt,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Store,
  Tablet,
  Trash2,
  Wrench,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { OtpPinInput } from "@/components/ui/otp-pin-input";
import { FileDropzone, type UploadedPhotoItem } from "@/components/ui/file-dropzone";
import { BeforeAfterCard } from "@/components/ui/before-after-card";
import { useToast } from "@/components/ui/ToastProvider";
import ChatServicio from "@/components/ChatServicio";
import { buildVerificationPath } from "@/lib/qr-links";
import { cn } from "@/lib/utils";
import type { SerializedOrderLivePayload } from "@/lib/order-serializer";

type DetailTab = "RESUMEN" | "COTIZADOR" | "ENTREGA" | "CHAT";

interface QuoteLineDraft {
  id: string;
  concepto: string;
  tipo: "REFACCION" | "MANO_OBRA";
  costo: string;
}

interface RefaccionInventarioItem {
  id_refaccion: number;
  sku: string;
  nombre: string;
  categoria: string;
  compatibilidad: string;
  stock: number;
  precio_sugerido: number;
  ubicacion_estante: string;
}

interface SolicitudRefaccionResumen {
  id_solicitud_ref: number;
  nombre_pieza: string;
  cantidad: number;
  id_servicio: number | null;
  estado: "PENDIENTE" | "EN_CAMINO" | "RECIBIDA";
}

const QUOTE_PRESETS: {
  label: string;
  diagnostico: string;
  eta: string;
  items: Omit<QuoteLineDraft, "id">[];
}[] = [
  {
    label: "Pantalla / Display",
    diagnostico:
      "Módulo de pantalla con daño físico/video. Se requiere sustitución de panel OEM, sello perimetral y calibración táctil.",
    eta: "Lista en 24 h tras autorización",
    items: [
      { concepto: "Módulo display OEM certificado + adhesivo sello", tipo: "REFACCION", costo: "1850" },
      { concepto: "Instalación, calibración de color y QA táctil", tipo: "MANO_OBRA", costo: "600" },
    ],
  },
  {
    label: "Mantenimiento térmico",
    diagnostico:
      "Obstrucción severa en disipador y pasta térmica degradada provocando apagados térmicos. Requiere limpieza ultrasónica y pasta Arctic MX-6.",
    eta: "Lista el mismo día (4–6 h)",
    items: [
      { concepto: "Pasta térmica Arctic MX-6 + pads térmicos", tipo: "REFACCION", costo: "280" },
      { concepto: "Limpieza interna ESD, lubricación de ventilador y stress test", tipo: "MANO_OBRA", costo: "450" },
    ],
  },
  {
    label: "Microsoldadura USB-C",
    diagnostico:
      "Puerto USB-C con pines fracturados y corto parcial en IC de carga. Se requiere reemplazo SMD bajo microscopio.",
    eta: "Lista en 24–48 h tras autorización",
    items: [
      { concepto: "Conector USB-C + circuito integrado controlador de carga", tipo: "REFACCION", costo: "780" },
      { concepto: "Microsoldadura SMD y pruebas de corriente/carga rápida", tipo: "MANO_OBRA", costo: "520" },
    ],
  },
  {
    label: "Cambio de batería",
    diagnostico:
      "Batería degradada por debajo del 72% de capacidad nominal con caídas súbitas de voltaje. Requiere reemplazo OEM.",
    eta: "Lista en 3–5 h tras autorización",
    items: [
      { concepto: "Batería OEM de alta capacidad (0 ciclos)", tipo: "REFACCION", costo: "790" },
      { concepto: "Reemplazo seguro, adhesivos y calibración de ciclos", tipo: "MANO_OBRA", costo: "360" },
    ],
  },
];

const STAGES = [
  { key: "RECIBIDO", label: "Recibido" },
  { key: "ASIGNADO", label: "En ruta / Asignado" },
  { key: "COTIZACION", label: "Diagnóstico" },
  { key: "REPARANDO", label: "Reparando" },
  { key: "FINALIZADO", label: "Entregado" },
];

function getStageIndex(estado: string): number {
  const s = estado.toUpperCase();
  if (s === "CANCELADO") return -1;
  if (s === "FINALIZADO" || s === "COMPLETADO") return 4;
  if (s === "REPARANDO" || s === "COTIZACIÓN ACEPTADA") return 3;
  if (s === "ESPERANDO COTIZACIÓN" || s === "REALIZANDO COTIZACIÓN") return 2;
  if (s === "TÉCNICO ASIGNADO" || s === "ASIGNADO" || s === "EN CAMINO") return 1;
  return 0;
}

function getDeviceIcon(tipo: string) {
  const t = tipo.toLowerCase();
  if (t.includes("smart") || t.includes("tel") || t.includes("cel")) return Smartphone;
  if (t.includes("consola")) return Gamepad2;
  if (t.includes("desk") || t.includes("pc")) return Monitor;
  if (t.includes("tablet")) return Tablet;
  if (t.includes("impres")) return Printer;
  return Laptop;
}

function getBadgeStyle(estado: string) {
  switch (estado.toUpperCase()) {
    case "FINALIZADO":
    case "COMPLETADO":
      return "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400";
    case "COTIZACIÓN ACEPTADA":
      return "border-teal-500/30 bg-teal-500/10 text-teal-700 dark:text-teal-400";
    case "CANCELADO":
      return "border-destructive/30 bg-destructive/10 text-destructive";
    case "ESPERANDO COTIZACIÓN":
      return "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400";
    case "REALIZANDO COTIZACIÓN":
      return "border-violet-500/30 bg-violet-500/10 text-violet-700 dark:text-violet-400";
    default:
      return "border-primary/30 bg-primary/10 text-primary";
  }
}

function getModalityMeta(modalidad?: string) {
  switch (modalidad) {
    case "TALLER":
      return {
        label: "Entrega en taller",
        icon: Store,
        pillClass: "border-blue-500/30 bg-blue-500/10 text-blue-700 dark:text-blue-300",
      };
    case "ENVIO":
      return {
        label: "Envío paquetería",
        icon: Package,
        pillClass: "border-violet-500/30 bg-violet-500/10 text-violet-700 dark:text-violet-300",
      };
    default:
      return {
        label: "Visita a domicilio",
        icon: Home,
        pillClass: "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
      };
  }
}

export default function TecnicoOrderDetailClient({
  initialOrder,
}: {
  initialOrder: SerializedOrderLivePayload;
}) {
  const router = useRouter();
  const toast = useToast();
  const [order, setOrder] = useState<SerializedOrderLivePayload>(initialOrder);
  const [activeTab, setActiveTab] = useState<DetailTab>("RESUMEN");
  const [busyAction, setBusyAction] = useState<string | null>(null);

  // PIN modal
  const [pinOpen, setPinOpen] = useState(false);
  const [pinInput, setPinInput] = useState("");
  const [pinStatus, setPinStatus] = useState<"idle" | "success" | "error">("idle");
  const [pinError, setPinError] = useState("");

  // Checklist draft
  const [estadoFisico, setEstadoFisico] = useState(
    initialOrder.checklistRecepcion?.estado_fisico || ""
  );
  const [incluyeCargador, setIncluyeCargador] = useState(
    Boolean(initialOrder.checklistRecepcion?.incluye_cargador)
  );
  const [incluyeFunda, setIncluyeFunda] = useState(
    Boolean(initialOrder.checklistRecepcion?.incluye_funda)
  );
  const [respaldoConfirmado, setRespaldoConfirmado] = useState(
    Boolean(initialOrder.checklistRecepcion?.respaldo_confirmado)
  );

  // Cotizador desglosado draft
  const [diagnosticoDraft, setDiagnosticoDraft] = useState(
    initialOrder.diagnosticoTecnico || ""
  );
  const [etaDraft, setEtaDraft] = useState(
    initialOrder.etaEstimada || "Lista en 24–48 h tras aprobación"
  );
  const [quoteLines, setQuoteLines] = useState<QuoteLineDraft[]>(() => {
    const editable = initialOrder.cotizacionDesglose.filter(
      (item) => !item.concepto.toLowerCase().startsWith("descuento promoción (")
    );
    return editable.length > 0
      ? editable.map((item, idx) => ({
          id: `line-${idx}`,
          concepto: item.concepto,
          tipo: item.tipo,
          costo: String(item.costo),
        }))
      : [
          { id: "line-1", concepto: "", tipo: "REFACCION", costo: "" },
          {
            id: "line-2",
            concepto: "Mano de obra técnica, calibración y pruebas QA",
            tipo: "MANO_OBRA",
            costo: "450",
          },
        ];
  });
  const [quotePhotos, setQuotePhotos] = useState<UploadedPhotoItem[]>([]);

  // Inventario del taller conectado al cotizador
  const [tallerRefacciones, setTallerRefacciones] = useState<RefaccionInventarioItem[]>([]);
  const [tallerSolicitudes, setTallerSolicitudes] = useState<SolicitudRefaccionResumen[]>([]);
  const [selectedRefId, setSelectedRefId] = useState<string>("");
  const [loadingInventario, setLoadingInventario] = useState(false);
  const [requestPartOpen, setRequestPartOpen] = useState(false);
  const [requestPartName, setRequestPartName] = useState("");
  const [requestPartQty, setRequestPartQty] = useState("1");
  const [requestingPart, setRequestingPart] = useState(false);

  // Evidencia uploader (tab Resumen)
  const [uploadStage, setUploadStage] = useState<"DIAGNOSTICO" | "DESPUES">("DIAGNOSTICO");
  const [pendingEvidencias, setPendingEvidencias] = useState<UploadedPhotoItem[]>([]);

  // Cierre QA (tab Entrega)
  const [qaPhotos, setQaPhotos] = useState<UploadedPhotoItem[]>([]);
  const [notaQa, setNotaQa] = useState("");
  const [confirmFinalizeOpen, setConfirmFinalizeOpen] = useState(false);

  // Incidencia / Excepción modal
  const [exceptionOpen, setExceptionOpen] = useState(false);
  const [exceptionType, setExceptionType] = useState<
    "REAGENDAR" | "CLIENTE_AUSENTE" | "IRREPARABLE"
  >("REAGENDAR");
  const [exceptionNote, setExceptionNote] = useState("");
  const [rescheduleDate, setRescheduleDate] = useState(initialOrder.citaFecha || "");
  const [rescheduleTime, setRescheduleTime] = useState(initialOrder.citaHora || "10:00");

  const prevStatusRef = useRef(initialOrder.estadoActual);

  const loadTallerInventario = useCallback(async () => {
    setLoadingInventario(true);
    try {
      const res = await fetch("/api/tecnico/refacciones", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data.refacciones)) {
        setTallerRefacciones(data.refacciones);
      }
      if (Array.isArray(data.solicitudes)) {
        setTallerSolicitudes(data.solicitudes);
      }
    } catch {
      // silencioso
    } finally {
      setLoadingInventario(false);
    }
  }, []);

  useEffect(() => {
    loadTallerInventario();
  }, [loadTallerInventario]);

  const isRefCompatibleWithOrder = useCallback(
    (ref: RefaccionInventarioItem) => {
      const hay = `${ref.nombre} ${ref.compatibilidad}`.toLowerCase();
      const marca = (order.marca || "").trim().toLowerCase();
      const modelo = (order.modelo || "").trim().toLowerCase();
      if (modelo && hay.includes(modelo)) return true;
      if (marca && hay.includes(marca)) return true;
      if (hay.includes("multimarca")) return true;
      return false;
    },
    [order.marca, order.modelo]
  );

  const compatibleRefacciones = tallerRefacciones.filter(isRefCompatibleWithOrder);
  const compatibleEnStock = compatibleRefacciones.filter((r) => r.stock > 0);

  const addRefaccionObjToQuote = (ref: RefaccionInventarioItem) => {
    if (ref.stock <= 0) {
      setRequestPartOpen(true);
      setRequestPartName(ref.nombre);
      toast.error(
        "Sin stock en almacén",
        `${ref.nombre} está agotada. Puedes solicitarla al taller aquí mismo.`
      );
      return;
    }

    const conceptoLabel = `${ref.nombre} (${ref.sku})`;
    const costoStr = String(Number(ref.precio_sugerido || 0));

    setQuoteLines((prev) => {
      const emptyDefaultIdx = prev.findIndex(
        (l) => l.tipo === "REFACCION" && !l.concepto.trim() && !l.costo.trim()
      );
      if (emptyDefaultIdx !== -1) {
        return prev.map((l, idx) =>
          idx === emptyDefaultIdx
            ? { ...l, concepto: conceptoLabel, costo: costoStr }
            : l
        );
      }
      return [
        ...prev,
        {
          id: `ref-${ref.id_refaccion}-${Date.now()}`,
          concepto: conceptoLabel,
          tipo: "REFACCION",
          costo: costoStr,
        },
      ];
    });
    setSelectedRefId("");
    toast.success(
      "Pieza agregada a la cotización",
      `${ref.nombre} ($${Number(ref.precio_sugerido).toLocaleString("es-MX")} MXN) sumada al total.`
    );
  };

  const handleAddRefaccionToQuote = () => {
    const idNum = parseInt(selectedRefId, 10);
    const ref = tallerRefacciones.find((r) => r.id_refaccion === idNum);
    if (!ref) return;
    addRefaccionObjToQuote(ref);
  };

  const handleRequestMissingPart = async () => {
    const cleanName = requestPartName.trim();
    if (cleanName.length < 3 || requestingPart) {
      toast.error("Nombre requerido", "Escribe el nombre o modelo de la refacción (mín. 3 caracteres).");
      return;
    }
    setRequestingPart(true);
    try {
      const matchedRef = tallerRefacciones.find(
        (r) => r.nombre.toLowerCase() === cleanName.toLowerCase()
      );
      const res = await fetch("/api/tecnico/refacciones", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "SOLICITAR_REPOSICION",
          id_refaccion: matchedRef?.id_refaccion ?? null,
          nombre_pieza: cleanName,
          cantidad: Math.max(1, parseInt(requestPartQty, 10) || 1),
          id_servicio: order.id_service,
          nota: `Solicitada desde cotización de Orden #${order.id_service} (${order.marca} ${order.modelo}).`,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error("No se pudo enviar", data.error || "Intenta de nuevo.");
        return;
      }
      toast.success(
        "Solicitud enviada al taller",
        data.message || "Cuando el taller la compre y registre, aparecerá disponible aquí."
      );
      setRequestPartName("");
      setRequestPartQty("1");
      setRequestPartOpen(false);
      await loadTallerInventario();
    } catch {
      toast.error("Error de conexión", "No se pudo enviar la solicitud al taller.");
    } finally {
      setRequestingPart(false);
    }
  };

  const pollOrder = useCallback(async () => {
    try {
      const res = await fetch(`/api/servicios/${order.id_service}`, {
        cache: "no-store",
      });
      if (!res.ok) return;
      const next: SerializedOrderLivePayload = await res.json();
      if (next.estadoActual !== prevStatusRef.current) {
        if (next.estadoActual === "COTIZACIÓN ACEPTADA") {
          toast.success(
            "¡Presupuesto aprobado en vivo!",
            `${next.cliente.nombreCompleto} autorizó la Orden #${next.id_service}. Ya puedes iniciar la reparación.`
          );
        }
        prevStatusRef.current = next.estadoActual;
      }
      setOrder(next);
    } catch {
      // silencioso
    }
  }, [order.id_service, toast]);

  useEffect(() => {
    const id = setInterval(() => {
      if (document.visibilityState === "visible") {
        pollOrder();
      }
    }, 5000);
    return () => clearInterval(id);
  }, [pollOrder]);

  const isClosed =
    order.estadoActual === "FINALIZADO" ||
    order.estadoActual === "COMPLETADO" ||
    order.estadoActual === "CANCELADO";
  const stageIdx = getStageIndex(order.estadoActual);
  const DeviceIcon = getDeviceIcon(order.tipoEquipo);
  const modMeta = getModalityMeta(order.modalidad);
  const ModIcon = modMeta.icon;

  const canEditQuote =
    !isClosed &&
    ["RECIBIDO", "PENDIENTE", "ASIGNADO", "TÉCNICO ASIGNADO", "EN CAMINO", "REALIZANDO COTIZACIÓN", "ESPERANDO COTIZACIÓN"].includes(
      order.estadoActual.toUpperCase()
    );

  const subtotalRefacciones = quoteLines
    .filter((l) => l.tipo === "REFACCION")
    .reduce((acc, l) => acc + (parseFloat(l.costo) || 0), 0);
  const subtotalManoObra = quoteLines
    .filter((l) => l.tipo === "MANO_OBRA")
    .reduce((acc, l) => acc + (parseFloat(l.costo) || 0), 0);
  const subtotalBrutoBorrador = subtotalRefacciones + subtotalManoObra;
  const promoPctAplicable = !order.esGarantia
    ? Math.min(90, Math.max(0, Number(order.promoDescuentoPct || 0)))
    : 0;
  const promoDescuentoBorrador =
    promoPctAplicable > 0 && subtotalBrutoBorrador > 0
      ? Number(((subtotalBrutoBorrador * promoPctAplicable) / 100).toFixed(2))
      : 0;
  const totalBorrador = order.esGarantia
    ? 0
    : Math.max(0, Number((subtotalBrutoBorrador - promoDescuentoBorrador).toFixed(2)));

  const evidenciasCliente = order.evidencias.filter((e) => e.etapa === "CLIENTE");
  const evidenciasDiag = order.evidencias.filter((e) => e.etapa === "DIAGNOSTICO");
  const evidenciasDespues = order.evidencias.filter((e) => e.etapa === "DESPUES");
  const beforePhoto = evidenciasDiag[0] || evidenciasCliente[0] || null;
  const afterPhoto = evidenciasDespues[0] || null;

  const patchOrder = async (
    actionKey: string,
    payload: Record<string, unknown>,
    successTitle: string,
    successDesc?: string
  ) => {
    setBusyAction(actionKey);
    try {
      const res = await fetch(`/api/servicios/${order.id_service}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error("No se pudo completar", data.error || "Verifica los datos e intenta de nuevo.");
        return null;
      }
      if (data && typeof data.id_service === "number") {
        prevStatusRef.current = data.estadoActual;
        setOrder(data);
      }
      toast.success(successTitle, successDesc);
      router.refresh();
      return data;
    } catch {
      toast.error("Error de conexión", "No se pudo comunicar con el servidor.");
      return null;
    } finally {
      setBusyAction(null);
    }
  };

  const handleVerifyPin = async () => {
    if (pinInput.length < 4 || busyAction) return;
    setBusyAction("PIN");
    setPinError("");
    try {
      const res = await fetch(`/api/servicios/${order.id_service}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "VERIFICAR_PIN", pin: pinInput }),
      });
      const data = await res.json();
      if (res.ok && data.pin_verificado) {
        setPinStatus("success");
        setOrder((prev) => ({
          ...prev,
          pinVerificado: true,
          pinVerificadoEn: data.pin_verificado_en,
        }));
        toast.success(
          "PIN verificado y guardado",
          `Identidad del titular confirmada en la Orden #${order.id_service}.`
        );
        router.refresh();
        window.setTimeout(() => {
          setPinOpen(false);
          setPinInput("");
          setPinStatus("idle");
        }, 800);
      } else {
        setPinStatus("error");
        setPinError(data.error || "El PIN ingresado no coincide.");
        toast.error("PIN incorrecto", data.error || "Solicita los 4 dígitos al cliente.");
      }
    } catch {
      setPinStatus("error");
      setPinError("Error de red al verificar el PIN.");
    } finally {
      setBusyAction(null);
    }
  };

  const handleSubmitQuote = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = quoteLines
      .map((l) => ({
        concepto: l.concepto.trim(),
        tipo: l.tipo,
        costo: parseFloat(l.costo) || 0,
      }))
      .filter((l) => l.concepto.length >= 2);

    if (diagnosticoDraft.trim().length < 5) {
      toast.error("Diagnóstico incompleto", "Describe la falla detectada (mín. 5 caracteres).");
      return;
    }
    if (cleaned.length === 0) {
      toast.error("Sin partidas", "Agrega al menos una partida de refacción o mano de obra.");
      return;
    }

    const updated = await patchOrder(
      "COTIZAR",
      {
        action: "ENVIAR_COTIZACION",
        diagnostico: diagnosticoDraft.trim(),
        eta_estimada: etaDraft.trim(),
        cotizacion_desglose: cleaned,
        evidencias: quotePhotos.map((p) => ({
          url: p.url,
          caption: p.caption,
          etapa: "DIAGNOSTICO",
        })),
      },
      order.estadoActual === "ESPERANDO COTIZACIÓN"
        ? "Cotización actualizada"
        : "Cotización enviada al cliente",
      `Total: $${totalBorrador.toLocaleString("es-MX", { minimumFractionDigits: 2 })} MXN · ${etaDraft.trim()}`
    );
    if (updated) {
      setQuotePhotos([]);
    }
  };

  const handleSaveEvidencias = async () => {
    if (pendingEvidencias.length === 0) return;
    const updated = await patchOrder(
      "EVIDENCIAS",
      {
        action: "AGREGAR_EVIDENCIA",
        etapa: uploadStage,
        evidencias: pendingEvidencias,
      },
      "Evidencias guardadas",
      uploadStage === "DESPUES"
        ? "Las fotografías ya alimentan el comparador Antes/Después del cliente."
        : "Fotografías de diagnóstico visibles en el expediente."
    );
    if (updated) setPendingEvidencias([]);
  };

  const handleFinalizeWithQa = async () => {
    const updated = await patchOrder(
      "FINALIZAR",
      {
        action: "FINALIZAR_SERVICIO",
        nota_qa: notaQa.trim(),
        evidencias_entrega: qaPhotos,
      },
      "Servicio finalizado con éxito",
      `Orden #${order.id_service} entregada con garantía digital de 90 días.`
    );
    if (updated) {
      setQaPhotos([]);
      setNotaQa("");
      setConfirmFinalizeOpen(false);
    }
  };

  const handleSubmitException = async (e: React.FormEvent) => {
    e.preventDefault();
    const updated = await patchOrder(
      "EXCEPCION",
      {
        action: "EXCEPCION_CAMPO",
        tipo: exceptionType,
        nota: exceptionNote.trim(),
        cita_fecha: exceptionType === "REAGENDAR" ? rescheduleDate : undefined,
        cita_hora: exceptionType === "REAGENDAR" ? rescheduleTime : undefined,
      },
      exceptionType === "IRREPARABLE"
        ? "Orden cerrada por dictamen técnico"
        : "Incidencia registrada en trazabilidad",
      "El cliente fue notificado en el historial y chat de la orden."
    );
    if (updated) {
      setExceptionOpen(false);
      setExceptionNote("");
    }
  };

  const applyPreset = (preset: (typeof QUOTE_PRESETS)[number]) => {
    setDiagnosticoDraft(preset.diagnostico);
    setEtaDraft(preset.eta);
    setQuoteLines(
      preset.items.map((item, idx) => ({
        id: `preset-${Date.now()}-${idx}`,
        ...item,
      }))
    );
    toast.info("Plantilla cargada", `Se aplicó "${preset.label}". Ajusta conceptos o costos antes de enviar.`);
  };

  const tabs: { id: DetailTab; label: string; icon: typeof Wrench; badge?: string }[] = [
    {
      id: "RESUMEN",
      label: "Resumen y Evidencias",
      icon: ClipboardCheck,
      badge: order.evidencias.length > 0 ? String(order.evidencias.length) : undefined,
    },
    {
      id: "COTIZADOR",
      label: "Cotizador Desglosado",
      icon: Receipt,
      badge: order.cotizacionDesglose.length > 0 ? String(order.cotizacionDesglose.length) : undefined,
    },
    { id: "ENTREGA", label: "Entrega QA y Cierre", icon: ShieldCheck },
    {
      id: "CHAT",
      label: "Chat y Bitácora",
      icon: MessageSquare,
      badge: order.mensajesCount > 0 ? String(order.mensajesCount) : undefined,
    },
  ];

  return (
    <div className="space-y-6 pb-10">
      {/* Navegación superior + cabecera operativa */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button asChild variant="ghost" size="sm" className="h-10 rounded-xl -ml-2 text-muted-foreground hover:text-foreground">
          <Link href="/tecnico">
            <ArrowLeft className="w-4 h-4 mr-1.5" aria-hidden="true" />
            Volver a Ruta de Servicios
          </Link>
        </Button>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={buildVerificationPath(order.codigoQrEquipo)}
            className="inline-flex items-center gap-1.5 h-10 rounded-xl border border-primary/25 bg-primary/8 hover:bg-primary/15 px-3 font-mono text-xs font-semibold text-primary transition-colors"
          >
            <QrCode className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            {order.codigoQrEquipo}
          </Link>
          {!isClosed && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setExceptionOpen(true)}
              className="h-10 rounded-xl border-amber-500/35 text-amber-700 dark:text-amber-400 hover:bg-amber-500/10"
            >
              <AlertTriangle className="w-3.5 h-3.5 mr-1.5" aria-hidden="true" />
              Incidencia / Reagendar
            </Button>
          )}
        </div>
      </div>

      {/* Alerta prioritaria si es reingreso por garantía */}
      {order.esGarantia && (
        <div
          role="status"
          className="rounded-2xl border border-emerald-500/35 bg-emerald-500/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-start gap-3">
            <ShieldAlert className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <p className="text-sm font-bold text-emerald-800 dark:text-emerald-300">
                Reingreso Prioritario por Garantía ($0.00 MXN para el cliente)
              </p>
              <p className="text-xs text-emerald-700/90 dark:text-emerald-400/90 mt-0.5">
                {order.idServicioOrigen
                  ? `Cobertura vigente vinculada a la Orden #${order.idServicioOrigen}. Documenta el diagnóstico técnico y pruebas QA sin cargo adicional.`
                  : "Servicio cubierto por garantía LinkFix de 90 días. Prioridad alta en laboratorio."}
              </p>
            </div>
          </div>
          <Badge className="bg-emerald-600 text-white font-mono text-[11px] uppercase w-fit shrink-0">
            Garantía · $0 MXN
          </Badge>
        </div>
      )}

      {/* Tarjeta Hero del Expediente */}
      <section className="rounded-2xl border border-border bg-card p-5 md:p-6 shadow-2xs space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
          <div className="flex items-start gap-3.5 min-w-0">
            <div className="size-12 rounded-2xl bg-primary/10 border border-primary/20 text-primary flex items-center justify-center shrink-0">
              <DeviceIcon className="w-6 h-6" aria-hidden="true" />
            </div>
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-xs font-semibold text-primary">
                  EXPEDIENTE #{order.id_service}
                </span>
                <span
                  className={cn(
                    "inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-semibold",
                    modMeta.pillClass
                  )}
                >
                  <ModIcon className="w-3 h-3" aria-hidden="true" />
                  {modMeta.label}
                </span>
                {order.citaFecha && (
                  <span className="inline-flex items-center gap-1 rounded-md border border-border bg-muted/60 px-2 py-0.5 font-mono text-[11px] text-foreground">
                    <CalendarClock className="w-3 h-3 text-primary" aria-hidden="true" />
                    Cita: {order.citaFecha} {order.citaHora ? `· ${order.citaHora} h` : ""}
                  </span>
                )}
              </div>
              <h1 className="text-xl md:text-2xl font-bold tracking-tight text-foreground">
                {order.marca}{" "}
                <span className="font-normal text-muted-foreground">{order.modelo}</span>
              </h1>
              <p className="text-xs text-muted-foreground">
                Titular: <strong className="text-foreground">{order.cliente.nombreCompleto}</strong>
                {order.numeroSerie ? ` · S/N ${order.numeroSerie}` : ""} · {order.tallerNombre}
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:items-end gap-2 shrink-0">
            <Badge
              variant="outline"
              className={cn(
                "font-mono text-[11px] font-semibold uppercase tracking-wider px-3 py-1 rounded-lg w-fit",
                getBadgeStyle(order.estadoActual)
              )}
            >
              {order.estadoActual}
            </Badge>
            {order.costoTotal > 0 && (
              <div className="flex items-center gap-2 text-xs">
                <span className="font-mono font-bold text-foreground tabular-nums">
                  ${order.costoTotal.toLocaleString("es-MX", { minimumFractionDigits: 2 })} MXN
                </span>
                <span
                  className={cn(
                    "rounded-md px-2 py-0.5 font-mono text-[10px] font-semibold uppercase",
                    order.pagado
                      ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400"
                      : "bg-amber-500/15 text-amber-700 dark:text-amber-400"
                  )}
                >
                  {order.pagado ? `Pagado (${order.metodoPago})` : "Pago pendiente"}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Stepper visual de progreso */}
        {order.estadoActual !== "CANCELADO" && (
          <div className="pt-2 border-t border-border/80">
            <ol
              aria-label="Progreso de la orden"
              className="grid grid-cols-5 gap-1.5 sm:gap-2"
            >
              {STAGES.map((st, idx) => {
                const done = idx < stageIdx || order.estadoActual === "FINALIZADO";
                const current = idx === stageIdx && order.estadoActual !== "FINALIZADO";
                return (
                  <li key={st.key} className="space-y-1.5">
                    <div
                      className={cn(
                        "h-1.5 rounded-full transition-colors",
                        done
                          ? "bg-emerald-500"
                          : current
                            ? "bg-primary"
                            : "bg-muted"
                      )}
                    />
                    <p
                      className={cn(
                        "text-[11px] truncate",
                        current
                          ? "font-bold text-primary"
                          : done
                            ? "font-medium text-foreground"
                            : "text-muted-foreground"
                      )}
                    >
                      {st.label}
                    </p>
                  </li>
                );
              })}
            </ol>
          </div>
        )}

        {/* Barra de acciones rápidas + siguiente paso del flujo */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pt-3 border-t border-border/80">
          <div className="flex flex-wrap items-center gap-2">
            {order.modalidad === "DOMICILIO" && (
              <a
                href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(
                  order.coordenadasGps || order.direccionTexto
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 h-10 px-3.5 rounded-xl border border-border bg-muted/40 hover:bg-muted text-xs font-semibold text-foreground transition-colors"
              >
                <Navigation className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
                Ruta GPS domicilio
              </a>
            )}

            {order.cliente.telefono && (
              <a
                href={`tel:${order.cliente.telefono.replace(/\s+/g, "")}`}
                className="inline-flex items-center gap-1.5 h-10 px-3.5 rounded-xl border border-border bg-muted/40 hover:bg-muted text-xs font-semibold text-foreground transition-colors"
              >
                <Phone className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                Llamar ({order.cliente.telefono})
              </a>
            )}

            {!isClosed &&
              (order.pinVerificado ? (
                <span className="inline-flex items-center gap-1.5 h-10 px-3.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                  <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                  PIN verificado
                </span>
              ) : (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setPinOpen(true);
                    setPinInput("");
                    setPinStatus("idle");
                    setPinError("");
                  }}
                  className="h-10 rounded-xl border-primary/30 bg-primary/8 hover:bg-primary/15 text-primary text-xs font-semibold"
                >
                  <KeyRound className="w-3.5 h-3.5 mr-1.5" aria-hidden="true" />
                  Validar PIN cliente
                </Button>
              ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(order.estadoActual === "TÉCNICO ASIGNADO" ||
              order.estadoActual === "ASIGNADO" ||
              order.estadoActual === "RECIBIDO") && (
              <>
                {order.modalidad === "DOMICILIO" && (
                  <Button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() =>
                      patchOrder(
                        "EN_CAMINO",
                        { nuevoEstado: "EN CAMINO" },
                        "En camino al domicilio",
                        `Notificamos a ${order.cliente.nombreCompleto} tu traslado.`
                      )
                    }
                    className="h-10 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-semibold uppercase tracking-wider"
                  >
                    <Car className="w-4 h-4 mr-1.5" aria-hidden="true" />
                    Marcar en camino
                  </Button>
                )}
                <Button
                  type="button"
                  variant={order.modalidad === "DOMICILIO" ? "outline" : "default"}
                  disabled={busyAction !== null}
                  onClick={async () => {
                    const ok = await patchOrder(
                      "DIAGNOSTICO",
                      { nuevoEstado: "REALIZANDO COTIZACIÓN" },
                      "Diagnóstico iniciado",
                      "Ya puedes elaborar el presupuesto desglosado."
                    );
                    if (ok) setActiveTab("COTIZADOR");
                  }}
                  className="h-10 rounded-xl text-xs font-semibold uppercase tracking-wider"
                >
                  <FileEdit className="w-4 h-4 mr-1.5" aria-hidden="true" />
                  Iniciar diagnóstico
                </Button>
              </>
            )}

            {order.estadoActual === "EN CAMINO" && (
              <Button
                type="button"
                disabled={busyAction !== null}
                onClick={async () => {
                  const ok = await patchOrder(
                    "DIAGNOSTICO",
                    { nuevoEstado: "REALIZANDO COTIZACIÓN" },
                    "Diagnóstico iniciado",
                    "Redirigiendo al cotizador desglosado."
                  );
                  if (ok) setActiveTab("COTIZADOR");
                }}
                className="h-10 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-semibold uppercase tracking-wider"
              >
                <FileEdit className="w-4 h-4 mr-1.5" aria-hidden="true" />
                Iniciar diagnóstico y cotización
              </Button>
            )}

            {order.estadoActual === "REALIZANDO COTIZACIÓN" && (
              <Button
                type="button"
                onClick={() => setActiveTab("COTIZADOR")}
                className="h-10 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold uppercase tracking-wider"
              >
                <Receipt className="w-4 h-4 mr-1.5" aria-hidden="true" />
                Completar cotización
              </Button>
            )}

            {order.estadoActual === "COTIZACIÓN ACEPTADA" && (
              <Button
                type="button"
                disabled={busyAction !== null}
                onClick={() =>
                  patchOrder(
                    "REPARAR",
                    { nuevoEstado: "REPARANDO" },
                    "Reparación iniciada",
                    "El cliente fue notificado del inicio de intervención en laboratorio."
                  )
                }
                className="h-10 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-semibold uppercase tracking-wider"
              >
                <Wrench className="w-4 h-4 mr-1.5" aria-hidden="true" />
                Iniciar reparación ahora
              </Button>
            )}

            {order.estadoActual === "REPARANDO" && (
              <Button
                type="button"
                onClick={() => setActiveTab("ENTREGA")}
                className="h-10 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold uppercase tracking-wider"
              >
                <CheckCircle2 className="w-4 h-4 mr-1.5" aria-hidden="true" />
                Ir a entrega QA y cierre
              </Button>
            )}
          </div>
        </div>
      </section>

      {/* Navegación por pestañas del expediente */}
      <div
        role="tablist"
        aria-label="Secciones del expediente técnico"
        className="flex flex-wrap items-center gap-1.5 rounded-xl bg-muted/70 p-1 w-fit"
      >
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isSelected = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              id={`exp-tab-${tab.id}`}
              role="tab"
              type="button"
              aria-selected={isSelected}
              aria-controls="exp-panel"
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                "h-10 px-3.5 rounded-lg text-xs font-semibold transition-all cursor-pointer inline-flex items-center gap-1.5",
                isSelected
                  ? "bg-card text-foreground shadow-2xs border border-border"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <Icon className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{tab.label}</span>
              {tab.badge && (
                <span className="rounded-md bg-primary/12 px-1.5 py-0.5 font-mono text-[10px] font-bold text-primary tabular-nums">
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Panel de Contenido */}
      <div id="exp-panel" role="tabpanel" aria-labelledby={`exp-tab-${activeTab}`}>
        {activeTab === "RESUMEN" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Columna izquierda: falla, ubicación, checklist */}
            <div className="lg:col-span-6 space-y-5">
              <div className="rounded-2xl border border-amber-500/25 bg-amber-500/5 p-5 space-y-2">
                <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-400 flex items-center gap-1.5">
                  <AlertCircle className="w-4 h-4" aria-hidden="true" />
                  Falla reportada por el cliente
                </p>
                <p className="text-sm font-medium text-foreground leading-relaxed">
                  &ldquo;{order.problemaReportado}&rdquo;
                </p>
                {order.diagnosticoTecnico && (
                  <div className="pt-3 mt-2 border-t border-amber-500/20">
                    <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-primary">
                      Diagnóstico técnico registrado
                    </p>
                    <p className="text-xs text-foreground/90 mt-1 leading-relaxed">
                      {order.diagnosticoTecnico}
                    </p>
                  </div>
                )}
              </div>

              <div className="rounded-2xl border border-border bg-card p-5 space-y-3">
                <h2 className="text-sm font-bold text-foreground flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-primary" aria-hidden="true" />
                  Logística y ubicación
                </h2>
                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="rounded-xl border border-border bg-muted/35 p-3">
                    <dt className="font-mono text-[10px] uppercase text-muted-foreground">
                      Modalidad
                    </dt>
                    <dd className="font-semibold text-foreground mt-0.5">{modMeta.label}</dd>
                  </div>
                  <div className="rounded-xl border border-border bg-muted/35 p-3">
                    <dt className="font-mono text-[10px] uppercase text-muted-foreground">
                      ETA / Ventana
                    </dt>
                    <dd className="font-semibold text-foreground mt-0.5">
                      {order.etaEstimada ||
                        (order.citaFecha ? `${order.citaFecha} · ${order.citaHora || ""}` : "Por definir en diagnóstico")}
                    </dd>
                  </div>
                  <div className="sm:col-span-2 rounded-xl border border-border bg-muted/35 p-3">
                    <dt className="font-mono text-[10px] uppercase text-muted-foreground">
                      Dirección registrada
                    </dt>
                    <dd className="font-medium text-foreground mt-0.5">{order.direccionTexto}</dd>
                  </div>
                </dl>
              </div>

              {/* Checklist de Recepción verificable */}
              <div className="rounded-2xl border border-border bg-card p-5 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-sm font-bold text-foreground flex items-center gap-2">
                    <ClipboardCheck className="w-4 h-4 text-primary" aria-hidden="true" />
                    Checklist de recepción del equipo
                  </h2>
                  <span className="font-mono text-[10px] uppercase text-muted-foreground">
                    Verificación física
                  </span>
                </div>

                <div className="space-y-2">
                  <label
                    htmlFor="checklist-estado-fisico"
                    className="text-xs font-semibold text-muted-foreground"
                  >
                    Condición estética y notas de ingreso
                  </label>
                  <textarea
                    id="checklist-estado-fisico"
                    rows={2}
                    disabled={isClosed}
                    value={estadoFisico}
                    onChange={(e) => setEstadoFisico(e.target.value)}
                    placeholder="Ej. Carcasa sin golpes, pantalla intacta, tornillos completos..."
                    className="w-full rounded-xl border border-input bg-background px-3 py-2 text-xs text-foreground outline-none focus:border-primary resize-none"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {[
                    {
                      id: "chk-cargador",
                      label: "Incluye cargador",
                      checked: incluyeCargador,
                      toggle: () => setIncluyeCargador((v) => !v),
                    },
                    {
                      id: "chk-funda",
                      label: "Incluye funda / caja",
                      checked: incluyeFunda,
                      toggle: () => setIncluyeFunda((v) => !v),
                    },
                    {
                      id: "chk-respaldo",
                      label: "Respaldo confirmado",
                      checked: respaldoConfirmado,
                      toggle: () => setRespaldoConfirmado((v) => !v),
                    },
                  ].map((item) => (
                    <label
                      key={item.id}
                      htmlFor={item.id}
                      className={cn(
                        "flex items-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-medium cursor-pointer transition-colors",
                        item.checked
                          ? "border-primary/40 bg-primary/8 text-foreground"
                          : "border-border bg-muted/30 text-muted-foreground"
                      )}
                    >
                      <input
                        id={item.id}
                        type="checkbox"
                        disabled={isClosed}
                        checked={item.checked}
                        onChange={item.toggle}
                        className="accent-primary size-4"
                      />
                      <span>{item.label}</span>
                    </label>
                  ))}
                </div>

                {!isClosed && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={busyAction !== null}
                    onClick={() =>
                      patchOrder(
                        "CHECKLIST",
                        {
                          action: "ACTUALIZAR_CHECKLIST",
                          estado_fisico: estadoFisico,
                          incluye_cargador: incluyeCargador,
                          incluye_funda: incluyeFunda,
                          respaldo_confirmado: respaldoConfirmado,
                        },
                        "Checklist actualizado",
                        "Los accesorios y condición física quedaron guardados en el expediente."
                      )
                    }
                    className="h-10 rounded-xl text-xs font-semibold"
                  >
                    {busyAction === "CHECKLIST" ? (
                      <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <CheckCircle2 className="w-3.5 h-3.5 mr-1.5 text-primary" aria-hidden="true" />
                    )}
                    Guardar verificación de recepción
                  </Button>
                )}
              </div>
            </div>

            {/* Columna derecha: Evidencias fotográficas + Before/After + Subida */}
            <div className="lg:col-span-6 space-y-5">
              {beforePhoto && afterPhoto && (
                <div className="rounded-2xl border border-border bg-card p-5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-sm font-bold text-foreground flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-primary" aria-hidden="true" />
                      Comparador Antes / Después (visible al cliente)
                    </h2>
                    <Badge variant="outline" className="font-mono text-[10px] uppercase text-emerald-600 border-emerald-500/30">
                      Activo en portal cliente
                    </Badge>
                  </div>
                  <BeforeAfterCard
                    beforeSrc={beforePhoto.url}
                    afterSrc={afterPhoto.url}
                    beforeLabel="Diagnóstico"
                    afterLabel="Entrega QA"
                    caption="Desliza para auditar la evidencia fotográfica que visualiza el cliente."
                    autoDemo={false}
                  />
                </div>
              )}

              <div className="rounded-2xl border border-border bg-card p-5 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-sm font-bold text-foreground flex items-center gap-2">
                    <Camera className="w-4 h-4 text-primary" aria-hidden="true" />
                    Galería de evidencias ({order.evidencias.length})
                  </h2>
                </div>

                {order.evidencias.length === 0 ? (
                  <p className="text-xs text-muted-foreground rounded-xl border border-dashed border-border p-5 text-center">
                    Aún no hay fotografías en esta orden. Sube evidencias del diagnóstico o entrega abajo.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {order.evidencias.map((ev, idx) => (
                      <div
                        key={`${ev.url}-${idx}`}
                        className="rounded-xl border border-border overflow-hidden bg-muted/25 flex flex-col"
                      >
                        <div className="relative h-36 bg-slate-950">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={ev.url}
                            alt={ev.caption}
                            className="w-full h-full object-cover"
                          />
                          <span
                            className={cn(
                              "absolute top-2 left-2 rounded-md px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-white backdrop-blur-xs",
                              ev.etapa === "CLIENTE"
                                ? "bg-amber-600/90"
                                : ev.etapa === "DESPUES"
                                  ? "bg-emerald-600/90"
                                  : "bg-primary/90"
                            )}
                          >
                            {ev.etapa === "CLIENTE"
                              ? "Foto Cliente"
                              : ev.etapa === "DESPUES"
                                ? "Entrega QA"
                                : "Diagnóstico"}
                          </span>
                          {!isClosed && ev.etapa !== "CLIENTE" && (
                            <button
                              type="button"
                              aria-label="Eliminar fotografía"
                              onClick={() =>
                                patchOrder(
                                  "DEL_EVIDENCIA",
                                  { action: "AGREGAR_EVIDENCIA", eliminar_url: ev.url },
                                  "Fotografía eliminada"
                                )
                              }
                              className="absolute top-2 right-2 size-7 rounded-lg bg-slate-950/75 text-white hover:bg-destructive flex items-center justify-center cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          )}
                        </div>
                        <p className="p-2.5 text-xs text-muted-foreground">{ev.caption}</p>
                      </div>
                    ))}
                  </div>
                )}

                {!isClosed && (
                  <div className="pt-3 border-t border-border space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-bold text-foreground">
                        Subir nueva evidencia técnica
                      </span>
                      <div className="inline-flex rounded-lg bg-muted p-0.5 text-xs">
                        <button
                          type="button"
                          onClick={() => setUploadStage("DIAGNOSTICO")}
                          className={cn(
                            "px-2.5 py-1 rounded-md font-semibold cursor-pointer transition-colors",
                            uploadStage === "DIAGNOSTICO"
                              ? "bg-card text-foreground shadow-2xs"
                              : "text-muted-foreground"
                          )}
                        >
                          Diagnóstico (Antes)
                        </button>
                        <button
                          type="button"
                          onClick={() => setUploadStage("DESPUES")}
                          className={cn(
                            "px-2.5 py-1 rounded-md font-semibold cursor-pointer transition-colors",
                            uploadStage === "DESPUES"
                              ? "bg-card text-foreground shadow-2xs"
                              : "text-muted-foreground"
                          )}
                        >
                          Entrega QA (Después)
                        </button>
                      </div>
                    </div>

                    <FileDropzone
                      files={pendingEvidencias}
                      onChange={setPendingEvidencias}
                      maxFiles={3}
                      onError={(t, d) => toast.error(t, d)}
                      label={
                        uploadStage === "DESPUES"
                          ? "Fotografías del equipo reparado (Entrega QA)"
                          : "Fotografías de inspección y diagnóstico"
                      }
                    />

                    {pendingEvidencias.length > 0 && (
                      <Button
                        type="button"
                        disabled={busyAction !== null}
                        onClick={handleSaveEvidencias}
                        className="w-full h-10 rounded-xl bg-primary text-primary-foreground text-xs font-semibold uppercase tracking-wider"
                      >
                        {busyAction === "EVIDENCIAS" ? (
                          <Loader2 className="w-4 h-4 mr-1.5 animate-spin" aria-hidden="true" />
                        ) : (
                          <Camera className="w-4 h-4 mr-1.5" aria-hidden="true" />
                        )}
                        Publicar {pendingEvidencias.length}{" "}
                        {pendingEvidencias.length === 1 ? "evidencia" : "evidencias"} en el expediente
                      </Button>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {activeTab === "COTIZADOR" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-8 rounded-2xl border border-border bg-card p-5 md:p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-foreground flex items-center gap-2">
                    <Receipt className="w-4 h-4 text-primary" aria-hidden="true" />
                    {canEditQuote
                      ? order.estadoActual === "ESPERANDO COTIZACIÓN"
                        ? "Editar presupuesto enviado al cliente"
                        : "Constructor de Cotización Desglosada"
                      : "Presupuesto Aprobado y Desglose Oficial"}
                  </h2>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {canEditQuote
                      ? "Detalla refacciones y mano de obra por separado para mayor transparencia y tasa de aprobación."
                      : "Esta cotización ya fue autorizada o cerrada; puedes consultar el desglose facturado."}
                  </p>
                </div>
              </div>

              {canEditQuote ? (
                <form onSubmit={handleSubmitQuote} className="space-y-5">
                  {/* Plantillas rápidas */}
                  <div className="space-y-2">
                    <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Plantillas rápidas de taller
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {QUOTE_PRESETS.map((preset) => (
                        <button
                          key={preset.label}
                          type="button"
                          onClick={() => applyPreset(preset)}
                          className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl border border-border bg-muted/40 hover:bg-primary/10 hover:border-primary/35 hover:text-primary text-xs font-medium text-foreground transition-colors cursor-pointer"
                        >
                          <Sparkles className="w-3 h-3 text-primary" aria-hidden="true" />
                          {preset.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="quote-diagnostico"
                      className="text-xs font-semibold text-foreground"
                    >
                      Diagnóstico técnico completo *
                    </label>
                    <textarea
                      id="quote-diagnostico"
                      rows={3}
                      required
                      minLength={5}
                      value={diagnosticoDraft}
                      onChange={(e) => setDiagnosticoDraft(e.target.value)}
                      placeholder="Describe las pruebas realizadas, la falla raíz y los componentes a sustituir..."
                      className="w-full rounded-xl border border-input bg-background p-3 text-sm text-foreground outline-none focus:border-primary resize-none"
                    />
                  </div>

                  {/* Selector de refacciones del inventario del taller */}
                  <div className="rounded-xl border border-primary/25 bg-primary/[0.04] p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Package className="w-4 h-4 text-primary" aria-hidden="true" />
                        <div>
                          <p className="text-xs font-bold text-foreground">
                            Seleccionar pieza del inventario del taller
                          </p>
                          <p className="text-[11px] text-muted-foreground">
                            Al elegir una refacción disponible, su costo se suma automáticamente al presupuesto.
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={loadTallerInventario}
                          disabled={loadingInventario}
                          className="h-8 px-2.5 rounded-lg text-[11px] font-semibold"
                        >
                          <RefreshCw
                            className={cn("w-3.5 h-3.5 mr-1", loadingInventario && "animate-spin")}
                            aria-hidden="true"
                          />
                          Actualizar
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setRequestPartOpen((v) => !v)}
                          className="h-8 px-2.5 rounded-lg text-[11px] font-semibold border-amber-500/40 text-amber-700 dark:text-amber-300 hover:bg-amber-500/10"
                        >
                          <AlertTriangle className="w-3.5 h-3.5 mr-1" aria-hidden="true" />
                          {requestPartOpen ? "Cerrar solicitud" : "No está / Solicitar al taller"}
                        </Button>
                      </div>
                    </div>

                    {/* Estado de stock compatible para este equipo */}
                    {compatibleEnStock.length > 0 ? (
                      <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/5 p-2.5 space-y-2">
                        <p className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5">
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          En inventario para {order.marca} {order.modelo} ({compatibleEnStock.length}{" "}
                          {compatibleEnStock.length === 1 ? "pieza disponible" : "piezas disponibles"}):
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {compatibleEnStock.map((ref) => (
                            <button
                              key={ref.id_refaccion}
                              type="button"
                              onClick={() => addRefaccionObjToQuote(ref)}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/35 bg-background px-2.5 py-1 text-[11px] font-semibold text-foreground hover:border-emerald-500 hover:bg-emerald-500/10 transition-colors cursor-pointer"
                            >
                              <Plus className="w-3 h-3 text-emerald-600" aria-hidden="true" />
                              <span>{ref.nombre}</span>
                              <span className="text-muted-foreground">({ref.stock} u.)</span>
                              <span className="font-mono text-emerald-700 dark:text-emerald-300">
                                ${Number(ref.precio_sugerido || 0).toLocaleString("es-MX")}
                              </span>
                            </button>
                          ))}
                        </div>
                      </div>
                    ) : (
                      <div className="rounded-lg border border-amber-500/30 bg-amber-500/5 px-3 py-2 flex flex-wrap items-center justify-between gap-2">
                        <p className="text-[11px] font-medium text-amber-800 dark:text-amber-300">
                          No hay piezas en stock registradas específicamente para{" "}
                          <strong>
                            {order.marca} {order.modelo}
                          </strong>
                          . Si falta alguna, solicítala al taller antes de cotizar para evitar retrasos.
                        </p>
                        {!requestPartOpen && (
                          <button
                            type="button"
                            onClick={() => {
                              setRequestPartName(`Refacción ${order.marca} ${order.modelo}`);
                              setRequestPartOpen(true);
                            }}
                            className="text-[11px] font-bold text-amber-700 dark:text-amber-300 underline cursor-pointer"
                          >
                            Solicitar ahora
                          </button>
                        )}
                      </div>
                    )}

                    <div className="flex flex-col sm:flex-row gap-2">
                      <select
                        aria-label="Seleccionar refacción del inventario"
                        value={selectedRefId}
                        onChange={(e) => setSelectedRefId(e.target.value)}
                        className="flex-1 h-10 rounded-xl border border-input bg-background px-3 text-xs text-foreground outline-none focus:border-primary"
                      >
                        <option value="">
                          {tallerRefacciones.length === 0
                            ? "Sin refacciones registradas en tu taller aún"
                            : "Elige cualquier refacción del inventario del taller..."}
                        </option>
                        {tallerRefacciones.map((ref) => (
                          <option key={ref.id_refaccion} value={String(ref.id_refaccion)}>
                            {isRefCompatibleWithOrder(ref) ? "[Compatible] " : ""}
                            {ref.nombre} ({ref.sku}) ·{" "}
                            {ref.stock > 0
                              ? `Disponible: ${ref.stock} u.`
                              : "Agotada (0 u.)"}{" "}
                            · ${Number(ref.precio_sugerido || 0).toLocaleString("es-MX")} MXN
                          </option>
                        ))}
                      </select>
                      <Button
                        type="button"
                        onClick={handleAddRefaccionToQuote}
                        disabled={!selectedRefId}
                        className="h-10 rounded-xl px-4 text-xs font-semibold shrink-0"
                      >
                        <Plus className="w-3.5 h-3.5 mr-1" aria-hidden="true" />
                        Agregar pieza
                      </Button>
                    </div>

                    {requestPartOpen && (
                      <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-3 space-y-2.5">
                        <p className="text-[11px] font-semibold text-amber-800 dark:text-amber-300">
                          Solicitar pieza faltante al dueño del taller (llegará directo a su Inventario)
                        </p>
                        <div className="flex flex-col sm:flex-row gap-2">
                          <input
                            type="text"
                            aria-label="Nombre de la pieza solicitada"
                            placeholder="Ej. Pantalla OLED Samsung S24 Ultra Original"
                            value={requestPartName}
                            onChange={(e) => setRequestPartName(e.target.value)}
                            className="flex-1 h-9 rounded-lg border border-input bg-background px-3 text-xs text-foreground outline-none focus:border-primary"
                          />
                          <input
                            type="number"
                            min="1"
                            max="50"
                            aria-label="Cantidad solicitada"
                            value={requestPartQty}
                            onChange={(e) => setRequestPartQty(e.target.value)}
                            className="w-20 h-9 rounded-lg border border-input bg-background px-2.5 text-xs font-mono text-foreground outline-none focus:border-primary"
                          />
                          <Button
                            type="button"
                            size="sm"
                            onClick={handleRequestMissingPart}
                            disabled={requestingPart}
                            className="h-9 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold px-3"
                          >
                            {requestingPart ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                            ) : (
                              "Enviar petición"
                            )}
                          </Button>
                        </div>
                      </div>
                    )}

                    {tallerSolicitudes.filter((s) => s.id_servicio === order.id_service).length > 0 && (
                      <div className="pt-1 space-y-1">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                          Solicitudes de piezas para esta orden
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {tallerSolicitudes
                            .filter((s) => s.id_servicio === order.id_service)
                            .map((s) => (
                              <span
                                key={s.id_solicitud_ref}
                                className={cn(
                                  "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold",
                                  s.estado === "RECIBIDA"
                                    ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                                    : s.estado === "EN_CAMINO"
                                      ? "border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-300"
                                      : "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300"
                                )}
                              >
                                {s.cantidad}× {s.nombre_pieza} ·{" "}
                                {s.estado === "RECIBIDA"
                                  ? "Disponible en almacén"
                                  : s.estado === "EN_CAMINO"
                                    ? "Comprada / En camino"
                                    : "Pendiente en taller"}
                              </span>
                            ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Partidas desglosadas */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-foreground">
                        Partidas del presupuesto (Refacciones vs. Mano de obra)
                      </span>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          setQuoteLines((prev) => [
                            ...prev,
                            {
                              id: `line-${Date.now()}`,
                              concepto: "",
                              tipo: "REFACCION",
                              costo: "",
                            },
                          ])
                        }
                        className="h-9 rounded-xl text-xs font-semibold"
                      >
                        <Plus className="w-3.5 h-3.5 mr-1" aria-hidden="true" />
                        Añadir partida
                      </Button>
                    </div>

                    <div className="space-y-2.5">
                      {quoteLines.map((line, idx) => (
                        <div
                          key={line.id}
                          className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center rounded-xl border border-border bg-muted/25 p-2.5"
                        >
                          <input
                            type="text"
                            aria-label={`Concepto partida ${idx + 1}`}
                            placeholder="Ej. Cable flex eDP OEM / Limpieza térmica"
                            value={line.concepto}
                            onChange={(e) =>
                              setQuoteLines((prev) =>
                                prev.map((l) =>
                                  l.id === line.id ? { ...l, concepto: e.target.value } : l
                                )
                              )
                            }
                            className="sm:col-span-6 h-10 rounded-lg border border-input bg-background px-3 text-xs text-foreground outline-none focus:border-primary"
                          />
                          <select
                            aria-label={`Tipo partida ${idx + 1}`}
                            value={line.tipo}
                            onChange={(e) =>
                              setQuoteLines((prev) =>
                                prev.map((l) =>
                                  l.id === line.id
                                    ? {
                                        ...l,
                                        tipo:
                                          e.target.value === "MANO_OBRA"
                                            ? "MANO_OBRA"
                                            : "REFACCION",
                                      }
                                    : l
                                )
                              )
                            }
                            className="sm:col-span-3 h-10 rounded-lg border border-input bg-background px-2.5 text-xs text-foreground outline-none focus:border-primary"
                          >
                            <option value="REFACCION">Refacción</option>
                            <option value="MANO_OBRA">Mano de obra</option>
                          </select>
                          <div className="sm:col-span-2 relative">
                            <input
                              type="number"
                              min="0"
                              max="200000"
                              step="0.01"
                              aria-label={`Costo partida ${idx + 1}`}
                              placeholder="0.00"
                              value={line.costo}
                              onChange={(e) =>
                                setQuoteLines((prev) =>
                                  prev.map((l) =>
                                    l.id === line.id ? { ...l, costo: e.target.value } : l
                                  )
                                )
                              }
                              className="w-full h-10 rounded-lg border border-input bg-background px-2.5 text-xs font-mono font-semibold tabular-nums text-foreground outline-none focus:border-primary"
                            />
                          </div>
                          <div className="sm:col-span-1 flex justify-end">
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              aria-label={`Eliminar partida ${idx + 1}`}
                              disabled={quoteLines.length <= 1}
                              onClick={() =>
                                setQuoteLines((prev) => prev.filter((l) => l.id !== line.id))
                              }
                              className="size-9 text-muted-foreground hover:text-destructive"
                            >
                              <Trash2 className="w-4 h-4" aria-hidden="true" />
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="quote-eta" className="text-xs font-semibold text-foreground">
                      Tiempo estimado de entrega (ETA) *
                    </label>
                    <input
                      id="quote-eta"
                      type="text"
                      required
                      value={etaDraft}
                      onChange={(e) => setEtaDraft(e.target.value)}
                      placeholder="Ej. Lista en 24 h tras aprobar presupuesto"
                      className="w-full h-11 rounded-xl border border-input bg-background px-3.5 text-sm text-foreground outline-none focus:border-primary"
                    />
                  </div>

                  <FileDropzone
                    files={quotePhotos}
                    onChange={setQuotePhotos}
                    maxFiles={3}
                    onError={(t, d) => toast.error(t, d)}
                    label="Adjuntar fotos del diagnóstico (opcional)"
                  />

                  <Button
                    type="submit"
                    disabled={busyAction !== null}
                    className="w-full h-11 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold uppercase tracking-wider"
                  >
                    {busyAction === "COTIZAR" ? (
                      <>
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" aria-hidden="true" />
                        Guardando y enviando...
                      </>
                    ) : order.estadoActual === "ESPERANDO COTIZACIÓN" ? (
                      <>
                        <Clock className="w-4 h-4 mr-2" aria-hidden="true" />
                        Actualizar y reenviar presupuesto al cliente
                      </>
                    ) : (
                      <>
                        <Receipt className="w-4 h-4 mr-2" aria-hidden="true" />
                        Enviar presupuesto desglosado al cliente
                      </>
                    )}
                  </Button>
                </form>
              ) : (
                <div className="space-y-4">
                  {order.diagnosticoTecnico && (
                    <div className="rounded-xl border border-border bg-muted/35 p-4 text-xs leading-relaxed text-foreground">
                      <p className="font-mono text-[10px] uppercase text-muted-foreground mb-1">
                        Diagnóstico autorizado
                      </p>
                      {order.diagnosticoTecnico}
                    </div>
                  )}
                  <div className="divide-y divide-border rounded-xl border border-border overflow-hidden">
                    {order.cotizacionDesglose.map((item, idx) => (
                      <div
                        key={idx}
                        className="flex items-center justify-between gap-3 px-4 py-3 text-xs bg-card"
                      >
                        <div className="min-w-0">
                          <p className="font-semibold text-foreground">{item.concepto}</p>
                          <span className="font-mono text-[10px] uppercase text-muted-foreground">
                            {item.tipo === "MANO_OBRA" ? "Mano de obra" : "Refacción"}
                          </span>
                        </div>
                        <span className="font-mono font-bold text-foreground tabular-nums shrink-0">
                          ${item.costo.toLocaleString("es-MX", { minimumFractionDigits: 2 })}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Resumen financiero lateral */}
            <aside className="lg:col-span-4 rounded-2xl border border-border bg-card p-5 space-y-4 h-fit">
              <h3 className="text-sm font-bold text-foreground">Resumen del Presupuesto</h3>
              <dl className="space-y-2.5 text-xs">
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">Refacciones</dt>
                  <dd className="font-mono font-semibold tabular-nums text-foreground">
                    $
                    {(canEditQuote
                      ? subtotalRefacciones
                      : order.cotizacionDesglose
                          .filter((i) => i.tipo === "REFACCION")
                          .reduce((a, b) => a + b.costo, 0)
                    ).toLocaleString("es-MX", { minimumFractionDigits: 2 })}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">Mano de obra</dt>
                  <dd className="font-mono font-semibold tabular-nums text-foreground">
                    $
                    {(canEditQuote
                      ? subtotalManoObra
                      : order.cotizacionDesglose
                          .filter(
                            (i) =>
                              i.tipo === "MANO_OBRA" &&
                              !i.concepto.toLowerCase().startsWith("descuento promoción (")
                          )
                          .reduce((a, b) => a + b.costo, 0)
                    ).toLocaleString("es-MX", { minimumFractionDigits: 2 })}
                  </dd>
                </div>
                {(canEditQuote
                  ? promoDescuentoBorrador > 0
                  : order.promoDescuentoPct > 0) && (
                  <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
                    <dt className="font-medium">
                      Promoción ({order.promoDescuentoPct}% OFF)
                    </dt>
                    <dd className="font-mono font-semibold tabular-nums">
                      -$
                      {(canEditQuote
                        ? promoDescuentoBorrador
                        : Math.abs(
                            order.cotizacionDesglose
                              .filter((i) =>
                                i.concepto.toLowerCase().startsWith("descuento promoción (")
                              )
                              .reduce((a, b) => a + b.costo, 0)
                          )
                      ).toLocaleString("es-MX", { minimumFractionDigits: 2 })}
                    </dd>
                  </div>
                )}
                <div className="pt-3 border-t border-border flex justify-between items-baseline">
                  <dt className="font-bold text-foreground">Total cliente</dt>
                  <dd className="font-mono text-lg font-bold text-primary tabular-nums">
                    $
                    {(canEditQuote ? totalBorrador : order.costoTotal).toLocaleString(
                      "es-MX",
                      { minimumFractionDigits: 2 }
                    )}{" "}
                    MXN
                  </dd>
                </div>
              </dl>
              <div className="rounded-xl border border-border bg-muted/35 p-3 text-xs space-y-1">
                <p className="font-mono text-[10px] uppercase text-muted-foreground">
                  Garantía incluida
                </p>
                <p className="font-semibold text-foreground">
                  {order.garantiaDias} días digitales con certificado QR
                </p>
              </div>
            </aside>
          </div>
        )}

        {activeTab === "ENTREGA" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7 rounded-2xl border border-border bg-card p-5 md:p-6 space-y-5">
              <div>
                <h2 className="text-base font-bold text-foreground flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-500" aria-hidden="true" />
                  Protocolo de Entrega QA y Cierre de Orden
                </h2>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Valida el PIN presencial y adjunta evidencia fotográfica final para activar el comparador Antes/Después del cliente.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div
                  className={cn(
                    "rounded-xl border p-4 space-y-2",
                    order.pinVerificado
                      ? "border-emerald-500/35 bg-emerald-500/8"
                      : "border-amber-500/35 bg-amber-500/8"
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-foreground">
                      1. PIN de seguridad del titular
                    </span>
                    {order.pinVerificado ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" aria-hidden="true" />
                    ) : (
                      <AlertCircle className="w-4 h-4 text-amber-600" aria-hidden="true" />
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {order.pinVerificado
                      ? "Identidad confirmada y registrada en trazabilidad."
                      : "Pendiente de validación presencial con el cliente."}
                  </p>
                  {!order.pinVerificado && !isClosed && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => setPinOpen(true)}
                      className="h-9 rounded-lg text-xs font-semibold"
                    >
                      <KeyRound className="w-3.5 h-3.5 mr-1.5" aria-hidden="true" />
                      Validar PIN ahora
                    </Button>
                  )}
                </div>

                <div
                  className={cn(
                    "rounded-xl border p-4 space-y-2",
                    evidenciasDespues.length + qaPhotos.length > 0
                      ? "border-emerald-500/35 bg-emerald-500/8"
                      : "border-border bg-muted/35"
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-foreground">
                      2. Evidencia fotográfica QA
                    </span>
                    <span className="font-mono text-xs font-bold text-primary tabular-nums">
                      {evidenciasDespues.length + qaPhotos.length} fotos
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {evidenciasDespues.length + qaPhotos.length > 0
                      ? "Lista para mostrarse en el slider Antes/Después del cliente."
                      : "Obligatorio: sube al menos 1 foto del equipo funcionando."}
                  </p>
                </div>
              </div>

              {isClosed ? (
                <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 flex items-center gap-3">
                  {order.estadoActual === "CANCELADO" ? (
                    <Ban className="w-5 h-5 text-destructive shrink-0" aria-hidden="true" />
                  ) : (
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" aria-hidden="true" />
                  )}
                  <div className="text-xs">
                    <p className="font-bold text-foreground">
                      Orden cerrada en estado {order.estadoActual}
                    </p>
                    <p className="text-muted-foreground mt-0.5">
                      {order.estadoActual === "CANCELADO"
                        ? "No requiere acciones adicionales."
                        : `Garantía digital activa (${order.garantiaDiasRestantes} días restantes).`}
                    </p>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <FileDropzone
                    files={qaPhotos}
                    onChange={setQaPhotos}
                    maxFiles={3}
                    onError={(t, d) => toast.error(t, d)}
                    label="Fotografías de entrega final (Después de reparar)"
                  />

                  <div className="space-y-1.5">
                    <label htmlFor="nota-qa" className="text-xs font-semibold text-foreground">
                      Notas de control de calidad (QA)
                    </label>
                    <textarea
                      id="nota-qa"
                      rows={2}
                      value={notaQa}
                      onChange={(e) => setNotaQa(e.target.value)}
                      placeholder="Ej. Pruebas de temperatura bajo carga, cámara, micrófono y carga rápida aprobadas."
                      className="w-full rounded-xl border border-input bg-background p-3 text-sm text-foreground outline-none focus:border-primary resize-none"
                    />
                  </div>

                  <Button
                    type="button"
                    disabled={
                      order.estadoActual !== "REPARANDO" ||
                      (!order.pagado && !order.esGarantia) ||
                      !order.pinVerificado ||
                      evidenciasDespues.length + qaPhotos.length === 0 ||
                      busyAction !== null
                    }
                    onClick={() => setConfirmFinalizeOpen(true)}
                    className="w-full h-11 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-semibold uppercase tracking-wider"
                  >
                    <CheckCircle2 className="w-4 h-4 mr-2" aria-hidden="true" />
                    {order.estadoActual !== "REPARANDO"
                      ? `Disponible cuando la orden esté en REPARANDO (actual: ${order.estadoActual})`
                      : !order.pagado && !order.esGarantia
                        ? "Pago pendiente del cliente para entregar"
                        : !order.pinVerificado
                          ? "Valida el PIN del cliente (Paso 1) para entregar"
                          : evidenciasDespues.length + qaPhotos.length === 0
                            ? "Sube al menos 1 foto QA (Paso 2) para entregar"
                            : "Finalizar y entregar servicio (QA)"}
                  </Button>
                </div>
              )}
            </div>

            <aside className="lg:col-span-5 rounded-2xl border border-border bg-card p-5 space-y-4 h-fit">
              <h3 className="text-sm font-bold text-foreground">
                Reseña y verificación del cliente
              </h3>
              {order.resena ? (
                <div className="rounded-xl border border-border bg-muted/35 p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-foreground">
                      {order.cliente.nombreCompleto}
                    </span>
                    <span className="font-mono text-xs font-bold text-amber-500">
                      {"★".repeat(order.resena.estrellas)} ({order.resena.estrellas}.0)
                    </span>
                  </div>
                  <p className="text-xs text-foreground/90 leading-relaxed">
                    &ldquo;{order.resena.comentario}&rdquo;
                  </p>
                </div>
              ) : (
                <p className="text-xs text-muted-foreground">
                  Al concluir la entrega, el cliente podrá calificar tu servicio y descargar su póliza digital de garantía.
                </p>
              )}
            </aside>
          </div>
        )}

        {activeTab === "CHAT" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-8 rounded-2xl border border-border bg-card overflow-hidden h-[580px] flex flex-col">
              <ChatServicio
                idServicio={order.id_service}
                remitenteTipo="TECNICO"
                nombreContraparte={order.cliente.nombreCompleto}
                variant="embedded"
                orderContext={{
                  marca: order.marca,
                  modelo: order.modelo,
                  estadoActual: order.estadoActual,
                  costoTotal: order.costoTotal,
                  diagnosticoTecnico: order.diagnosticoTecnico,
                }}
                onOrderUpdated={pollOrder}
              />
            </div>

            <aside className="lg:col-span-4 rounded-2xl border border-border bg-card p-5 space-y-4 max-h-[580px] overflow-y-auto">
              <h2 className="text-sm font-bold text-foreground">Bitácora de trazabilidad</h2>
              <ol className="space-y-3 border-l-2 border-border pl-4">
                {order.historial.map((h) => (
                  <li key={h.id_historial} className="relative space-y-0.5">
                    <span
                      aria-hidden="true"
                      className="absolute -left-[21px] top-1.5 size-2.5 rounded-full bg-primary ring-4 ring-card"
                    />
                    <p className="font-mono text-[11px] font-bold uppercase text-foreground">
                      {h.estado}
                    </p>
                    {h.detalle && (
                      <p className="text-xs text-muted-foreground leading-relaxed">{h.detalle}</p>
                    )}
                    <p className="font-mono text-[10px] text-muted-foreground tabular-nums">
                      {new Date(h.fechaIso).toLocaleString("es-MX", {
                        day: "2-digit",
                        month: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </p>
                  </li>
                ))}
              </ol>
            </aside>
          </div>
        )}
      </div>

      {/* Modal PIN */}
      <Dialog
        open={pinOpen}
        onOpenChange={(o) => {
          setPinOpen(o);
          if (!o) {
            setPinInput("");
            setPinStatus("idle");
            setPinError("");
          }
        }}
      >
        <DialogContent className="sm:max-w-[380px] rounded-2xl bg-card border-border">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold text-foreground flex items-center gap-2">
              <KeyRound className="w-5 h-5 text-primary" aria-hidden="true" />
              Validar PIN · Orden #{order.id_service}
            </DialogTitle>
            <DialogDescription>
              Solicita a {order.cliente.nombreCompleto} los 4 dígitos de seguridad visibles en su portal.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 pt-2">
            <OtpPinInput
              idPrefix="exp-pin"
              length={4}
              value={pinInput}
              onChange={(val) => {
                setPinInput(val);
                if (pinStatus !== "idle") setPinStatus("idle");
              }}
              status={pinStatus}
              ariaLabel="PIN de seguridad de 4 dígitos del cliente"
            />
            {pinStatus === "error" && (
              <p role="alert" className="text-center text-xs font-semibold text-destructive">
                {pinError || "El PIN ingresado no coincide."}
              </p>
            )}
            <Button
              type="button"
              disabled={pinInput.length < 4 || pinStatus === "success" || busyAction === "PIN"}
              onClick={handleVerifyPin}
              className="w-full h-11 rounded-xl bg-primary text-primary-foreground text-xs font-semibold uppercase tracking-wider"
            >
              {busyAction === "PIN"
                ? "Verificando..."
                : pinStatus === "success"
                  ? "PIN Verificado ✓"
                  : "Confirmar recepción / entrega"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Modal Incidencias de campo */}
      <Dialog open={exceptionOpen} onOpenChange={setExceptionOpen}>
        <DialogContent className="sm:max-w-[440px] rounded-2xl bg-card border-border">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-foreground flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-amber-500" aria-hidden="true" />
              Registrar incidencia en Orden #{order.id_service}
            </DialogTitle>
            <DialogDescription>
              Documenta reagendamientos, ausencias o equipos irreparables con trazabilidad inmediata.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmitException} className="space-y-4 pt-1">
            <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-muted p-1">
              {(
                [
                  { id: "REAGENDAR", label: "Reagendar" },
                  { id: "CLIENTE_AUSENTE", label: "Ausente" },
                  { id: "IRREPARABLE", label: "Irreparable" },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setExceptionType(opt.id)}
                  className={cn(
                    "h-9 rounded-lg text-xs font-semibold cursor-pointer transition-colors",
                    exceptionType === opt.id
                      ? "bg-card text-foreground shadow-2xs"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {exceptionType === "REAGENDAR" && (
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label htmlFor="exc-fecha" className="text-xs font-semibold text-muted-foreground">
                    Nueva fecha
                  </label>
                  <input
                    id="exc-fecha"
                    type="date"
                    required
                    value={rescheduleDate}
                    onChange={(e) => setRescheduleDate(e.target.value)}
                    className="w-full h-10 rounded-xl border border-input bg-background px-3 text-xs text-foreground"
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="exc-hora" className="text-xs font-semibold text-muted-foreground">
                    Nueva hora
                  </label>
                  <input
                    id="exc-hora"
                    type="time"
                    required
                    value={rescheduleTime}
                    onChange={(e) => setRescheduleTime(e.target.value)}
                    className="w-full h-10 rounded-xl border border-input bg-background px-3 text-xs text-foreground"
                  />
                </div>
              </div>
            )}

            <div className="space-y-1.5">
              <label htmlFor="exc-nota" className="text-xs font-semibold text-foreground">
                Motivo detallado *
              </label>
              <textarea
                id="exc-nota"
                rows={3}
                required
                minLength={5}
                value={exceptionNote}
                onChange={(e) => setExceptionNote(e.target.value)}
                placeholder={
                  exceptionType === "IRREPARABLE"
                    ? "Ej. Placa con sulfatación severa en línea principal; no es viable reparación garantizable."
                    : exceptionType === "CLIENTE_AUSENTE"
                      ? "Ej. Se acudió al domicilio en la ventana acordada y se intentó contactar por teléfono."
                      : "Ej. Refacción en tránsito; se acuerda nueva ventana con el titular."
                }
                className="w-full rounded-xl border border-input bg-background p-3 text-xs text-foreground outline-none focus:border-primary resize-none"
              />
            </div>

            <Button
              type="submit"
              disabled={busyAction !== null}
              variant={exceptionType === "IRREPARABLE" ? "destructive" : "default"}
              className="w-full h-11 rounded-xl text-xs font-semibold uppercase tracking-wider"
            >
              {busyAction === "EXCEPCION"
                ? "Registrando..."
                : exceptionType === "IRREPARABLE"
                  ? "Dictaminar irreparable y cancelar orden"
                  : "Registrar incidencia y notificar cliente"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* ConfirmDialog Cierre Final */}
      <ConfirmDialog
        open={confirmFinalizeOpen}
        onOpenChange={setConfirmFinalizeOpen}
        title={`¿Finalizar y entregar la Orden #${order.id_service}?`}
        description={
          !order.pinVerificado
            ? `Aún no has validado el PIN presencial del titular${
                evidenciasDespues.length + qaPhotos.length === 0
                  ? " ni adjuntado fotos QA de entrega"
                  : ""
              }. ¿Deseas cerrar definitivamente la orden y emitir garantía de 90 días?`
            : `Confirmas la entrega QA de ${order.marca} ${order.modelo} a ${order.cliente.nombreCompleto}. Se emitirá la garantía digital de 90 días.`
        }
        confirmLabel="Sí, finalizar y entregar"
        cancelLabel="Revisar antes"
        loading={busyAction === "FINALIZAR"}
        onConfirm={handleFinalizeWithQa}
      />
    </div>
  );
}
