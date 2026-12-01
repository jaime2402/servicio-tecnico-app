"use client";

import { useState, useMemo, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  BarChart3,
  Crown,
  Eye,
  Loader2,
  Megaphone,
  MousePointerClick,
  PauseCircle,
  PlayCircle,
  Plus,
  Send,
  Sparkles,
  Trash2,
  TrendingUp,
  Wand2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import { FileDropzone, type UploadedPhotoItem } from "@/components/ui/file-dropzone";
import AdShowcaseCard, { type PublicAnuncioItem } from "@/components/ads/AdShowcaseCard";
import { useToast } from "@/components/ui/ToastProvider";
import { cn } from "@/lib/utils";

export interface TallerAdManageItem {
  id_anuncio: number;
  titulo: string;
  descripcion: string;
  etiqueta_promo: string;
  categoria: string;
  imagen_url: string;
  resena_destacada_id: number | null;
  vigencia_hasta: string;
  activo: boolean;
  vistas: number;
  clics: number;
  solicitudes: number;
  creado_en: string;
}

export interface TallerReviewOption {
  id_resena: number;
  estrellas: number;
  comentario: string;
  cliente: string;
  equipo: string;
}

interface TallerAnunciosClientProps {
  taller: {
    id_taller: number;
    razon_social: string;
    rating: number;
    horario: string;
    telefono: string | null;
    servicio_domicilio: boolean;
    direccion: string;
  };
  initialPlan: "FREE" | "PRO" | "PARTNER";
  initialEstado: "ACTIVA" | "CANCELADA" | "VENCIDA";
  initialVisibilidad: boolean;
  initialFechaFin: string | null;
  initialAnuncios: TallerAdManageItem[];
  resenasDisponibles: TallerReviewOption[];
}

const SAMPLE_COVERS = [
  { label: "Laboratorio técnico", url: "/images/nosotros/tecnico_reparando.png" },
  { label: "Entrega satisfactoria", url: "/images/nosotros/cliente_satisfecho.png" },
  { label: "Banner diagnóstico", url: "/images/cliente_banner_v2.png" },
];

const CATEGORIES = [
  "Pantallas",
  "Baterías",
  "Laptops",
  "Consolas",
  "Mantenimiento",
  "General",
] as const;

const AD_TEMPLATES: {
  label: string;
  titulo: string;
  etiqueta: string;
  categoria: (typeof CATEGORIES)[number];
  descripcion: string;
  cover: string;
}[] = [
  {
    label: "Mantenimiento -20%",
    titulo: "Limpieza térmica ESD + pasta Arctic MX-6 con 20% OFF",
    etiqueta: "-20% ESTA SEMANA",
    categoria: "Laptops",
    descripcion:
      "Baja temperaturas hasta 18°C en laptops y MacBooks. Incluye limpieza de ventiladores, prueba de estrés y reporte fotográfico Antes/Después con 90 días de garantía.",
    cover: "/images/nosotros/tecnico_reparando.png",
  },
  {
    label: "Pantalla express",
    titulo: "Cambio de pantalla OLED original en menos de 2 horas",
    etiqueta: "MICA GRATIS",
    categoria: "Pantallas",
    descripcion:
      "Reemplazo certificado con calibración TrueTone y sello hermético en iPhone y Samsung Galaxy. Incluye mica hidrogel sin costo y garantía digital.",
    cover: "/images/cliente_banner_v2.png",
  },
  {
    label: "Diagnóstico $0",
    titulo: "Diagnóstico de tarjeta madre con microscopio SIN COSTO",
    etiqueta: "DIAGNÓSTICO $0",
    categoria: "Consolas",
    descripcion:
      "¿Tu consola o laptop no carga o no da video? Revisión electrónica profesional sin costo al autorizar tu reparación con garantía LinkFix.",
    cover: "/images/nosotros/cliente_satisfecho.png",
  },
];

export default function TallerAnunciosClient({
  taller,
  initialPlan,
  initialVisibilidad,
  initialAnuncios,
  resenasDisponibles,
}: TallerAnunciosClientProps) {
  const router = useRouter();
  const toast = useToast();

  const plan = initialPlan;
  const visibilidadActiva = initialVisibilidad;

  const [anuncios, setAnuncios] = useState<TallerAdManageItem[]>(initialAnuncios);
  const [prevInitialAnuncios, setPrevInitialAnuncios] = useState(initialAnuncios);
  if (initialAnuncios !== prevInitialAnuncios) {
    setPrevInitialAnuncios(initialAnuncios);
    setAnuncios(initialAnuncios);
  }

  useEffect(() => {
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        router.refresh();
      }
    }, 8000);
    const onFocus = () => router.refresh();
    window.addEventListener("focus", onFocus);
    return () => {
      window.clearInterval(id);
      window.removeEventListener("focus", onFocus);
    };
  }, [router]);
  const [deleteTarget, setDeleteTarget] = useState<TallerAdManageItem | null>(null);
  const [busyAdId, setBusyAdId] = useState<number | null>(null);

  // Composer de nuevo anuncio
  const [titulo, setTitulo] = useState("");
  const [etiquetaPromo, setEtiquetaPromo] = useState("-15% ESTE MES");
  const [categoria, setCategoria] = useState<(typeof CATEGORIES)[number]>("Laptops");
  const [descripcion, setDescripcion] = useState("");
  const [diasVigencia, setDiasVigencia] = useState("15");
  const [selectedReviewId, setSelectedReviewId] = useState<string>(
    resenasDisponibles[0] ? String(resenasDisponibles[0].id_resena) : ""
  );
  const [uploadedCover, setUploadedCover] = useState<UploadedPhotoItem[]>([]);
  const [presetCover, setPresetCover] = useState(SAMPLE_COVERS[0].url);
  const [creatingAd, setCreatingAd] = useState(false);

  const coverPreviewUrl = uploadedCover[0]?.url || presetCover;
  const selectedReview =
    resenasDisponibles.find((r) => String(r.id_resena) === selectedReviewId) || null;

  const previewAd: PublicAnuncioItem = useMemo(
    () => ({
      id_anuncio: 0,
      id_taller: taller.id_taller,
      titulo: titulo.trim() || "Ej. Limpieza interna + pasta térmica con 20% de descuento",
      descripcion:
        descripcion.trim() ||
        "Describe qué incluye tu promoción, tiempos de entrega y garantía LinkFix de 90 días para convencer a nuevos clientes.",
      etiqueta_promo: etiquetaPromo.trim().toUpperCase() || "OFERTA ESPECIAL",
      categoria,
      imagen_url: coverPreviewUrl,
      vigencia_hasta: new Date(
        Date.now() + (parseInt(diasVigencia, 10) || 15) * 86400000
      ).toISOString(),
      vistas: 0,
      clics: 0,
      solicitudes: 0,
      creado_en: new Date().toISOString(),
      taller: {
        ...taller,
        plan: visibilidadActiva ? plan : "PRO",
      },
      resenaDestacada: selectedReview,
    }),
    [titulo, descripcion, etiquetaPromo, categoria, coverPreviewUrl, diasVigencia, taller, visibilidadActiva, plan, selectedReview]
  );

  const handleApplyTemplate = (tpl: (typeof AD_TEMPLATES)[number]) => {
    setTitulo(tpl.titulo);
    setEtiquetaPromo(tpl.etiqueta);
    setCategoria(tpl.categoria);
    setDescripcion(tpl.descripcion);
    setUploadedCover([]);
    setPresetCover(tpl.cover);
    toast.info("Plantilla cargada", "Ajusta el texto o publica directo con tu vista previa.");
  };

  const handleCreateAd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (titulo.trim().length < 5 || descripcion.trim().length < 10) {
      toast.error("Faltan detalles", "Agrega un título y descripción persuasiva para el cliente.");
      return;
    }
    setCreatingAd(true);
    try {
      const res = await fetch("/api/anuncios", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          titulo: titulo.trim(),
          descripcion: descripcion.trim(),
          etiqueta_promo: etiquetaPromo.trim(),
          categoria,
          imagen_url: coverPreviewUrl,
          dias_vigencia: parseInt(diasVigencia, 10) || 15,
          resena_destacada_id: selectedReviewId ? parseInt(selectedReviewId, 10) : null,
        }),
      });
      const data = await res.json();
      if (res.ok && data.anuncio) {
        setAnuncios((prev) => [data.anuncio, ...prev]);
        setTitulo("");
        setDescripcion("");
        setUploadedCover([]);
        toast.success(
          data.publicadoEnVivo ? "Anuncio publicado en vivo" : "Guardado como borrador",
          data.message
        );
        router.refresh();
      } else {
        toast.error("No se pudo publicar", data.error || "Revisa el límite de tu plan.");
      }
    } catch {
      toast.error("Error de red", "No se pudo guardar el anuncio.");
    } finally {
      setCreatingAd(false);
    }
  };

  const handleToggleAd = async (ad: TallerAdManageItem) => {
    setBusyAdId(ad.id_anuncio);
    try {
      const res = await fetch("/api/anuncios", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "TOGGLE_ACTIVO", id_anuncio: ad.id_anuncio }),
      });
      const data = await res.json();
      if (res.ok && data.anuncio) {
        setAnuncios((prev) =>
          prev.map((a) => (a.id_anuncio === ad.id_anuncio ? { ...a, activo: data.anuncio.activo } : a))
        );
        toast.info(
          data.anuncio.activo ? "Anuncio activado" : "Anuncio pausado",
          data.anuncio.activo
            ? "Ya es visible en el Portal Cliente."
            : "Ocultado temporalmente para clientes."
        );
        router.refresh();
      } else {
        toast.error("No se pudo cambiar estado", data.error || "Verifica tu suscripción.");
      }
    } finally {
      setBusyAdId(null);
    }
  };

  const handleDeleteAd = async () => {
    if (!deleteTarget) return;
    setBusyAdId(deleteTarget.id_anuncio);
    try {
      const res = await fetch(`/api/anuncios?id=${deleteTarget.id_anuncio}`, {
        method: "DELETE",
      });
      if (res.ok) {
        setAnuncios((prev) => prev.filter((a) => a.id_anuncio !== deleteTarget.id_anuncio));
        toast.success("Anuncio eliminado", "Se retiró definitivamente de la plataforma.");
        setDeleteTarget(null);
        router.refresh();
      }
    } finally {
      setBusyAdId(null);
    }
  };

  const totalVistas = anuncios.reduce((a, b) => a + b.vistas, 0);
  const totalClics = anuncios.reduce((a, b) => a + b.clics, 0);
  const totalSolicitudes = anuncios.reduce((a, b) => a + b.solicitudes, 0);
  const activosEnVivo = visibilidadActiva ? anuncios.filter((a) => a.activo).length : 0;
  const ctr = totalVistas > 0 ? ((totalClics / totalVistas) * 100).toFixed(1) : "0.0";
  const convRate = totalClics > 0 ? ((totalSolicitudes / totalClics) * 100).toFixed(1) : "0.0";

  return (
    <div className="space-y-7 pb-10">
      {/* Cabecera enfocada en Campañas + Acceso limpio a Suscripción */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-primary">
              Estudio de Promociones · {taller.razon_social}
            </span>
            <Badge
              variant="outline"
              className={cn(
                "font-mono text-[10px] uppercase",
                visibilidadActiva
                  ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                  : "border-amber-500/35 bg-amber-500/10 text-amber-700 dark:text-amber-300"
              )}
            >
              {visibilidadActiva ? `Plan ${plan} · Publicando` : "Modo borrador (Plan Básico)"}
            </Badge>
          </div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-foreground">
            Anuncios y Promociones
          </h1>
          <p className="text-sm text-muted-foreground">
            Lanza ofertas con preselección automática en el Portal Cliente y mide tu embudo de conversión.
          </p>
        </div>

        <Button
          asChild
          variant={visibilidadActiva ? "outline" : "default"}
          className="h-10 rounded-xl text-xs font-semibold w-fit shrink-0"
        >
          <Link href="/taller/suscripcion">
            <Crown className="w-4 h-4 mr-1.5 text-primary" aria-hidden="true" />
            {visibilidadActiva ? `Gestionar Plan ${plan}` : "Activar suscripción para publicar"}
            <ArrowRight className="w-3.5 h-3.5 ml-1" aria-hidden="true" />
          </Link>
        </Button>
      </div>

      {/* Aviso si está en plan gratuito (sin estorbar con toda la tabla de precios) */}
      {!visibilidadActiva && (
        <div className="rounded-2xl border border-amber-500/35 bg-amber-500/8 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-0.5">
            <p className="text-sm font-bold text-foreground">
              Tus campañas se guardan como borrador hasta activar un plan de visibilidad
            </p>
            <p className="text-xs text-muted-foreground">
              Tu taller sigue apareciendo normalmente en el mapa orgánico. Activa Pro o Partner en Suscripción para publicar tus ofertas.
            </p>
          </div>
          <Button asChild size="sm" className="h-9 rounded-xl text-xs font-semibold shrink-0 w-fit">
            <Link href="/taller/suscripcion">
              Ver planes de suscripción
              <ArrowRight className="w-3.5 h-3.5 ml-1" aria-hidden="true" />
            </Link>
          </Button>
        </div>
      )}

      {/* Embudo de Conversión (21st.dev Conversion Funnel & Stats Card pattern) */}
      <section aria-label="Embudo de rendimiento de anuncios" className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-border bg-card p-4 sm:p-5 space-y-2.5 shadow-2xs">
          <div className="flex items-center justify-between text-xs text-muted-foreground font-medium">
            <span>Impresiones</span>
            <Eye className="w-4 h-4 text-primary" aria-hidden="true" />
          </div>
          <p className="text-2xl font-bold tracking-tight text-foreground tabular-nums">
            {totalVistas.toLocaleString("es-MX")}
          </p>
          <div className="h-1.5 rounded-full bg-primary/20 overflow-hidden">
            <div className="h-full w-full rounded-full bg-primary" />
          </div>
          <p className="text-[11px] text-muted-foreground">Vistas en Portal Cliente</p>
        </div>

        <div className="rounded-2xl border border-border bg-card p-4 sm:p-5 space-y-2.5 shadow-2xs">
          <div className="flex items-center justify-between text-xs text-muted-foreground font-medium">
            <span>Clics en oferta</span>
            <MousePointerClick className="w-4 h-4 text-emerald-500" aria-hidden="true" />
          </div>
          <div className="flex items-baseline gap-2">
            <p className="text-2xl font-bold tracking-tight text-foreground tabular-nums">
              {totalClics.toLocaleString("es-MX")}
            </p>
            <span className="font-mono text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
              {ctr}% CTR
            </span>
          </div>
          <div className="h-1.5 rounded-full bg-muted overflow-hidden">
            <div
              className="h-full rounded-full bg-emerald-500"
              style={{ width: `${Math.min(100, Math.max(12, Number(ctr) * 3))}%` }}
            />
          </div>
          <p className="text-[11px] text-muted-foreground">Interés directo en promo</p>
        </div>

        <div className="rounded-2xl border border-border bg-card p-4 sm:p-5 space-y-2.5 shadow-2xs">
          <div className="flex items-center justify-between text-xs text-muted-foreground font-medium">
            <span>Solicitudes generadas</span>
            <Send className="w-4 h-4 text-amber-500" aria-hidden="true" />
          </div>
          <div className="flex items-baseline gap-2">
            <p className="text-2xl font-bold tracking-tight text-foreground tabular-nums">
              {totalSolicitudes}
            </p>
            <span className="font-mono text-[11px] font-bold text-amber-600 dark:text-amber-400">
              {convRate}% conv.
            </span>
          </div>
          <div className="h-1.5 rounded-full bg-muted overflow-hidden">
            <div
              className="h-full rounded-full bg-amber-500"
              style={{ width: `${Math.min(100, Math.max(10, Number(convRate) * 2))}%` }}
            />
          </div>
          <p className="text-[11px] text-muted-foreground">Órdenes preseleccionadas</p>
        </div>

        <div className="rounded-2xl border border-border bg-card p-4 sm:p-5 space-y-2.5 shadow-2xs">
          <div className="flex items-center justify-between text-xs text-muted-foreground font-medium">
            <span>Campañas en vivo</span>
            <Megaphone className="w-4 h-4 text-primary" aria-hidden="true" />
          </div>
          <p className="text-2xl font-bold tracking-tight text-foreground tabular-nums">
            {activosEnVivo}
            <span className="text-sm font-medium text-muted-foreground ml-1">
              / {plan === "PARTNER" ? "∞" : visibilidadActiva ? "2" : "0"}
            </span>
          </p>
          <div className="h-1.5 rounded-full bg-muted overflow-hidden">
            <div
              className="h-full rounded-full bg-primary"
              style={{ width: activosEnVivo > 0 ? "70%" : "0%" }}
            />
          </div>
          <p className="text-[11px] text-muted-foreground">{anuncios.length} creadas en total</p>
        </div>
      </section>

      {/* Estudio de Creación de Anuncio + Vista Previa en Vivo */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleCreateAd}
          className="lg:col-span-7 rounded-2xl border border-border bg-card p-5 sm:p-6 space-y-5 shadow-2xs"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-border">
            <div>
              <h2 className="text-base font-bold text-foreground flex items-center gap-2">
                <Plus className="w-4 h-4 text-primary" aria-hidden="true" />
                Crear anuncio o promoción
              </h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                Al pulsar tu promo, el cliente llegará a Solicitar Reparación con tu taller y oferta ya elegidos.
              </p>
            </div>
          </div>

          {/* Plantillas rápidas 1 clic */}
          <div className="space-y-1.5">
            <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
              <Wand2 className="w-3 h-3 text-primary" aria-hidden="true" />
              Plantillas de alto impacto (1 clic)
            </p>
            <div className="flex flex-wrap gap-2">
              {AD_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.label}
                  type="button"
                  onClick={() => handleApplyTemplate(tpl)}
                  className="h-8 px-3 rounded-lg border border-border bg-muted/45 hover:border-primary/50 hover:text-primary text-xs font-semibold text-foreground transition-colors cursor-pointer"
                >
                  {tpl.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div className="sm:col-span-2 space-y-1.5">
              <label htmlFor="ad-titulo" className="text-xs font-semibold text-foreground">
                Título del anuncio *
              </label>
              <input
                id="ad-titulo"
                type="text"
                required
                minLength={5}
                maxLength={100}
                value={titulo}
                onChange={(e) => setTitulo(e.target.value)}
                placeholder="Ej. Cambio de batería OEM en 1 hora con garantía"
                className="w-full h-11 rounded-xl border border-input bg-background px-3.5 text-sm text-foreground outline-none focus:border-primary"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="ad-promo" className="text-xs font-semibold text-foreground">
                Etiqueta promo *
              </label>
              <input
                id="ad-promo"
                type="text"
                required
                maxLength={28}
                value={etiquetaPromo}
                onChange={(e) => setEtiquetaPromo(e.target.value)}
                placeholder="-20% OLED"
                className="w-full h-11 rounded-xl border border-input bg-background px-3.5 font-mono text-xs uppercase text-foreground outline-none focus:border-primary"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="ad-desc" className="text-xs font-semibold text-foreground">
              Descripción de la oferta *
            </label>
            <textarea
              id="ad-desc"
              rows={3}
              required
              minLength={10}
              maxLength={320}
              value={descripcion}
              onChange={(e) => setDescripcion(e.target.value)}
              placeholder="Detalla beneficios, modelos compatibles, garantía digital y tiempos estimados..."
              className="w-full rounded-xl border border-input bg-background p-3 text-sm text-foreground outline-none focus:border-primary resize-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div className="space-y-1.5">
              <label htmlFor="ad-cat" className="text-xs font-semibold text-foreground">
                Categoría
              </label>
              <select
                id="ad-cat"
                value={categoria}
                onChange={(e) => setCategoria(e.target.value as (typeof CATEGORIES)[number])}
                className="w-full h-11 rounded-xl border border-input bg-background px-3 text-xs font-semibold text-foreground outline-none focus:border-primary"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="ad-vigencia" className="text-xs font-semibold text-foreground">
                Vigencia (días)
              </label>
              <select
                id="ad-vigencia"
                value={diasVigencia}
                onChange={(e) => setDiasVigencia(e.target.value)}
                className="w-full h-11 rounded-xl border border-input bg-background px-3 text-xs font-semibold text-foreground outline-none focus:border-primary"
              >
                <option value="7">7 días</option>
                <option value="15">15 días</option>
                <option value="30">30 días</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="ad-review" className="text-xs font-semibold text-foreground">
                Reseña verificada a destacar
              </label>
              <select
                id="ad-review"
                value={selectedReviewId}
                onChange={(e) => setSelectedReviewId(e.target.value)}
                className="w-full h-11 rounded-xl border border-input bg-background px-3 text-xs text-foreground outline-none focus:border-primary"
              >
                <option value="">Sin reseña destacada</option>
                {resenasDisponibles.map((r) => (
                  <option key={r.id_resena} value={r.id_resena}>
                    {r.estrellas}★ {r.cliente} ({r.equipo})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-3">
            <FileDropzone
              files={uploadedCover}
              onChange={setUploadedCover}
              maxFiles={1}
              bucket="anuncios"
              onError={(t, d) => toast.error(t, d)}
              label="Imagen promocional del anuncio (o elige una portada rápida abajo)"
            />

            {uploadedCover.length === 0 && (
              <div className="flex flex-wrap gap-2">
                {SAMPLE_COVERS.map((cov) => (
                  <button
                    key={cov.url}
                    type="button"
                    onClick={() => setPresetCover(cov.url)}
                    className={cn(
                      "px-3 h-9 rounded-xl border text-xs font-medium cursor-pointer transition-colors",
                      presetCover === cov.url
                        ? "border-primary bg-primary/10 text-primary"
                        : "border-border bg-muted/40 text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {cov.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          <Button
            type="submit"
            disabled={creatingAd}
            className="w-full h-11 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-semibold uppercase tracking-wider cursor-pointer"
          >
            {creatingAd ? (
              <Loader2 className="w-4 h-4 mr-2 animate-spin" aria-hidden="true" />
            ) : (
              <Megaphone className="w-4 h-4 mr-2" aria-hidden="true" />
            )}
            {visibilidadActiva
              ? "Publicar anuncio para clientes ahora"
              : "Guardar anuncio como borrador"}
          </Button>
        </form>

        {/* Vista previa en vivo */}
        <aside className="lg:col-span-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-primary flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              Vista previa en el Portal Cliente
            </p>
            <span className="text-[11px] text-muted-foreground">Solo visible para clientes</span>
          </div>
          <AdShowcaseCard ad={previewAd} previewOnly />
        </aside>
      </section>

      {/* Mis Publicaciones y Métricas */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-bold text-foreground flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-primary" aria-hidden="true" />
            Mis campañas publicadas ({anuncios.length})
          </h2>
        </div>

        {anuncios.length === 0 ? (
          <div className="rounded-2xl border border-border bg-card p-10 text-center space-y-2">
            <Megaphone className="w-8 h-8 text-muted-foreground mx-auto" aria-hidden="true" />
            <p className="text-sm font-semibold text-foreground">
              Aún no tienes anuncios publicados
            </p>
            <p className="text-xs text-muted-foreground">
              Usa una plantilla rápida arriba para lanzar tu primera promoción en segundos.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {anuncios.map((ad) => {
              const live = visibilidadActiva && ad.activo;
              const adCtr = ad.vistas > 0 ? ((ad.clics / ad.vistas) * 100).toFixed(1) : "0.0";
              return (
                <article
                  key={ad.id_anuncio}
                  className="rounded-2xl border border-border bg-card p-4 shadow-2xs flex flex-col justify-between gap-4"
                >
                  <div className="flex gap-3.5">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={ad.imagen_url}
                      alt={ad.titulo}
                      className="size-20 rounded-xl object-cover border border-border shrink-0"
                    />
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge
                          variant="outline"
                          className={cn(
                            "font-mono text-[10px] uppercase",
                            live
                              ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                              : "border-border bg-muted text-muted-foreground"
                          )}
                        >
                          {live
                            ? "En vivo"
                            : !visibilidadActiva
                              ? "Requiere plan"
                              : "Pausado"}
                        </Badge>
                        <span className="font-mono text-[10px] font-bold text-primary">
                          {ad.etiqueta_promo}
                        </span>
                      </div>
                      <h3 className="text-sm font-bold text-foreground line-clamp-1">
                        {ad.titulo}
                      </h3>
                      <p className="text-xs text-muted-foreground line-clamp-2">
                        {ad.descripcion}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-border">
                    <div className="flex items-center gap-3 text-xs text-muted-foreground font-mono tabular-nums">
                      <span className="inline-flex items-center gap-1" title="Impresiones">
                        <Eye className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
                        {ad.vistas}
                      </span>
                      <span className="inline-flex items-center gap-1" title="Clics">
                        <MousePointerClick className="w-3.5 h-3.5 text-emerald-500" aria-hidden="true" />
                        {ad.clics}
                      </span>
                      <span className="inline-flex items-center gap-1" title="Tasa de clic">
                        <TrendingUp className="w-3.5 h-3.5 text-amber-500" aria-hidden="true" />
                        {adCtr}%
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={busyAdId === ad.id_anuncio}
                        onClick={() => handleToggleAd(ad)}
                        className="h-9 rounded-lg text-xs font-semibold cursor-pointer"
                      >
                        {ad.activo ? (
                          <>
                            <PauseCircle className="w-3.5 h-3.5 mr-1" aria-hidden="true" />
                            Pausar
                          </>
                        ) : (
                          <>
                            <PlayCircle className="w-3.5 h-3.5 mr-1 text-emerald-600" aria-hidden="true" />
                            Publicar
                          </>
                        )}
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`Eliminar anuncio ${ad.titulo}`}
                        onClick={() => setDeleteTarget(ad)}
                        className="text-muted-foreground hover:text-destructive cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </Button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
        title="¿Eliminar esta publicación?"
        description={`Se eliminará "${deleteTarget?.titulo || ""}" permanentemente del historial de anuncios.`}
        confirmLabel="Sí, eliminar"
        cancelLabel="Conservar"
        variant="destructive"
        loading={deleteTarget !== null && busyAdId === deleteTarget.id_anuncio}
        onConfirm={handleDeleteAd}
      />
    </div>
  );
}
