"use client";

import { useState, useMemo, useRef, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { QRCodeSVG } from "qrcode.react";
import {
  ArrowRight,
  Calendar,
  Check,
  CheckCircle2,
  Copy,
  Cpu,
  Download,
  ExternalLink,
  Gamepad2,
  Hash,
  History,
  Laptop,
  Pencil,
  Plus,
  Printer,
  QrCode,
  Search,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Store,
  Tablet,
  Trash2,
  Wrench,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import KpiMetricCard from "@/components/dashboard/KpiMetricCard";
import { useToast } from "@/components/ui/ToastProvider";
import {
  buildVerificationPath,
  buildVerificationUrl,
} from "@/lib/qr-links";
import { cn } from "@/lib/utils";

export interface DeviceServiceHistoryEntry {
  id_service: number;
  estado: string;
  problema: string;
  diagnostico: string | null;
  costoTotal: number;
  tallerNombre: string;
  fechaIso: string;
}

export interface ClientDeviceCard {
  id_equipo: number;
  id_tipo: number;
  tipoNombre: string;
  marca: string;
  modelo: string;
  numero_serie: string | null;
  codigo_qr: string;
  descripcion: string | null;
  totalServicios: number;
  ultimoEstado: string | null;
  enTaller: boolean;
  garantiaActiva: boolean;
  diasRestantes: number;
  garantiaVenceIso: string | null;
  ultimoTicketId: number | null;
  historialServicios: DeviceServiceHistoryEntry[];
}

interface EquiposGarantiasClientProps {
  equiposIniciales: ClientDeviceCard[];
  titularNombre: string;
}

const TIPOS_MAP: Record<string, string> = {
  "1": "Laptop",
  "2": "Smartphone",
  "3": "Desktop",
  "4": "Impresora",
  "5": "Tablet",
  "6": "Consola",
};

type DeviceFilter = "ALL" | "WARRANTY" | "ACTIVE" | "Laptop" | "Smartphone" | "Consola";

function getDeviceIcon(tipo: string) {
  const t = tipo.toLowerCase();
  if (t.includes("smart")) return Smartphone;
  if (t.includes("consola")) return Gamepad2;
  if (t.includes("desk")) return Cpu;
  if (t.includes("tablet")) return Tablet;
  return Laptop;
}

export default function EquiposGarantiasClient({
  equiposIniciales,
  titularNombre,
}: EquiposGarantiasClientProps) {
  const router = useRouter();
  const toast = useToast();
  const origin = useSyncExternalStore(
    () => () => {},
    () => window.location.origin,
    () => "http://localhost:3000"
  );

  const [equipos, setEquipos] = useState<ClientDeviceCard[]>(equiposIniciales);
  const [filter, setFilter] = useState<DeviceFilter>("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [lookupInput, setLookupInput] = useState("");
  const [lookupResult, setLookupResult] = useState<{
    found: boolean;
    message: string;
    device?: ClientDeviceCard;
  } | null>(null);

  // Modales: Agregar, Editar, Eliminar, Póliza QR, Historial
  const [openAdd, setOpenAdd] = useState(false);
  const [editDevice, setEditDevice] = useState<ClientDeviceCard | null>(null);
  const [deleteDevice, setDeleteDevice] = useState<ClientDeviceCard | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [policyDevice, setPolicyDevice] = useState<ClientDeviceCard | null>(null);
  const [historyDevice, setHistoryDevice] = useState<ClientDeviceCard | null>(null);
  const [copiedQr, setCopiedQr] = useState(false);
  const qrContainerRef = useRef<HTMLDivElement>(null);

  // Formulario nuevo/editar equipo
  const [marca, setMarca] = useState("");
  const [modelo, setModelo] = useState("");
  const [idTipo, setIdTipo] = useState("1");
  const [serie, setSerie] = useState("");
  const [descripcion, setDescripcion] = useState("");
  const [saving, setSaving] = useState(false);

  const conGarantia = equipos.filter((e) => e.garantiaActiva).length;
  const enTallerCount = equipos.filter((e) => e.enTaller).length;
  const totalReparaciones = equipos.reduce((acc, e) => acc + e.totalServicios, 0);

  const filteredDevices = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return equipos.filter((eq) => {
      if (filter === "WARRANTY" && !eq.garantiaActiva) return false;
      if (filter === "ACTIVE" && !eq.enTaller) return false;
      if (
        (filter === "Laptop" || filter === "Smartphone" || filter === "Consola") &&
        !eq.tipoNombre.toLowerCase().includes(filter.toLowerCase())
      ) {
        return false;
      }
      if (!q) return true;
      return (
        eq.marca.toLowerCase().includes(q) ||
        eq.modelo.toLowerCase().includes(q) ||
        (eq.numero_serie || "").toLowerCase().includes(q) ||
        eq.codigo_qr.toLowerCase().includes(q) ||
        (eq.descripcion || "").toLowerCase().includes(q)
      );
    });
  }, [equipos, filter, searchQuery]);

  const handleCheckWarranty = (e: React.FormEvent) => {
    e.preventDefault();
    const q = lookupInput.trim().toLowerCase().replace(/^#/, "");
    if (!q) return;

    const match = equipos.find(
      (eq) =>
        (eq.numero_serie && eq.numero_serie.toLowerCase() === q) ||
        eq.codigo_qr.toLowerCase() === q ||
        (eq.ultimoTicketId && String(eq.ultimoTicketId) === q) ||
        `${eq.marca} ${eq.modelo}`.toLowerCase().includes(q)
    );

    if (!match) {
      setLookupResult({
        found: false,
        message:
          "No se encontró cobertura registrada para ese número de serie o folio.",
      });
      return;
    }

    setLookupResult({
      found: true,
      device: match,
      message: match.garantiaActiva
        ? `Cobertura vigente: ${match.diasRestantes} días restantes de Garantía Digital LinkFix (refacciones y mano de obra).`
        : "Dispositivo autenticado en tu bóveda sin póliza de reparación vigente actualmente.",
    });
  };

  const resetForm = () => {
    setMarca("");
    setModelo("");
    setIdTipo("1");
    setSerie("");
    setDescripcion("");
  };

  const handleAddDevice = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/equipos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          marca,
          modelo,
          id_tipo: idTipo,
          numero_serie: serie,
          descripcion,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        const nuevo: ClientDeviceCard = {
          id_equipo: data.equipo.id_equipo,
          id_tipo: data.equipo.id_tipo,
          tipoNombre: TIPOS_MAP[idTipo] || "Equipo",
          marca: data.equipo.marca,
          modelo: data.equipo.modelo,
          numero_serie: data.equipo.numero_serie,
          codigo_qr: data.equipo.codigo_qr,
          descripcion: data.equipo.descripcion,
          totalServicios: 0,
          ultimoEstado: null,
          enTaller: false,
          garantiaActiva: false,
          diasRestantes: 0,
          garantiaVenceIso: null,
          ultimoTicketId: null,
          historialServicios: [],
        };
        setEquipos((prev) => [nuevo, ...prev]);
        resetForm();
        setOpenAdd(false);
        toast.success(
          "Dispositivo agregado",
          `${nuevo.marca} ${nuevo.modelo} recibió su pasaporte QR único.`
        );
        router.refresh();
      } else {
        const err = await res.json().catch(() => ({}));
        toast.error("No se pudo registrar", err.error || "Verifica marca y modelo.");
      }
    } catch {
      toast.error("Error de conexión", "No pudimos agregar el dispositivo.");
    } finally {
      setSaving(false);
    }
  };

  const openEditModal = (eq: ClientDeviceCard) => {
    setEditDevice(eq);
    setMarca(eq.marca);
    setModelo(eq.modelo);
    setIdTipo(String(eq.id_tipo));
    setSerie(eq.numero_serie || "");
    setDescripcion(eq.descripcion || "");
  };

  const handleUpdateDevice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editDevice) return;
    setSaving(true);
    try {
      const res = await fetch("/api/equipos", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id_equipo: editDevice.id_equipo,
          marca,
          modelo,
          id_tipo: idTipo,
          numero_serie: serie,
          descripcion,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setEquipos((prev) =>
          prev.map((item) =>
            item.id_equipo === editDevice.id_equipo
              ? {
                  ...item,
                  marca: data.equipo.marca,
                  modelo: data.equipo.modelo,
                  id_tipo: data.equipo.id_tipo,
                  tipoNombre: TIPOS_MAP[String(data.equipo.id_tipo)] || item.tipoNombre,
                  numero_serie: data.equipo.numero_serie,
                  descripcion: data.equipo.descripcion,
                }
              : item
          )
        );
        setEditDevice(null);
        resetForm();
        toast.success("Equipo actualizado", "Los datos de tu dispositivo fueron guardados.");
        router.refresh();
      } else {
        const err = await res.json().catch(() => ({}));
        toast.error("No se pudo actualizar", err.error || "Intenta nuevamente.");
      }
    } catch {
      toast.error("Error de conexión", "No pudimos guardar los cambios.");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteDevice = async () => {
    if (!deleteDevice) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/equipos?id=${deleteDevice.id_equipo}`, {
        method: "DELETE",
      });
      if (res.ok) {
        setEquipos((prev) =>
          prev.filter((item) => item.id_equipo !== deleteDevice.id_equipo)
        );
        setDeleteDevice(null);
        toast.info("Equipo retirado", "Se eliminó de tu bóveda personal.");
        router.refresh();
      } else {
        const err = await res.json().catch(() => ({}));
        toast.error("No se pudo eliminar", err.error || "Verifica que no tenga orden activa.");
      }
    } catch {
      toast.error("Error de conexión", "No pudimos eliminar el equipo.");
    } finally {
      setDeleting(false);
    }
  };

  const handleDownloadQrSvg = (eq: ClientDeviceCard) => {
    const svgEl = qrContainerRef.current?.querySelector("svg");
    if (!svgEl) return;
    const serialized = new XMLSerializer().serializeToString(svgEl);
    const blob = new Blob([serialized], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `etiqueta-qr-${eq.codigo_qr}.svg`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast.success("Etiqueta QR descargada", `Archivo SVG listo para imprimir (${eq.codigo_qr}).`);
  };

  return (
    <div className="space-y-6 pb-10">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-primary">
            Bóveda de Hardware y LinkFix Care
          </p>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-foreground mt-1">
            Mis Equipos y Garantías
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Pasaporte QR de cada dispositivo, historial técnico completo, pólizas digitales y reclamo de garantía en 1 clic.
          </p>
        </div>

        <Dialog
          open={openAdd}
          onOpenChange={(o) => {
            setOpenAdd(o);
            if (!o) resetForm();
          }}
        >
          <DialogTrigger asChild>
            <Button
              size="sm"
              className="rounded-xl h-10 px-4 text-xs font-semibold bg-primary text-primary-foreground hover:bg-primary/90 cursor-pointer w-fit"
            >
              <Plus className="w-4 h-4 mr-1.5" aria-hidden="true" />
              Registrar dispositivo
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-[440px] rounded-2xl bg-card border-border">
            <DialogHeader>
              <DialogTitle className="text-lg font-bold text-foreground">
                Agregar equipo a tu bóveda
              </DialogTitle>
              <DialogDescription>
                Genera su pasaporte QR irrepetible para acelerar futuros diagnósticos y respaldar garantías.
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleAddDevice} className="space-y-4 mt-2">
              <div className="space-y-1.5">
                <label htmlFor="eq-tipo" className="text-xs font-semibold text-foreground">
                  Categoría
                </label>
                <select
                  id="eq-tipo"
                  value={idTipo}
                  onChange={(e) => setIdTipo(e.target.value)}
                  className="w-full h-10 rounded-xl border border-input bg-background px-3 text-sm text-foreground"
                >
                  {Object.entries(TIPOS_MAP).map(([id, label]) => (
                    <option key={id} value={id}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label htmlFor="eq-marca" className="text-xs font-semibold text-foreground">
                    Marca *
                  </label>
                  <input
                    id="eq-marca"
                    required
                    value={marca}
                    onChange={(e) => setMarca(e.target.value)}
                    placeholder="Ej. Lenovo"
                    className="w-full h-10 rounded-xl border border-input bg-background px-3 text-sm text-foreground"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="eq-modelo" className="text-xs font-semibold text-foreground">
                    Modelo *
                  </label>
                  <input
                    id="eq-modelo"
                    required
                    value={modelo}
                    onChange={(e) => setModelo(e.target.value)}
                    placeholder="ThinkPad X1"
                    className="w-full h-10 rounded-xl border border-input bg-background px-3 text-sm text-foreground"
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <label htmlFor="eq-serie" className="text-xs font-semibold text-foreground">
                  Número de Serie / IMEI
                </label>
                <input
                  id="eq-serie"
                  value={serie}
                  onChange={(e) => setSerie(e.target.value)}
                  placeholder="Ej. LN-X1-88920 (si lo dejas vacío generamos uno)"
                  className="w-full h-10 rounded-xl border border-input bg-background px-3 font-mono text-sm uppercase text-foreground"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="eq-desc" className="text-xs font-semibold text-foreground">
                  Alias o notas personales (opcional)
                </label>
                <input
                  id="eq-desc"
                  value={descripcion}
                  onChange={(e) => setDescripcion(e.target.value)}
                  placeholder="Ej. Laptop de oficina · 16GB RAM"
                  className="w-full h-10 rounded-xl border border-input bg-background px-3 text-sm text-foreground"
                />
              </div>
              <Button
                type="submit"
                disabled={saving}
                className="w-full h-10 rounded-xl bg-primary text-primary-foreground text-xs font-semibold cursor-pointer"
              >
                {saving ? "Generando pasaporte QR..." : "Guardar en mi bóveda"}
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiMetricCard
          label="Equipos en bóveda"
          value={String(equipos.length)}
          subtitle="Con pasaporte QR único"
          positive
        />
        <KpiMetricCard
          label="Garantías vigentes"
          value={String(conGarantia)}
          delta="90 días"
          subtitle="Protección activa en refacciones"
          positive
        />
        <KpiMetricCard
          label="En laboratorio ahora"
          value={String(enTallerCount)}
          delta={enTallerCount > 0 ? "En curso" : "En casa"}
          subtitle="Órdenes técnicas abiertas"
          positive={enTallerCount === 0}
        />
        <KpiMetricCard
          label="Servicios registrados"
          value={String(totalReparaciones)}
          subtitle="Expedientes técnicos históricos"
          positive
        />
      </div>

      {/* Verificador de Garantía (estilo Apple Check Coverage) */}
      <section className="rounded-2xl border border-border bg-card p-5 space-y-4 shadow-2xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="size-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-foreground">
                Verificador oficial de cobertura LinkFix Care
              </h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                Consulta cualquier número de serie (ej.{" "}
                <span className="font-mono text-foreground">AP-14P-204</span>) o folio (ej.{" "}
                <span className="font-mono text-foreground">#102</span>).
              </p>
            </div>
          </div>
          <form onSubmit={handleCheckWarranty} className="flex gap-2 w-full md:w-auto">
            <div className="relative flex-1 md:w-64">
              <Search
                className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              />
              <input
                value={lookupInput}
                onChange={(e) => setLookupInput(e.target.value)}
                placeholder="Serie, QR o #Folio..."
                aria-label="Serie, QR o folio para verificar cobertura"
                className="w-full h-9 rounded-xl border border-input bg-background pl-9 pr-3 text-xs text-foreground outline-none focus:border-primary"
              />
            </div>
            <Button
              type="submit"
              size="sm"
              className="h-9 px-4 rounded-xl bg-primary text-primary-foreground text-xs font-semibold cursor-pointer"
            >
              Verificar
            </Button>
          </form>
        </div>

        {lookupResult && (
          <div
            className={cn(
              "rounded-xl border p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs font-medium",
              lookupResult.found && lookupResult.device?.garantiaActiva
                ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                : "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300"
            )}
          >
            <div className="flex items-center gap-2.5">
              {lookupResult.found && lookupResult.device?.garantiaActiva ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <ShieldAlert className="w-4 h-4 shrink-0" />
              )}
              <span>
                {lookupResult.device && (
                  <strong className="mr-1.5">
                    {lookupResult.device.marca} {lookupResult.device.modelo}:
                  </strong>
                )}
                {lookupResult.message}
              </span>
            </div>
            {lookupResult.device?.garantiaActiva && (
              <Button
                asChild
                size="sm"
                className="h-8 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shrink-0"
              >
                <Link
                  href={`/nuevo-servicio?garantia=1&origen_id=${lookupResult.device.ultimoTicketId || ""}&equipo_id=${lookupResult.device.id_equipo}&marca=${encodeURIComponent(lookupResult.device.marca)}&modelo=${encodeURIComponent(lookupResult.device.modelo)}&tipo=${lookupResult.device.id_tipo}`}
                >
                  Aplicar garantía ($0)
                </Link>
              </Button>
            )}
          </div>
        )}
      </section>

      {/* Filtros + Buscador de Bóveda */}
      {equipos.length > 0 && (
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div
            role="tablist"
            aria-label="Filtrar equipos registrados"
            className="flex flex-wrap items-center gap-1.5 rounded-xl bg-muted/70 p-1 w-fit"
          >
            {(
              [
                { id: "ALL", label: "Todos", count: equipos.length },
                { id: "WARRANTY", label: "Con garantía", count: conGarantia },
                { id: "ACTIVE", label: "En taller", count: enTallerCount },
                {
                  id: "Laptop",
                  label: "Laptops",
                  count: equipos.filter((e) => e.tipoNombre.toLowerCase().includes("laptop")).length,
                },
                {
                  id: "Smartphone",
                  label: "Smartphones",
                  count: equipos.filter((e) => e.tipoNombre.toLowerCase().includes("smart")).length,
                },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={filter === tab.id}
                onClick={() => setFilter(tab.id)}
                className={cn(
                  "h-9 sm:h-8 px-3 rounded-lg text-xs font-semibold transition-all cursor-pointer inline-flex items-center gap-1.5",
                  filter === tab.id
                    ? "bg-card text-foreground shadow-2xs border border-border"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                {tab.label}
                <span className="font-mono text-[10px] opacity-75 tabular-nums">
                  {tab.count}
                </span>
              </button>
            ))}
          </div>

          <label className="relative flex items-center w-full lg:w-64">
            <span className="sr-only">Filtrar dispositivos</span>
            <Search
              className="w-4 h-4 text-muted-foreground absolute left-3 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar marca, modelo o serie..."
              className="w-full h-9 rounded-xl border border-input bg-card pl-9 pr-3 text-xs text-foreground outline-none focus:border-primary"
            />
          </label>
        </div>
      )}

      {/* Grid de Pasaportes de Hardware */}
      {equipos.length === 0 ? (
        <div className="rounded-2xl border border-border bg-card py-14 px-6 text-center space-y-3 shadow-2xs">
          <div className="mx-auto size-13 rounded-2xl bg-primary/10 text-primary flex items-center justify-center">
            <Laptop className="w-6 h-6" aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <h2 className="text-base font-bold text-foreground">
              Tu bóveda de dispositivos está vacía
            </h2>
            <p className="text-xs text-muted-foreground max-w-sm mx-auto">
              Registra tus laptops, smartphones o consolas para obtener su pasaporte QR único y rastrear garantías de 90 días.
            </p>
          </div>
          <Button
            type="button"
            onClick={() => setOpenAdd(true)}
            className="h-10 px-5 rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 text-xs font-semibold"
          >
            <Plus className="w-4 h-4 mr-1.5" aria-hidden="true" />
            Registrar mi primer dispositivo
          </Button>
        </div>
      ) : filteredDevices.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-card py-12 px-6 text-center space-y-3">
          <p className="text-sm font-semibold text-foreground">
            Ningún equipo coincide con este filtro
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              setFilter("ALL");
              setSearchQuery("");
            }}
            className="h-9 rounded-xl text-xs font-semibold"
          >
            Mostrar todos los dispositivos
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredDevices.map((eq) => {
            const Icon = getDeviceIcon(eq.tipoNombre);
            const pct = Math.min(100, Math.round((eq.diasRestantes / 90) * 100));

            return (
              <article
                key={eq.id_equipo}
                className="rounded-2xl border border-border bg-card overflow-hidden flex flex-col justify-between shadow-2xs hover:border-primary/45 transition-all"
              >
                {/* Franja superior tipo Pasaporte de Hardware */}
                <div className="p-5 space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={cn(
                          "size-11 rounded-xl flex items-center justify-center shrink-0",
                          eq.garantiaActiva
                            ? "bg-emerald-500/12 text-emerald-600 dark:text-emerald-400"
                            : "bg-primary/10 text-primary"
                        )}
                      >
                        <Icon className="w-5 h-5" aria-hidden="true" />
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-sm font-bold text-foreground truncate">
                          {eq.marca} {eq.modelo}
                        </h3>
                        <p className="text-xs text-muted-foreground truncate">
                          {eq.tipoNombre}
                          {eq.descripcion ? ` · ${eq.descripcion}` : ""}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditModal(eq)}
                        aria-label={`Editar ${eq.marca} ${eq.modelo}`}
                        className="size-8 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted flex items-center justify-center transition-colors cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteDevice(eq)}
                        aria-label={`Eliminar ${eq.marca} ${eq.modelo}`}
                        className="size-8 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 flex items-center justify-center transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  {/* Estado de Salud + Chips técnicos */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge
                      variant="outline"
                      className={cn(
                        "font-mono text-[10px] font-semibold",
                        eq.garantiaActiva
                          ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                          : eq.enTaller
                            ? "border-amber-500/35 bg-amber-500/10 text-amber-700 dark:text-amber-400"
                            : "border-border bg-muted/40 text-muted-foreground"
                      )}
                    >
                      {eq.garantiaActiva
                        ? "● GARANTÍA ACTIVA"
                        : eq.enTaller
                          ? `● ${eq.ultimoEstado}`
                          : "● REGISTRADO"}
                    </Badge>
                    <div className="inline-flex items-center gap-1 rounded-md bg-muted/60 border border-border px-2 py-0.5">
                      <Hash className="w-3 h-3 text-muted-foreground" aria-hidden="true" />
                      <span className="font-mono text-[10px] font-semibold text-foreground">
                        {eq.numero_serie || "SIN SERIE"}
                      </span>
                    </div>
                  </div>

                  {/* Barra de Cobertura / Estado de Mantenimiento */}
                  {eq.garantiaActiva ? (
                    <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/6 p-3 space-y-2">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-semibold text-emerald-800 dark:text-emerald-300 flex items-center gap-1">
                          <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                          LinkFix Care 90 días
                        </span>
                        <span className="font-mono font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                          {eq.diasRestantes} días
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-emerald-500/20 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-emerald-500"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      {eq.garantiaVenceIso && (
                        <p className="text-[10px] text-muted-foreground flex items-center gap-1">
                          <Calendar className="w-3 h-3" aria-hidden="true" />
                          Vigente hasta{" "}
                          {new Date(eq.garantiaVenceIso).toLocaleDateString("es-MX", {
                            day: "2-digit",
                            month: "short",
                            year: "numeric",
                          })}
                        </p>
                      )}
                    </div>
                  ) : (
                    <div className="rounded-xl border border-border bg-muted/30 p-3 flex items-center justify-between gap-2 text-xs">
                      <div className="min-w-0">
                        <p className="font-medium text-foreground truncate">
                          {eq.enTaller
                            ? "Reparación activa en curso"
                            : eq.totalServicios > 0
                              ? "Mantenimiento preventivo sugerido"
                              : "Listo para diagnóstico rápido"}
                        </p>
                        <p className="text-[11px] text-muted-foreground mt-0.5">
                          {eq.totalServicios}{" "}
                          {eq.totalServicios === 1 ? "servicio registrado" : "servicios registrados"}
                        </p>
                      </div>
                      <Sparkles className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
                    </div>
                  )}
                </div>

                {/* Pie de acciones */}
                <div className="px-5 py-3.5 bg-muted/30 border-t border-border flex flex-wrap items-center gap-2">
                  {eq.garantiaActiva ? (
                    <Button
                      asChild
                      size="sm"
                      className="flex-1 h-9 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                    >
                      <Link
                        href={`/nuevo-servicio?garantia=1&origen_id=${eq.ultimoTicketId || ""}&equipo_id=${eq.id_equipo}&marca=${encodeURIComponent(eq.marca)}&modelo=${encodeURIComponent(eq.modelo)}&tipo=${eq.id_tipo}`}
                      >
                        <ShieldCheck className="w-3.5 h-3.5 mr-1.5" aria-hidden="true" />
                        Aplicar garantía
                      </Link>
                    </Button>
                  ) : (
                    <Button
                      asChild
                      size="sm"
                      className="flex-1 h-9 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-semibold"
                    >
                      <Link
                        href={`/nuevo-servicio?marca=${encodeURIComponent(eq.marca)}&modelo=${encodeURIComponent(eq.modelo)}&tipo=${eq.id_tipo}&equipo_id=${eq.id_equipo}`}
                      >
                        <Wrench className="w-3.5 h-3.5 mr-1.5" aria-hidden="true" />
                        Reportar falla
                      </Link>
                    </Button>
                  )}

                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setHistoryDevice(eq)}
                    className="h-9 rounded-xl text-xs font-semibold cursor-pointer px-3"
                  >
                    <History className="w-3.5 h-3.5 mr-1 text-primary" aria-hidden="true" />
                    {eq.totalServicios}
                  </Button>

                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setCopiedQr(false);
                      setPolicyDevice(eq);
                    }}
                    className="h-9 rounded-xl text-xs font-semibold cursor-pointer px-3"
                  >
                    <QrCode className="w-3.5 h-3.5 mr-1 text-primary" aria-hidden="true" />
                    Póliza
                  </Button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Modal Póliza Digital de Garantía / Pasaporte QR (21st.dev Insurance Policy Card aesthetic) */}
      <Dialog open={!!policyDevice} onOpenChange={(o) => !o && setPolicyDevice(null)}>
        <DialogContent className="sm:max-w-[430px] rounded-2xl bg-card border-border">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold text-foreground">
              Póliza Digital y Pasaporte QR
            </DialogTitle>
            <DialogDescription>
              Presenta o descarga esta tarjeta digital para acreditar titularidad y garantía LinkFix.
            </DialogDescription>
          </DialogHeader>
          {policyDevice && (
            <div className="space-y-4 pt-1">
              {/* Tarjeta Premium Tipo Póliza */}
              <div
                style={{
                  background:
                    "linear-gradient(135deg, color-mix(in srgb, var(--primary) 16%, var(--card)), var(--card) 76%)",
                }}
                className="relative overflow-hidden rounded-2xl text-foreground p-5 border border-primary/40 shadow-lg space-y-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <span className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-primary">
                      LINKFIX CARE · PASAPORTE DIGITAL
                    </span>
                    <h3 className="text-lg font-bold mt-1 text-foreground">
                      {policyDevice.marca} {policyDevice.modelo}
                    </h3>
                    <p className="text-xs text-muted-foreground">{titularNombre}</p>
                  </div>
                  <Badge
                    className={cn(
                      "font-mono text-[10px] shrink-0",
                      policyDevice.garantiaActiva
                        ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30"
                        : "bg-primary/15 text-primary border border-primary/25"
                    )}
                  >
                    {policyDevice.garantiaActiva
                      ? `${policyDevice.diasRestantes} DÍAS`
                      : "VERIFICADO"}
                  </Badge>
                </div>

                <div className="flex items-center gap-4 pt-3 border-t border-border/80">
                  <div
                    ref={qrContainerRef}
                    className="p-2.5 rounded-xl bg-white border border-border/60 shrink-0 shadow-sm"
                  >
                    <QRCodeSVG
                      value={buildVerificationUrl(policyDevice.codigo_qr, origin)}
                      size={112}
                      level="M"
                    />
                  </div>
                  <div className="space-y-1.5 min-w-0 text-xs">
                    <div>
                      <span className="block font-mono text-[9.5px] uppercase text-muted-foreground">
                        Código QR único
                      </span>
                      <span className="font-mono text-[11px] font-semibold text-primary break-all">
                        {policyDevice.codigo_qr}
                      </span>
                    </div>
                    <div>
                      <span className="block font-mono text-[9.5px] uppercase text-muted-foreground">
                        No. de serie
                      </span>
                      <span className="font-mono text-xs text-foreground">
                        {policyDevice.numero_serie || "N/A"}
                      </span>
                    </div>
                    <div>
                      <span className="block font-mono text-[9.5px] uppercase text-muted-foreground">
                        Cobertura
                      </span>
                      <span className="text-[11px] text-emerald-700 dark:text-emerald-400 font-medium">
                        {policyDevice.garantiaActiva
                          ? "Refacciones + Mano de obra (90 días)"
                          : "Registro oficial con historial técnico"}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => handleDownloadQrSvg(policyDevice)}
                  className="h-10 rounded-xl text-xs font-semibold cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 mr-1.5 text-primary" aria-hidden="true" />
                  Descargar SVG
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={async () => {
                    await navigator.clipboard.writeText(
                      buildVerificationUrl(policyDevice.codigo_qr, origin)
                    );
                    setCopiedQr(true);
                    toast.success("Enlace copiado", "Listo para compartir.");
                    setTimeout(() => setCopiedQr(false), 2000);
                  }}
                  className="h-10 rounded-xl text-xs font-semibold cursor-pointer"
                >
                  {copiedQr ? (
                    <Check className="w-3.5 h-3.5 mr-1.5 text-emerald-500" aria-hidden="true" />
                  ) : (
                    <Copy className="w-3.5 h-3.5 mr-1.5" aria-hidden="true" />
                  )}
                  {copiedQr ? "Copiado" : "Copiar URL"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => window.print()}
                  className="h-10 rounded-xl text-xs font-semibold cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5 mr-1.5" aria-hidden="true" />
                  Imprimir póliza
                </Button>
                <Button
                  asChild
                  className="h-10 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-semibold"
                >
                  <Link href={buildVerificationPath(policyDevice.codigo_qr)}>
                    <ExternalLink className="w-3.5 h-3.5 mr-1.5" aria-hidden="true" />
                    Abrir ficha
                  </Link>
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Modal Expediente / Historial Técnico del Equipo */}
      <Dialog open={!!historyDevice} onOpenChange={(o) => !o && setHistoryDevice(null)}>
        <DialogContent className="sm:max-w-[520px] rounded-2xl bg-card border-border">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold text-foreground">
              Expediente · {historyDevice?.marca} {historyDevice?.modelo}
            </DialogTitle>
            <DialogDescription>
              Historial completo de diagnósticos, reparaciones y garantías vinculadas a este equipo.
            </DialogDescription>
          </DialogHeader>
          {historyDevice && (
            <div className="space-y-4 pt-1 max-h-[65vh] overflow-y-auto pr-1">
              {historyDevice.historialServicios.length === 0 ? (
                <div className="rounded-xl border border-dashed border-border p-8 text-center space-y-3">
                  <p className="text-sm font-semibold text-foreground">
                    Sin intervenciones técnicas registradas aún
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Cuando reportes una falla o mantenimiento preventivo, todo quedará documentado aquí.
                  </p>
                  <Button asChild size="sm" className="h-9 rounded-xl text-xs font-semibold">
                    <Link
                      href={`/nuevo-servicio?marca=${encodeURIComponent(historyDevice.marca)}&modelo=${encodeURIComponent(historyDevice.modelo)}&tipo=${historyDevice.id_tipo}&equipo_id=${historyDevice.id_equipo}`}
                    >
                      Solicitar primer servicio
                    </Link>
                  </Button>
                </div>
              ) : (
                <div className="space-y-3">
                  {historyDevice.historialServicios.map((s) => (
                    <div
                      key={s.id_service}
                      className="rounded-xl border border-border bg-muted/30 p-4 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs font-bold text-primary">
                          ORDEN #{s.id_service}
                        </span>
                        <Badge variant="outline" className="font-mono text-[10px]">
                          {s.estado}
                        </Badge>
                      </div>
                      <p className="text-xs font-semibold text-foreground">
                        {s.diagnostico || s.problema}
                      </p>
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border/70 text-[11px] text-muted-foreground">
                        <span className="inline-flex items-center gap-1">
                          <Store className="w-3 h-3 text-primary" aria-hidden="true" />
                          {s.tallerNombre} ·{" "}
                          {new Date(s.fechaIso).toLocaleDateString("es-MX", {
                            day: "2-digit",
                            month: "short",
                            year: "numeric",
                          })}
                        </span>
                        <div className="flex items-center gap-2">
                          {s.costoTotal > 0 && (
                            <span className="font-mono font-bold text-foreground">
                              ${s.costoTotal.toLocaleString("es-MX")}
                            </span>
                          )}
                          <Link
                            href={`/cliente/servicio/${s.id_service}`}
                            className="inline-flex items-center gap-0.5 font-semibold text-primary hover:underline"
                          >
                            Ver orden
                            <ArrowRight className="w-3 h-3" aria-hidden="true" />
                          </Link>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Modal Editar Dispositivo */}
      <Dialog
        open={!!editDevice}
        onOpenChange={(o) => {
          if (!o) {
            setEditDevice(null);
            resetForm();
          }
        }}
      >
        <DialogContent className="sm:max-w-[440px] rounded-2xl bg-card border-border">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold text-foreground">
              Editar dispositivo #{editDevice?.id_equipo}
            </DialogTitle>
            <DialogDescription>
              Actualiza el modelo, serie o notas sin cambiar el código QR asignado.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleUpdateDevice} className="space-y-4 mt-1">
            <div className="space-y-1.5">
              <label htmlFor="ed-tipo" className="text-xs font-semibold text-foreground">
                Categoría
              </label>
              <select
                id="ed-tipo"
                value={idTipo}
                onChange={(e) => setIdTipo(e.target.value)}
                className="w-full h-10 rounded-xl border border-input bg-background px-3 text-sm text-foreground"
              >
                {Object.entries(TIPOS_MAP).map(([id, label]) => (
                  <option key={id} value={id}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label htmlFor="ed-marca" className="text-xs font-semibold text-foreground">
                  Marca *
                </label>
                <input
                  id="ed-marca"
                  required
                  value={marca}
                  onChange={(e) => setMarca(e.target.value)}
                  className="w-full h-10 rounded-xl border border-input bg-background px-3 text-sm text-foreground"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="ed-modelo" className="text-xs font-semibold text-foreground">
                  Modelo *
                </label>
                <input
                  id="ed-modelo"
                  required
                  value={modelo}
                  onChange={(e) => setModelo(e.target.value)}
                  className="w-full h-10 rounded-xl border border-input bg-background px-3 text-sm text-foreground"
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="ed-serie" className="text-xs font-semibold text-foreground">
                Número de Serie / IMEI
              </label>
              <input
                id="ed-serie"
                value={serie}
                onChange={(e) => setSerie(e.target.value)}
                className="w-full h-10 rounded-xl border border-input bg-background px-3 font-mono text-sm uppercase text-foreground"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="ed-desc" className="text-xs font-semibold text-foreground">
                Alias / notas
              </label>
              <input
                id="ed-desc"
                value={descripcion}
                onChange={(e) => setDescripcion(e.target.value)}
                className="w-full h-10 rounded-xl border border-input bg-background px-3 text-sm text-foreground"
              />
            </div>
            <Button
              type="submit"
              disabled={saving}
              className="w-full h-10 rounded-xl bg-primary text-primary-foreground text-xs font-semibold cursor-pointer"
            >
              {saving ? "Guardando cambios..." : "Guardar cambios"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!deleteDevice}
        onOpenChange={(o) => !o && setDeleteDevice(null)}
        title={`¿Eliminar ${deleteDevice?.marca} ${deleteDevice?.modelo}?`}
        description="Se quitará de tu bóveda de dispositivos. Si tiene una orden en proceso, deberás esperar a que finalice."
        confirmLabel="Sí, eliminar equipo"
        cancelLabel="Conservar"
        loading={deleting}
        onConfirm={handleDeleteDevice}
      />
    </div>
  );
}
