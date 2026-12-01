"use client";

import { useState, useEffect, useMemo, Suspense } from "react";
import dynamic from "next/dynamic";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Cpu,
  Gamepad2,
  Laptop,
  Loader2,
  MapPin,
  Navigation,
  Package,
  Plus,
  Printer,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Star,
  Store,
  Tablet,
  Truck,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { FileDropzone } from "@/components/ui/file-dropzone";
import { useToast } from "@/components/ui/ToastProvider";
import { readClientServicePrefs } from "@/lib/themes";
import { cn } from "@/lib/utils";
import { parseWorkshopHours, validateWorkshopDateTime } from "@/lib/workshop-hours";

interface MapaSelectorProps {
  onLocationSelect: (coords: string, address: string) => void;
  externalCoords?: { lat: number; lng: number } | null;
}

const MapaSelector = dynamic<MapaSelectorProps>(
  () => import("@/components/ui/MapaSelector").then((mod) => mod.default),
  {
    ssr: false,
    loading: () => (
      <div className="h-[280px] bg-muted/40 animate-pulse rounded-xl flex flex-col items-center justify-center text-muted-foreground gap-2">
        <Loader2 className="w-6 h-6 animate-spin text-primary" />
        <span className="font-mono text-xs uppercase tracking-wider">
          Iniciando mapa GPS...
        </span>
      </div>
    ),
  }
);

interface SavedDevice {
  id_equipo: number;
  id_tipo: number;
  tipo_nombre: string;
  marca: string;
  modelo: string;
  numero_serie: string | null;
  codigo_qr: string;
}

interface TallerOption {
  id_taller: number;
  razon_social: string;
  horario?: string;
  tiempo_espera?: string;
  rating_promedio_calculado?: number;
  resenas_count?: number;
  servicio_domicilio?: boolean;
  direcciones?: { calle_numero?: string; coordenadas_gps?: string | null } | null;
}

interface PromoOption {
  id_anuncio: number;
  id_taller: number;
  titulo: string;
  descripcion: string;
  etiqueta_promo: string;
  categoria: string;
  vigencia_hasta: string;
  taller: {
    id_taller: number;
    razon_social: string;
    plan: "FREE" | "PRO" | "PARTNER";
    servicio_domicilio: boolean;
  };
}

function mapAdCategoryToDefaults(categoria: string): {
  tipoId: string;
  presetLabel: string;
} {
  const c = categoria.toLowerCase();
  if (c.includes("pantalla")) {
    return { tipoId: "2", presetLabel: "Pantalla rota o sin imagen" };
  }
  if (c.includes("bater")) {
    return { tipoId: "2", presetLabel: "Batería se descarga rápido" };
  }
  if (c.includes("consola")) {
    return { tipoId: "6", presetLabel: "Sobrecalentamiento / mantenimiento" };
  }
  if (c.includes("manten") || c.includes("laptop")) {
    return { tipoId: "1", presetLabel: "Sobrecalentamiento / mantenimiento" };
  }
  return { tipoId: "1", presetLabel: "Lento / fallo de sistema operativo" };
}

function extractDiscountPercent(etiqueta: string): number {
  const match = etiqueta.match(/(\d{1,2})\s*%/);
  if (!match) return 0;
  const val = parseInt(match[1], 10);
  return val > 0 && val <= 60 ? val : 0;
}

const DEVICE_TYPES = [
  { id: "1", label: "Laptop", icon: Laptop, baseMin: 750, baseMax: 1650 },
  { id: "2", label: "Smartphone", icon: Smartphone, baseMin: 900, baseMax: 2900 },
  { id: "3", label: "Desktop / PC", icon: Cpu, baseMin: 650, baseMax: 1500 },
  { id: "6", label: "Consola", icon: Gamepad2, baseMin: 850, baseMax: 1900 },
  { id: "5", label: "Tablet", icon: Tablet, baseMin: 800, baseMax: 2200 },
  { id: "4", label: "Impresora", icon: Printer, baseMin: 550, baseMax: 1200 },
];

const SYMPTOM_PRESETS = [
  { label: "Pantalla rota o sin imagen", mult: 1.25 },
  { label: "Batería se descarga rápido", mult: 0.75 },
  { label: "Sobrecalentamiento / mantenimiento", mult: 0.65 },
  { label: "No carga / puerto USB-C dañado", mult: 0.9 },
  { label: "No enciende / corto en placa", mult: 1.35 },
  { label: "Lento / fallo de sistema operativo", mult: 0.55 },
];

const MODALIDADES = [
  {
    id: "TALLER" as const,
    label: "Visita en Taller",
    desc: "Diagnóstico inmediato en sucursal (15–30 min)",
    extra: 0,
    icon: Store,
  },
  {
    id: "DOMICILIO" as const,
    label: "Técnico a Domicilio",
    desc: "Un especialista certificado acude a tu ubicación",
    extra: 250,
    icon: Truck,
  },
  {
    id: "ENVIO" as const,
    label: "Recolección Asegurada",
    desc: "Recolección y regreso protegido con guía y QR",
    extra: 180,
    icon: Package,
  },
];

const QUICK_ADDRESSES = [
  {
    label: "Casa · Calle Reforma 450, Villahermosa",
    coords: "17.9869,-92.9303",
  },
  {
    label: "Oficina · Paseo Tabasco 1204, Villahermosa",
    coords: "17.9895,-92.9475",
  },
];

function getNextSevenDays() {
  const days: { iso: string; weekday: string; dayNum: string; month: string; dayOfWeek: number }[] = [];
  const base = new Date();
  for (let i = 0; i < 7; i++) {
    const d = new Date(base.getTime() + i * 86400000);
    const iso = d.toISOString().split("T")[0];
    const weekday =
      i === 0
        ? "Hoy"
        : d.toLocaleDateString("es-MX", { weekday: "short" }).replace(".", "");
    days.push({
      iso,
      weekday,
      dayNum: String(d.getDate()).padStart(2, "0"),
      month: d.toLocaleDateString("es-MX", { month: "short" }).replace(".", ""),
      dayOfWeek: d.getDay(),
    });
  }
  return days;
}

function NuevoServicioContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const toast = useToast();

  const days = useMemo(() => getNextSevenDays(), []);

  const [step, setStep] = useState<1 | 2 | 3>(1);

  // Datos cargados del usuario y red
  const [savedDevices, setSavedDevices] = useState<SavedDevice[]>([]);
  const [deviceMode, setDeviceMode] = useState<"SAVED" | "NEW">("NEW");
  const [savedAddresses, setSavedAddresses] = useState<
    { label: string; coords: string; colonia?: string | null }[]
  >([]);
  const [talleres, setTalleres] = useState<TallerOption[]>([]);

  // Paso 1: Equipo, falla y evidencias
  const [idTipo, setIdTipo] = useState("1");
  const [equipoIdParam, setEquipoIdParam] = useState<string | null>(null);
  const [marca, setMarca] = useState("");
  const [modelo, setModelo] = useState("");
  const [problema, setProblema] = useState("");
  const [selectedPreset, setSelectedPreset] = useState<string | null>(null);
  const [evidencias, setEvidencias] = useState<{ url: string; caption: string }[]>([]);
  const [isGarantia, setIsGarantia] = useState(false);
  const [origenId, setOrigenId] = useState<string | null>(null);
  const [promoApplied, setPromoApplied] = useState<string | null>(null);
  const [selectedAnuncioId, setSelectedAnuncioId] = useState<number | null>(null);
  const [promosDisponibles, setPromosDisponibles] = useState<PromoOption[]>([]);

  // Paso 2: Modalidad, taller, horario y ubicación
  const [modalidad, setModalidad] = useState<"TALLER" | "DOMICILIO" | "ENVIO">("DOMICILIO");
  const [selectedTallerId, setSelectedTallerId] = useState<number>(1);
  const [scheduleCita, setScheduleCita] = useState(true);
  const [citaFecha, setCitaFecha] = useState(days[1]?.iso || days[0].iso);
  const [citaHora, setCitaHora] = useState("11:00");
  const [coords, setCoords] = useState("17.9869,-92.9303");
  const [direccion, setDireccion] = useState("Calle Reforma 450, Villahermosa");
  const [referencia, setReferencia] = useState("");
  const [externalCoords, setExternalCoords] = useState<{ lat: number; lng: number } | null>({
    lat: 17.9869,
    lng: -92.9303,
  });
  const [locationConfirmed, setLocationConfirmed] = useState(false);
  const [gpsLoading, setGpsLoading] = useState(false);

  // Paso 3: Checklist de recepción y consentimiento
  const [estadoFisico, setEstadoFisico] = useState("Sin golpes adicionales; desgaste normal de uso.");
  const [incluyeCargador, setIncluyeCargador] = useState(true);
  const [incluyeFunda, setIncluyeFunda] = useState(false);
  const [respaldoConfirmado, setRespaldoConfirmado] = useState(false);
  const [aceptoTerminos, setAceptoTerminos] = useState(true);
  const [canalContactoPref, setCanalContactoPref] = useState<"WHATSAPP" | "CHAT" | "LLAMADA">("WHATSAPP");
  const [exigirPinPref, setExigirPinPref] = useState(true);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Leer parámetros iniciales de URL (desde Equipos, Talleres, Garantía o Citas)
  useEffect(() => {
    const qMarca = searchParams.get("marca");
    const qModelo = searchParams.get("modelo");
    const qTipo = searchParams.get("tipo");
    const qEquipoId = searchParams.get("equipo_id");
    const qTallerId = searchParams.get("taller_id");
    const qModalidad = searchParams.get("modalidad");
    const qGarantia = searchParams.get("garantia");
    const qOrigen = searchParams.get("origen_id");
    const qPromo = searchParams.get("promo");
    const qAnuncioId = searchParams.get("anuncio_id");
    const qCategoria = searchParams.get("categoria");

    if (qPromo) {
      setPromoApplied(qPromo);
      setProblema((prev) => prev || `Solicitud con promoción: ${qPromo}`);
    }
    if (qAnuncioId) {
      const parsedAd = parseInt(qAnuncioId, 10);
      if (!isNaN(parsedAd)) setSelectedAnuncioId(parsedAd);
    }
    if (qCategoria && !qTipo) {
      const mapped = mapAdCategoryToDefaults(qCategoria);
      setIdTipo(mapped.tipoId);
      setSelectedPreset(mapped.presetLabel);
    }

    if (qMarca) setMarca(qMarca);
    if (qModelo) setModelo(qModelo);
    if (qTipo) setIdTipo(qTipo);
    if (qEquipoId) {
      setEquipoIdParam(qEquipoId);
      setDeviceMode("SAVED");
    }
    if (qTallerId) {
      const parsed = parseInt(qTallerId, 10);
      if (!isNaN(parsed)) setSelectedTallerId(parsed);
    }
    if (qModalidad === "TALLER" || qModalidad === "DOMICILIO" || qModalidad === "ENVIO") {
      setModalidad(qModalidad);
      if (qModalidad === "TALLER") setScheduleCita(true);
    }
    if (qGarantia === "1") {
      setIsGarantia(true);
      if (qOrigen) setOrigenId(qOrigen);
      setProblema((prev) =>
        prev ||
        `Aplicación de Garantía Digital LinkFix${
          qOrigen ? ` sobre orden #${qOrigen}` : ""
        }: persiste la falla reparada previamente.`
      );
    }
  }, [searchParams]);

  // Cargar equipos guardados, direcciones guardadas, talleres y promociones activas en paralelo
  useEffect(() => {
    let active = true;
    Promise.all([
      fetch("/api/equipos", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)),
      fetch("/api/direcciones", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)),
      fetch("/api/talleres", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)),
      fetch("/api/anuncios", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)),
    ])
      .then(([eqData, dirData, talData, adsData]) => {
        if (!active) return;

        const qAnuncioId = searchParams.get("anuncio_id");
        const parsedAdId = qAnuncioId ? parseInt(qAnuncioId, 10) : NaN;
        const activeAds: PromoOption[] = Array.isArray(adsData?.anuncios)
          ? adsData.anuncios
          : [];
        setPromosDisponibles(activeAds);

        const matchedAd = !isNaN(parsedAdId)
          ? activeAds.find((a) => a.id_anuncio === parsedAdId) || null
          : null;

        let targetTipoFromAd: string | null = null;
        if (matchedAd) {
          setSelectedAnuncioId(matchedAd.id_anuncio);
          setPromoApplied(`${matchedAd.etiqueta_promo} · ${matchedAd.titulo}`);
          setSelectedTallerId(matchedAd.id_taller);
          setModalidad("TALLER");
          setScheduleCita(true);

          const mapped = mapAdCategoryToDefaults(matchedAd.categoria);
          targetTipoFromAd = mapped.tipoId;
          setIdTipo(mapped.tipoId);
          setSelectedPreset(mapped.presetLabel);
          setProblema(
            (prev) =>
              prev ||
              `${matchedAd.titulo} (${matchedAd.etiqueta_promo}). ${matchedAd.descripcion}`
          );
        }

        if (eqData?.equipos && Array.isArray(eqData.equipos) && eqData.equipos.length > 0) {
          setSavedDevices(eqData.equipos);
          if (!searchParams.get("marca") && !searchParams.get("equipo_id")) {
            if (targetTipoFromAd) {
              const compatible = eqData.equipos.find(
                (dev: SavedDevice) => String(dev.id_tipo) === targetTipoFromAd
              );
              if (compatible) {
                setDeviceMode("SAVED");
                setEquipoIdParam(String(compatible.id_equipo));
                setIdTipo(String(compatible.id_tipo));
                setMarca(compatible.marca);
                setModelo(compatible.modelo);
              } else {
                setDeviceMode("NEW");
              }
            } else {
              setDeviceMode("SAVED");
            }
          }
        }

        if (dirData?.direcciones && Array.isArray(dirData.direcciones)) {
          const mapped = dirData.direcciones.map(
            (d: { calle_numero: string; colonia?: string | null; coordenadas_gps?: string | null }) => ({
              label: d.calle_numero,
              coords: d.coordenadas_gps || "17.9895,-92.9475",
              colonia: d.colonia || null,
            })
          );
          setSavedAddresses(mapped);
          if (mapped.length > 0) {
            setDireccion(mapped[0].label);
            setCoords(mapped[0].coords);
            if (mapped[0].colonia) setReferencia(mapped[0].colonia);
            const [lat, lng] = mapped[0].coords.split(",").map(Number);
            if (!isNaN(lat) && !isNaN(lng)) setExternalCoords({ lat, lng });
          }
        }

        if (Array.isArray(talData) && talData.length > 0) {
          setTalleres(talData);
          const savedServicePrefs = readClientServicePrefs();
          setCanalContactoPref(savedServicePrefs.canalContacto);
          setExigirPinPref(savedServicePrefs.exigirPinEntrega);

          if (!searchParams.get("taller_id") && !matchedAd) {
            if (
              !searchParams.get("modalidad") &&
              savedServicePrefs.modalidadFavorita
            ) {
              setModalidad(savedServicePrefs.modalidadFavorita);
              if (savedServicePrefs.modalidadFavorita === "TALLER") {
                setScheduleCita(true);
              }
            }
            if (savedServicePrefs.horarioFavorito) {
              setCitaHora(savedServicePrefs.horarioFavorito);
            }
            const preferredWorkshop = savedServicePrefs.tallerFavoritoId
              ? talData.find(
                  (t: TallerOption) =>
                    t.id_taller === savedServicePrefs.tallerFavoritoId
                )
              : null;
            setSelectedTallerId(
              preferredWorkshop ? preferredWorkshop.id_taller : talData[0].id_taller
            );
          }
        }
      })
      .catch(() => {
        // conserva fallbacks locales
      });
    return () => {
      active = false;
    };
  }, [searchParams]);

  const selectedTaller =
    talleres.find((t) => t.id_taller === selectedTallerId) || talleres[0] || null;

  const talleresDisponibles = talleres;

  const modalidadesDisponibles = useMemo(() => {
    if (talleres.length === 0) return MODALIDADES;
    const allowsHome = selectedTaller
      ? selectedTaller.servicio_domicilio !== false
      : talleres.some((t) => t.servicio_domicilio !== false);
    return allowsHome ? MODALIDADES : MODALIDADES.filter((m) => m.id !== "DOMICILIO");
  }, [talleres, selectedTaller]);

  useEffect(() => {
    if (
      talleres.length > 0 &&
      selectedTaller &&
      selectedTaller.servicio_domicilio === false &&
      modalidad === "DOMICILIO"
    ) {
      setModalidad("TALLER");
      setScheduleCita(true);
    }
  }, [talleres.length, selectedTaller, modalidad]);
  const selectedPromoObj =
    promosDisponibles.find((p) => p.id_anuncio === selectedAnuncioId) || null;
  const discountPercent = selectedPromoObj
    ? extractDiscountPercent(selectedPromoObj.etiqueta_promo)
    : promoApplied
      ? extractDiscountPercent(promoApplied)
      : 0;
  const activeType = DEVICE_TYPES.find((d) => d.id === idTipo) || DEVICE_TYPES[0];
  const activeModalidad =
    MODALIDADES.find((m) => m.id === modalidad) || MODALIDADES[0];
  const presetMult =
    SYMPTOM_PRESETS.find((s) => s.label === selectedPreset)?.mult ?? 1;
  const baseMin = isGarantia
    ? 0
    : Math.round((activeType.baseMin * presetMult) / 50) * 50 + activeModalidad.extra;
  const baseMax = isGarantia
    ? 0
    : Math.round((activeType.baseMax * presetMult) / 50) * 50 + activeModalidad.extra;
  const estMin =
    discountPercent > 0
      ? Math.round((baseMin * (1 - discountPercent / 100)) / 10) * 10
      : baseMin;
  const estMax =
    discountPercent > 0
      ? Math.round((baseMax * (1 - discountPercent / 100)) / 10) * 10
      : baseMax;

  const handleSelectPromo = (ad: PromoOption | null) => {
    if (!ad) {
      setSelectedAnuncioId(null);
      setPromoApplied(null);
      return;
    }
    setSelectedAnuncioId(ad.id_anuncio);
    setPromoApplied(`${ad.etiqueta_promo} · ${ad.titulo}`);
    setSelectedTallerId(ad.id_taller);
    if (!ad.taller.servicio_domicilio && modalidad === "DOMICILIO") {
      setModalidad("TALLER");
      setScheduleCita(true);
    }
  };

  const handleSelectSavedDevice = (dev: SavedDevice) => {
    setDeviceMode("SAVED");
    setEquipoIdParam(String(dev.id_equipo));
    setIdTipo(String(dev.id_tipo));
    setMarca(dev.marca);
    setModelo(dev.modelo);
  };

  const handleGetCurrentLocation = () => {
    setError("");
    if (!navigator.geolocation) {
      setError(
        "Tu navegador no soporta geolocalización. Puedes marcar el punto directo en el mapa."
      );
      return;
    }
    setGpsLoading(true);

    const applyPosition = async (pos: GeolocationPosition) => {
      const location = { lat: pos.coords.latitude, lng: pos.coords.longitude };
      setError("");
      setLocationConfirmed(true);
      setExternalCoords(location);
      setCoords(`${location.lat.toFixed(5)},${location.lng.toFixed(5)}`);
      setDireccion(
        `Ubicación GPS (${location.lat.toFixed(4)}, ${location.lng.toFixed(4)})`
      );
      try {
        const res = await fetch(
          `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${location.lat}&lon=${location.lng}`
        );
        if (res.ok) {
          const data = await res.json();
          if (data?.display_name) setDireccion(data.display_name);
        }
      } catch {
        // conserva coordenadas
      } finally {
        setGpsLoading(false);
      }
    };

    navigator.geolocation.getCurrentPosition(
      applyPosition,
      () => {
        setGpsLoading(false);
        setError("No se pudo obtener tu GPS. Puedes marcar el punto directo en el mapa.");
      },
      { enableHighAccuracy: true, timeout: 6000, maximumAge: 30000 }
    );
  };

  const workshopHours = useMemo(
    () => parseWorkshopHours(selectedTaller?.horario),
    [selectedTaller?.horario]
  );

  const timeValidation = useMemo(() => {
    if (!scheduleCita && modalidad !== "TALLER") {
      return { valid: true as const };
    }
    return validateWorkshopDateTime(selectedTaller?.horario, citaHora, citaFecha);
  }, [scheduleCita, modalidad, selectedTaller?.horario, citaHora, citaFecha]);

  const handleSubmit = async () => {
    if (!aceptoTerminos) {
      setError("Confirma la aceptación de los términos de diagnóstico y garantía para continuar.");
      return;
    }
    if ((scheduleCita || modalidad === "TALLER") && !timeValidation.valid) {
      setError(
        timeValidation.reason ||
          `Elige una hora dentro del horario permitido (${workshopHours.openStr} - ${workshopHours.lastAllowedStr} h).`
      );
      return;
    }
    setError("");
    setLoading(true);

    const dirSucursal =
      selectedTaller?.direcciones?.calle_numero || selectedTaller?.razon_social || "Sucursal LinkFix";
    const direccionFinal =
      modalidad === "TALLER"
        ? `Entrega en ${selectedTaller?.razon_social || "taller"} · ${dirSucursal}`
        : referencia
          ? `${direccion} (Ref: ${referencia})`
          : direccion;

    try {
      const res = await fetch("/api/servicios", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          marca,
          modelo,
          id_tipo: idTipo,
          id_equipo: equipoIdParam,
          id_taller: selectedTallerId,
          modalidad,
          cita_fecha: scheduleCita || modalidad === "TALLER" ? citaFecha : null,
          cita_hora: scheduleCita || modalidad === "TALLER" ? citaHora : null,
          problema:
            promoApplied && !problema.includes(promoApplied)
              ? `${problema.trim()} [Promoción aplicada: ${promoApplied}]`
              : problema.trim(),
          coordenadas:
            modalidad === "TALLER"
              ? selectedTaller?.direcciones?.coordenadas_gps || "17.9895,-92.9475"
              : coords,
          direccion_texto: direccionFinal,
          evidencias,
          checklist_recepcion: {
            estado_fisico: estadoFisico.trim() || "Sin observaciones previas",
            incluye_cargador: incluyeCargador,
            incluye_funda: incluyeFunda,
            respaldo_confirmado: respaldoConfirmado,
            acepto_terminos: aceptoTerminos,
          },
          es_garantia: isGarantia,
          id_servicio_origen: origenId ? parseInt(origenId, 10) : null,
        }),
      });

      if (res.ok) {
        const created = await res.json();
        if (selectedAnuncioId) {
          fetch("/api/anuncios", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              action: "REGISTRAR_SOLICITUD",
              id_anuncio: selectedAnuncioId,
            }),
          }).catch(() => {});
        }
        toast.success(
          isGarantia ? "Garantía activada ($0 MXN)" : "Orden registrada con éxito",
          `Folio #${created.id_service} listo con seguimiento en vivo y PIN de seguridad.`
        );
        router.push(`/cliente/servicio/${created.id_service}`);
        router.refresh();
      } else {
        const errData = await res.json().catch(() => ({}));
        setError(errData.error || "No se pudo registrar la solicitud. Verifica los campos.");
      }
    } catch {
      setError("Error de conexión al registrar la solicitud.");
    } finally {
      setLoading(false);
    }
  };

  const canGoStep2 =
    marca.trim().length > 0 && modelo.trim().length > 0 && problema.trim().length > 4;
  const canGoStep3 =
    modalidad === "TALLER"
      ? Boolean(selectedTallerId && citaFecha && citaHora)
      : coords.length > 0 && direccion.trim().length > 0;

  return (
    <div className="space-y-6 pb-10">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-primary">
            {isGarantia ? "Cobertura LinkFix · Reingreso Prioritario" : "Embudo Unificado · Orden y Cita"}
          </p>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-foreground mt-1">
            {isGarantia ? "Aplicar Garantía Digital (90 días)" : "Solicitar Reparación"}
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            {isGarantia
              ? "Genera una orden de garantía sin costo vinculada a tu reparación anterior."
              : "Elige tu equipo, describe o fotografía la falla y decide si prefieres taller, domicilio o recolección."}
          </p>
        </div>
      </div>

      {promoApplied && !isGarantia && (
        <div className="rounded-2xl border border-amber-500/35 bg-amber-500/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <Sparkles className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <p className="text-sm font-bold text-foreground">
                Promoción aplicada: {promoApplied}
              </p>
              <p className="text-xs text-muted-foreground mt-0.5">
                {selectedTaller
                  ? `Sucursal preseleccionada: ${selectedTaller.razon_social}. El beneficio quedará registrado automáticamente en tu orden.`
                  : "El beneficio quedará registrado automáticamente en tu orden al confirmar."}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => handleSelectPromo(null)}
            aria-label="Quitar promoción"
            className="inline-flex items-center gap-1 rounded-lg border border-amber-500/30 bg-card px-2.5 py-1.5 text-[11px] font-semibold text-amber-700 dark:text-amber-400 hover:bg-amber-500/15 cursor-pointer w-fit shrink-0"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
            Quitar
          </button>
        </div>
      )}

      {isGarantia && (
        <div className="rounded-2xl border border-emerald-500/35 bg-emerald-500/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <ShieldCheck className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <p className="text-sm font-bold text-foreground">
                Reingreso cubierto al 100% por Garantía LinkFix
                {origenId ? ` · Orden origen #${origenId}` : ""}
              </p>
              <p className="text-xs text-muted-foreground mt-0.5">
                Diagnóstico y ajuste de garantía con costo $0.00 MXN y atención preferente en menos de 12 h.
              </p>
            </div>
          </div>
          <Badge className="bg-emerald-600 text-white font-mono text-[11px] w-fit">
            COSTO $0 MXN
          </Badge>
        </div>
      )}

      {/* Stepper */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        {[
          { num: 1 as const, label: "1. Equipo, falla y fotos", enabled: true },
          { num: 2 as const, label: "2. Modalidad, taller y horario", enabled: canGoStep2 },
          { num: 3 as const, label: "3. Checklist y confirmación", enabled: canGoStep2 && canGoStep3 },
        ].map((item) => (
          <button
            key={item.num}
            type="button"
            disabled={!item.enabled}
            aria-current={step === item.num ? "step" : undefined}
            onClick={() => {
              setError("");
              if (item.enabled) setStep(item.num);
            }}
            className={cn(
              "rounded-xl border px-4 py-3 text-left transition-all",
              item.enabled ? "cursor-pointer" : "opacity-55 cursor-not-allowed",
              step === item.num
                ? "border-primary bg-primary/8 text-foreground"
                : step > item.num
                  ? "border-emerald-500/30 bg-emerald-500/5 text-foreground"
                  : "border-border bg-card text-muted-foreground"
            )}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold">{item.label}</span>
              {step > item.num && (
                <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" aria-hidden="true" />
              )}
            </div>
          </button>
        ))}
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-xs font-semibold text-destructive flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => setError("")}
            aria-label="Cerrar alerta"
            className="p-1 rounded-lg hover:bg-destructive/15 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Columna principal del Wizard */}
        <div className="lg:col-span-8 rounded-2xl border border-border bg-card p-5 sm:p-6 space-y-6">
          {step === 1 && (
            <>
              {/* Selector de equipos guardados estilo Apple Support */}
              {savedDevices.length > 0 && (
                <div className="space-y-3 pb-5 border-b border-border">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-primary">
                        Tus equipos registrados ({savedDevices.length})
                      </p>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        Elige uno en un clic para conservar su historial QR, o registra un dispositivo nuevo.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setDeviceMode("NEW");
                        setEquipoIdParam(null);
                        setMarca("");
                        setModelo("");
                      }}
                      className={cn(
                        "inline-flex items-center gap-1.5 h-9 px-3 rounded-xl border text-xs font-semibold transition-colors cursor-pointer",
                        deviceMode === "NEW"
                          ? "border-primary bg-primary/10 text-primary"
                          : "border-border bg-background text-muted-foreground hover:text-foreground"
                      )}
                    >
                      <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                      Otro equipo
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                    {savedDevices.map((dev) => {
                      const selected =
                        deviceMode === "SAVED" && equipoIdParam === String(dev.id_equipo);
                      return (
                        <button
                          key={dev.id_equipo}
                          type="button"
                          aria-pressed={selected}
                          onClick={() => handleSelectSavedDevice(dev)}
                          className={cn(
                            "rounded-xl border p-3.5 text-left transition-all cursor-pointer space-y-1",
                            selected
                              ? "border-primary bg-primary/10 ring-2 ring-primary/20"
                              : "border-border bg-background hover:border-primary/40"
                          )}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-[10px] font-semibold uppercase text-primary">
                              {dev.tipo_nombre}
                            </span>
                            {selected && (
                              <CheckCircle2 className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
                            )}
                          </div>
                          <p className="text-sm font-bold text-foreground truncate">
                            {dev.marca} {dev.modelo}
                          </p>
                          <p className="font-mono text-[10px] text-muted-foreground truncate">
                            Serie: {dev.numero_serie || dev.codigo_qr}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Categoría + Marca/Modelo (si es nuevo o quiere ajustar) */}
              <div className="space-y-3">
                <span className="block font-mono text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Categoría del dispositivo
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {DEVICE_TYPES.map((device) => {
                    const Icon = device.icon;
                    const active = idTipo === device.id;
                    return (
                      <button
                        key={device.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setIdTipo(device.id)}
                        className={cn(
                          "flex items-center gap-2.5 rounded-xl border p-3.5 text-left transition-all cursor-pointer",
                          active
                            ? "border-primary bg-primary/10 text-foreground"
                            : "border-border bg-background hover:border-primary/40 text-muted-foreground hover:text-foreground"
                        )}
                      >
                        <Icon
                          className={cn("w-4 h-4 shrink-0", active ? "text-primary" : "")}
                          aria-hidden="true"
                        />
                        <span className="text-xs font-semibold">{device.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label htmlFor="ns-marca" className="text-xs font-semibold text-foreground">
                    Marca *
                  </label>
                  <input
                    id="ns-marca"
                    value={marca}
                    onChange={(e) => {
                      setMarca(e.target.value);
                      if (equipoIdParam) setEquipoIdParam(null);
                    }}
                    placeholder="Ej. Apple, Dell, Samsung"
                    className="w-full h-10 rounded-xl border border-input bg-background px-3.5 text-sm text-foreground outline-none focus:border-primary focus:ring-3 focus:ring-primary/15"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="ns-modelo" className="text-xs font-semibold text-foreground">
                    Modelo *
                  </label>
                  <input
                    id="ns-modelo"
                    value={modelo}
                    onChange={(e) => {
                      setModelo(e.target.value);
                      if (equipoIdParam) setEquipoIdParam(null);
                    }}
                    placeholder="Ej. MacBook Air M2 / S24 Ultra"
                    className="w-full h-10 rounded-xl border border-input bg-background px-3.5 text-sm text-foreground outline-none focus:border-primary focus:ring-3 focus:ring-primary/15"
                  />
                </div>
              </div>

              <div className="space-y-2.5">
                <span className="block text-xs font-semibold text-foreground">
                  Síntomas frecuentes (toca para agregar)
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {SYMPTOM_PRESETS.map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => {
                        setSelectedPreset(preset.label);
                        setProblema((prev) =>
                          prev.includes(preset.label)
                            ? prev
                            : prev
                              ? `${prev}. ${preset.label}`
                              : preset.label
                        );
                      }}
                      className={cn(
                        "px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer",
                        selectedPreset === preset.label
                          ? "border-primary bg-primary/10 text-primary"
                          : "border-border bg-muted/40 text-muted-foreground hover:text-foreground"
                      )}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="ns-problema" className="text-xs font-semibold text-foreground">
                  Descripción detallada de la falla *
                </label>
                <textarea
                  id="ns-problema"
                  value={problema}
                  onChange={(e) => setProblema(e.target.value)}
                  placeholder="Cuéntanos qué ocurrió, si tuvo algún golpe o líquido, o desde cuándo falla..."
                  className="w-full min-h-[100px] rounded-xl border border-input bg-background p-3.5 text-sm text-foreground outline-none focus:border-primary focus:ring-3 focus:ring-primary/15 resize-none"
                />
              </div>

              {/* Subida de fotos del daño con Dropzone 21st.dev */}
              <div className="pt-2 border-t border-border">
                <FileDropzone
                  files={evidencias}
                  onChange={setEvidencias}
                  maxFiles={3}
                  onError={(title, desc) => toast.error(title, desc)}
                />
              </div>

              <div className="flex justify-end">
                <Button
                  type="button"
                  disabled={!canGoStep2}
                  onClick={() => {
                    setError("");
                    setStep(2);
                  }}
                  className="h-10 px-6 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-semibold cursor-pointer"
                >
                  Elegir modalidad y horario
                  <ArrowRight className="w-4 h-4 ml-1.5" aria-hidden="true" />
                </Button>
              </div>
            </>
          )}

          {step === 2 && (
            <>
              {/* Selector de modalidad unificado */}
              <div className="space-y-3">
                <span className="block font-mono text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  ¿Cómo quieres entregar o recibir atención?
                </span>
                <div
                  className={cn(
                    "grid grid-cols-1 gap-2.5",
                    modalidadesDisponibles.length === 2 ? "sm:grid-cols-2" : "sm:grid-cols-3"
                  )}
                >
                  {modalidadesDisponibles.map((mod) => {
                    const Icon = mod.icon;
                    const active = modalidad === mod.id;
                    return (
                      <button
                        key={mod.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => {
                          setModalidad(mod.id);
                          if (mod.id === "TALLER") setScheduleCita(true);
                        }}
                        className={cn(
                          "rounded-xl border p-4 text-left transition-all cursor-pointer space-y-2",
                          active
                            ? "border-primary bg-primary/10 ring-2 ring-primary/15"
                            : "border-border bg-background hover:border-primary/40"
                        )}
                      >
                        <div className="flex items-center justify-between">
                          <div
                            className={cn(
                              "size-9 rounded-lg flex items-center justify-center",
                              active
                                ? "bg-primary text-primary-foreground"
                                : "bg-muted text-muted-foreground"
                            )}
                          >
                            <Icon className="w-4 h-4" aria-hidden="true" />
                          </div>
                          <span className="font-mono text-[11px] font-bold text-primary">
                            {isGarantia || mod.extra === 0 ? "Sin costo" : `+$${mod.extra}`}
                          </span>
                        </div>
                        <div>
                          <p className="text-xs font-bold text-foreground">{mod.label}</p>
                          <p className="text-[11px] text-muted-foreground mt-0.5 leading-snug">
                            {mod.desc}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Selector de Taller Certificado */}
              {talleresDisponibles.length > 0 && (
                <div className="space-y-2.5">
                  <span className="block font-mono text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Centro LinkFix asignado
                    {modalidad === "DOMICILIO" ? " (con cobertura a domicilio)" : ""}
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {talleresDisponibles.map((t) => {
                      const active = t.id_taller === selectedTallerId;
                      const ownsSelectedPromo =
                        selectedPromoObj?.id_taller === t.id_taller;
                      return (
                        <button
                          key={t.id_taller}
                          type="button"
                          aria-pressed={active}
                          onClick={() => {
                            setSelectedTallerId(t.id_taller);
                            if (t.servicio_domicilio === false && modalidad === "DOMICILIO") {
                              setModalidad("TALLER");
                              setScheduleCita(true);
                            }
                            if (selectedPromoObj && selectedPromoObj.id_taller !== t.id_taller) {
                              setSelectedAnuncioId(null);
                              setPromoApplied(null);
                            }
                          }}
                          className={cn(
                            "rounded-xl border p-3.5 text-left transition-all cursor-pointer space-y-1",
                            active
                              ? "border-primary bg-primary/8 ring-2 ring-primary/15"
                              : "border-border bg-background hover:border-primary/40"
                          )}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-foreground truncate">
                              {t.razon_social}
                            </span>
                            <span className="inline-flex items-center gap-0.5 font-mono text-[11px] font-semibold text-amber-600 dark:text-amber-400 shrink-0">
                              <Star
                                className={cn(
                                  "w-3 h-3",
                                  (t.rating_promedio_calculado ?? 0) > 0
                                    ? "fill-amber-400 text-amber-400"
                                    : "text-muted-foreground"
                                )}
                                aria-hidden="true"
                              />
                              {(t.rating_promedio_calculado ?? 0) > 0
                                ? `${t.rating_promedio_calculado!.toFixed(1)}${t.resenas_count ? ` (${t.resenas_count})` : ""}`
                                : "Sin calificaciones"}
                            </span>
                          </div>
                          <p className="text-[11px] text-muted-foreground truncate">
                            {t.direcciones?.calle_numero || "Villahermosa, Tabasco"}
                          </p>
                          <div className="flex flex-wrap items-center justify-between gap-1.5 pt-0.5">
                            <p className="font-mono text-[10px] text-primary">
                              {t.servicio_domicilio !== false ? "Domicilio y taller" : "Solo en taller"} · Espera {t.tiempo_espera || "15 min"}
                            </p>
                            {ownsSelectedPromo && (
                              <span className="inline-flex items-center gap-1 rounded-md bg-amber-500/15 px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase text-amber-700 dark:text-amber-400">
                                <Sparkles className="w-2.5 h-2.5" aria-hidden="true" />
                                Con promoción
                              </span>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Selector de Promoción / Publicidad activa */}
              {!isGarantia && promosDisponibles.length > 0 && (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="block font-mono text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Promoción o publicidad aplicada
                    </span>
                    {selectedAnuncioId && (
                      <button
                        type="button"
                        onClick={() => handleSelectPromo(null)}
                        className="text-[11px] font-semibold text-muted-foreground hover:text-foreground cursor-pointer"
                      >
                        Quitar promoción
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {promosDisponibles.map((ad) => {
                      const isSelected = selectedAnuncioId === ad.id_anuncio;
                      return (
                        <button
                          key={ad.id_anuncio}
                          type="button"
                          aria-pressed={isSelected}
                          onClick={() => handleSelectPromo(isSelected ? null : ad)}
                          className={cn(
                            "rounded-xl border p-3.5 text-left transition-all cursor-pointer space-y-1.5",
                            isSelected
                              ? "border-amber-500 bg-amber-500/10 ring-2 ring-amber-500/20"
                              : "border-border bg-background hover:border-amber-500/40"
                          )}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="rounded-md bg-amber-500 text-slate-950 px-2 py-0.5 font-mono text-[10px] font-extrabold uppercase tracking-wider">
                              {ad.etiqueta_promo}
                            </span>
                            {isSelected ? (
                              <span className="inline-flex items-center gap-1 font-mono text-[10px] font-bold text-amber-700 dark:text-amber-400">
                                <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                                Seleccionada
                              </span>
                            ) : (
                              <span className="font-mono text-[10px] text-muted-foreground">
                                {ad.categoria}
                              </span>
                            )}
                          </div>
                          <p className="text-xs font-bold text-foreground line-clamp-1">
                            {ad.titulo}
                          </p>
                          <p className="text-[11px] text-muted-foreground truncate">
                            {ad.taller.razon_social}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Selector de fecha y hora (Cita integrada en la orden) */}
              <div className="rounded-xl border border-border bg-muted/30 p-4 space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Calendar className="w-4 h-4 text-primary" aria-hidden="true" />
                    <span className="text-xs font-bold text-foreground">
                      {modalidad === "TALLER"
                        ? "Reserva fecha y hora de tu visita en sucursal"
                        : "Ventana de horario preferida"}
                    </span>
                  </div>
                  {modalidad !== "TALLER" && (
                    <button
                      type="button"
                      onClick={() => setScheduleCita((v) => !v)}
                      className="text-xs font-semibold text-primary hover:underline cursor-pointer"
                    >
                      {scheduleCita ? "Preferir lo antes posible" : "Elegir día y hora"}
                    </button>
                  )}
                </div>

                {(scheduleCita || modalidad === "TALLER") && (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-card/80 px-3 py-2 text-[11px]">
                      <span className="text-muted-foreground">
                        Horario del taller:{" "}
                        <strong className="text-foreground">
                          {selectedTaller?.horario || "Lun-Sáb 09:00 - 19:00"}
                        </strong>
                      </span>
                      <span className="font-mono font-semibold text-primary">
                        Recepción hasta las {workshopHours.lastAllowedStr} h (cierre {workshopHours.closeStr} h)
                      </span>
                    </div>

                    <div className="flex sm:grid sm:grid-cols-7 gap-2 overflow-x-auto pb-1">
                      {days.map((d) => {
                        const selected = citaFecha === d.iso;
                        const isClosedDay = !workshopHours.openDays.includes(d.dayOfWeek);
                        return (
                          <button
                            key={d.iso}
                            type="button"
                            disabled={isClosedDay}
                            aria-pressed={selected}
                            onClick={() => setCitaFecha(d.iso)}
                            className={cn(
                              "min-w-[60px] shrink-0 rounded-xl border py-2.5 px-2 text-center transition-all",
                              isClosedDay
                                ? "border-border/50 bg-muted/40 text-muted-foreground/40 cursor-not-allowed line-through"
                                : selected
                                  ? "border-primary bg-primary text-primary-foreground cursor-pointer"
                                  : "border-border bg-card text-foreground hover:border-primary/50 cursor-pointer"
                            )}
                          >
                            <span className="block text-[11px] uppercase opacity-80">
                              {d.weekday}
                            </span>
                            <span className="block text-base font-bold tabular-nums leading-tight mt-0.5">
                              {d.dayNum}
                            </span>
                            <span className="block text-[10px] opacity-80">{d.month}</span>
                          </button>
                        );
                      })}
                    </div>

                    <div className="space-y-2.5">
                      <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                        {workshopHours.suggestedSlots.map((slot) => {
                          const active = citaHora === slot;
                          return (
                            <button
                              key={slot}
                              type="button"
                              aria-pressed={active}
                              onClick={() => setCitaHora(slot)}
                              className={cn(
                                "h-10 rounded-xl border font-mono text-xs font-semibold transition-colors cursor-pointer flex items-center justify-center gap-1",
                                active
                                  ? "border-primary bg-primary/12 text-primary"
                                  : "border-border bg-card text-foreground hover:border-primary/40"
                              )}
                            >
                              <Clock className="w-3 h-3" aria-hidden="true" />
                              {slot}
                            </button>
                          );
                        })}
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card px-3.5 py-2.5">
                        <label
                          htmlFor="custom-cita-hora"
                          className="text-xs font-semibold text-foreground"
                        >
                          O elige la hora exacta que prefieras ({workshopHours.openStr} – {workshopHours.lastAllowedStr} h):
                        </label>
                        <input
                          id="custom-cita-hora"
                          type="time"
                          min={workshopHours.openStr}
                          max={workshopHours.lastAllowedStr}
                          value={citaHora}
                          onChange={(e) => setCitaHora(e.target.value)}
                          className="h-9 rounded-lg border border-input bg-background px-3 font-mono text-xs font-semibold text-foreground outline-none focus:border-primary"
                        />
                      </div>

                      {!timeValidation.valid && timeValidation.reason && (
                        <p className="text-xs font-semibold text-destructive flex items-center gap-1.5">
                          <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          {timeValidation.reason}
                        </p>
                      )}
                    </div>
                  </>
                )}
              </div>

              {/* Ubicación GPS solo cuando es DOMICILIO o ENVIO */}
              {modalidad !== "TALLER" && (
                <div className="space-y-4 pt-2 border-t border-border">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="text-sm font-bold text-foreground">
                        Dirección de visita / recolección
                      </h2>
                      <p className="text-xs text-muted-foreground">
                        Elige una dirección guardada, usa tu GPS o fija el pin en el mapa.
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={gpsLoading}
                      onClick={handleGetCurrentLocation}
                      className="rounded-xl h-9 text-xs font-semibold cursor-pointer"
                    >
                      {gpsLoading ? (
                        <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                      ) : (
                        <Navigation className="w-3.5 h-3.5 mr-1.5 text-primary" aria-hidden="true" />
                      )}
                      Usar mi GPS
                    </Button>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {(savedAddresses.length > 0 ? savedAddresses : QUICK_ADDRESSES).map((preset) => {
                      const isSelected = coords === preset.coords && direccion === preset.label;
                      return (
                        <button
                          key={preset.label}
                          type="button"
                          onClick={() => {
                            setError("");
                            setLocationConfirmed(true);
                            setDireccion(preset.label);
                            setCoords(preset.coords);
                            if ("colonia" in preset && typeof preset.colonia === "string" && preset.colonia) {
                              setReferencia(preset.colonia);
                            }
                            const [lat, lng] = preset.coords.split(",").map(Number);
                            if (!isNaN(lat) && !isNaN(lng)) setExternalCoords({ lat, lng });
                          }}
                          className={cn(
                            "inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                            isSelected
                              ? "border-primary bg-primary/10 text-primary"
                              : "border-border bg-muted/50 text-foreground hover:border-primary/50"
                          )}
                        >
                          <MapPin className="w-3.5 h-3.5 text-primary shrink-0" aria-hidden="true" />
                          <span className="truncate max-w-[260px]">{preset.label}</span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="h-[280px] rounded-xl overflow-hidden border border-border">
                    <MapaSelector
                      externalCoords={externalCoords}
                      onLocationSelect={(c, a) => {
                        setError("");
                        setLocationConfirmed(true);
                        setCoords(c);
                        setDireccion(a);
                      }}
                    />
                  </div>

                  {locationConfirmed && !error && (
                    <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2 flex items-center gap-2 text-xs">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden="true" />
                      <span className="font-medium text-emerald-800 dark:text-emerald-300 truncate">
                        Pin GPS fijado ({coords})
                      </span>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label htmlFor="ns-dir" className="text-xs font-semibold text-foreground">
                        Dirección confirmada *
                      </label>
                      <input
                        id="ns-dir"
                        value={direccion}
                        onChange={(e) => {
                          setError("");
                          setDireccion(e.target.value);
                        }}
                        className="w-full h-10 rounded-xl border border-input bg-background px-3.5 text-sm text-foreground outline-none focus:border-primary"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label htmlFor="ns-ref" className="text-xs font-semibold text-foreground">
                        Referencias (opcional)
                      </label>
                      <input
                        id="ns-ref"
                        value={referencia}
                        onChange={(e) => setReferencia(e.target.value)}
                        placeholder="Ej. Portón blanco, timbre 2..."
                        className="w-full h-10 rounded-xl border border-input bg-background px-3.5 text-sm text-foreground outline-none focus:border-primary"
                      />
                    </div>
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setError("");
                    setStep(1);
                  }}
                  className="h-10 px-4 rounded-xl text-xs font-semibold cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4 mr-1.5" aria-hidden="true" />
                  Atrás
                </Button>
                <Button
                  type="button"
                  disabled={!canGoStep3}
                  onClick={() => {
                    setError("");
                    setStep(3);
                  }}
                  className="h-10 px-6 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-semibold cursor-pointer"
                >
                  Continuar a checklist
                  <ArrowRight className="w-4 h-4 ml-1.5" aria-hidden="true" />
                </Button>
              </div>
            </>
          )}

          {step === 3 && (
            <>
              <div className="flex items-start gap-3">
                <div className="size-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                  <ClipboardCheck className="w-5 h-5" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-foreground">
                    Checklist de recepción y consentimiento digital
                  </h2>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Queda registrado en tu expediente para proteger tu equipo desde el primer minuto.
                  </p>
                </div>
              </div>

              <div className="space-y-3 rounded-xl border border-border bg-muted/25 p-4">
                <div className="space-y-1.5">
                  <label htmlFor="ns-estado-fisico" className="text-xs font-semibold text-foreground">
                    Observaciones, detalles de la falla y estado físico del equipo
                  </label>
                  <textarea
                    id="ns-estado-fisico"
                    rows={4}
                    value={estadoFisico}
                    onChange={(e) => setEstadoFisico(e.target.value)}
                    placeholder="Escribe aquí observaciones sobre el estado físico (golpes, rayones), detalles específicos de la falla o cualquier indicación para el técnico..."
                    className="w-full rounded-xl border border-input bg-background p-3.5 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 resize-y leading-relaxed"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                  <label className="flex items-center gap-2.5 rounded-xl border border-border bg-card px-3.5 py-2.5 text-xs font-medium text-foreground cursor-pointer">
                    <input
                      type="checkbox"
                      checked={incluyeCargador}
                      onChange={(e) => setIncluyeCargador(e.target.checked)}
                      className="size-4 accent-primary rounded"
                    />
                    Incluyo cargador / cable de energía
                  </label>
                  <label className="flex items-center gap-2.5 rounded-xl border border-border bg-card px-3.5 py-2.5 text-xs font-medium text-foreground cursor-pointer">
                    <input
                      type="checkbox"
                      checked={incluyeFunda}
                      onChange={(e) => setIncluyeFunda(e.target.checked)}
                      className="size-4 accent-primary rounded"
                    />
                    Incluyo funda, estuche o accesorios
                  </label>
                  <label className="flex items-center gap-2.5 rounded-xl border border-border bg-card px-3.5 py-2.5 text-xs font-medium text-foreground cursor-pointer sm:col-span-2">
                    <input
                      type="checkbox"
                      checked={respaldoConfirmado}
                      onChange={(e) => setRespaldoConfirmado(e.target.checked)}
                      className="size-4 accent-primary rounded"
                    />
                    Confirmo que cuento con respaldo de mi información personal antes de la intervención
                  </label>
                  <label className="flex items-center gap-2.5 rounded-xl border border-primary/35 bg-primary/5 px-3.5 py-2.5 text-xs font-semibold text-foreground cursor-pointer sm:col-span-2">
                    <input
                      type="checkbox"
                      checked={aceptoTerminos}
                      onChange={(e) => setAceptoTerminos(e.target.checked)}
                      className="size-4 accent-primary rounded"
                    />
                    Acepto los términos de diagnóstico transparente y Garantía Digital LinkFix (90 días) *
                  </label>
                </div>
              </div>

              {/* Resumen final */}
              <div className="rounded-xl border border-border bg-muted/40 divide-y divide-border text-sm">
                <div className="p-3.5 flex justify-between gap-4">
                  <span className="text-muted-foreground">Equipo</span>
                  <span className="font-semibold text-foreground text-right">
                    {activeType.label} · {marca} {modelo}
                  </span>
                </div>
                <div className="p-3.5 flex justify-between gap-4">
                  <span className="text-muted-foreground">Modalidad y taller</span>
                  <span className="font-semibold text-foreground text-right">
                    {activeModalidad.label} · {selectedTaller?.razon_social || "LinkFix"}
                  </span>
                </div>
                {promoApplied && !isGarantia && (
                  <div className="p-3.5 flex justify-between gap-4 bg-amber-500/8">
                    <span className="text-amber-700 dark:text-amber-400 font-semibold">
                      Promoción aplicada
                    </span>
                    <span className="font-semibold text-foreground text-right max-w-md">
                      {promoApplied}
                    </span>
                  </div>
                )}
                {(scheduleCita || modalidad === "TALLER") && (
                  <div className="p-3.5 flex justify-between gap-4">
                    <span className="text-muted-foreground">Horario reservado</span>
                    <span className="font-mono text-xs font-semibold text-primary">
                      {citaFecha} · {citaHora} h
                    </span>
                  </div>
                )}
                <div className="p-3.5 flex justify-between gap-4">
                  <span className="text-muted-foreground">Falla reportada</span>
                  <span className="font-medium text-foreground text-right max-w-md">
                    {problema}
                  </span>
                </div>
                <div className="p-3.5 flex justify-between gap-4">
                  <span className="text-muted-foreground">Contacto y entrega</span>
                  <span className="font-medium text-foreground text-right">
                    {canalContactoPref === "WHATSAPP"
                      ? "WhatsApp"
                      : canalContactoPref === "LLAMADA"
                        ? "Llamada"
                        : "Chat LinkFix"}{" "}
                    · {exigirPinPref ? "PIN de seguridad obligatorio" : "Entrega estándar"}
                  </span>
                </div>
                {evidencias.length > 0 && (
                  <div className="p-3.5 flex justify-between gap-4">
                    <span className="text-muted-foreground">Evidencias adjuntas</span>
                    <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                      {evidencias.length} fotografía(s)
                    </span>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setStep(2)}
                  className="h-10 px-4 rounded-xl text-xs font-semibold cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4 mr-1.5" aria-hidden="true" />
                  Editar logística
                </Button>
                <Button
                  type="button"
                  disabled={loading || !aceptoTerminos}
                  onClick={handleSubmit}
                  className="h-11 px-7 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-semibold uppercase tracking-wider cursor-pointer"
                >
                  {loading ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Creando orden...
                    </>
                  ) : (
                    <>
                      {isGarantia ? "Activar orden de garantía" : "Confirmar y crear orden"}
                      <CheckCircle2 className="w-4 h-4 ml-2" aria-hidden="true" />
                    </>
                  )}
                </Button>
              </div>
            </>
          )}
        </div>

        {/* Columna lateral: Estimado instantáneo y garantías */}
        <aside className="lg:col-span-4 space-y-4">
          <div className="rounded-2xl border border-border bg-card p-5 space-y-4">
            <p className="font-mono text-[11px] font-semibold uppercase tracking-widest text-primary">
              {isGarantia ? "Cobertura de Garantía" : "Estimación orientativa"}
            </p>
            <div>
              {isGarantia ? (
                <p className="text-2xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                  $0.00 MXN
                </p>
              ) : (
                <div className="space-y-0.5">
                  {discountPercent > 0 && (
                    <p className="text-xs font-mono text-muted-foreground line-through tabular-nums">
                      ${baseMin.toLocaleString("es-MX")} – ${baseMax.toLocaleString("es-MX")} MXN
                    </p>
                  )}
                  <p className="text-2xl font-bold tabular-nums text-foreground">
                    ${estMin.toLocaleString("es-MX")} – ${estMax.toLocaleString("es-MX")}
                  </p>
                </div>
              )}
              <p className="text-xs text-muted-foreground mt-0.5">
                {isGarantia
                  ? "Reingreso sin costo dentro de tus 90 días de garantía."
                  : `MXN · Incluye modalidad "${activeModalidad.label}"`}
              </p>
              {promoApplied && !isGarantia && (
                <div className="mt-3 rounded-xl border border-amber-500/35 bg-amber-500/10 p-3 space-y-1">
                  <p className="inline-flex items-center gap-1 font-mono text-[10px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400">
                    <Sparkles className="w-3 h-3" aria-hidden="true" />
                    Promoción seleccionada
                    {discountPercent > 0 ? ` (-${discountPercent}%)` : ""}
                  </p>
                  <p className="text-xs font-semibold text-foreground leading-snug">
                    {promoApplied}
                  </p>
                </div>
              )}
            </div>

            <div className="pt-3 border-t border-border space-y-2.5 text-xs text-muted-foreground">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0" aria-hidden="true" />
                <span>Garantía digital de 90 días en refacciones y mano de obra</span>
              </div>
              <div className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
                <span>Desglose de piezas + fotos antes de que autorices un solo peso</span>
              </div>
              <div className="flex items-center gap-2">
                <Calendar className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
                <span>Pase QR, PIN de seguridad y calendario .ics dentro de tu orden</span>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}

export default function NuevoServicioPage() {
  return (
    <Suspense
      fallback={
        <div className="p-10 text-center text-sm text-muted-foreground">
          Cargando solicitud inteligente...
        </div>
      }
    >
      <NuevoServicioContent />
    </Suspense>
  );
}
