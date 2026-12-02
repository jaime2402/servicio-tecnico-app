import Link from "next/link";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { resolveVerificationCode } from "@/lib/mock-data";
import { syncStoreWithSupabase } from "@/lib/supabase-sync";
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Cpu,
  Hash,
  Laptop,
  QrCode,
  Receipt,
  ShieldAlert,
  ShieldCheck,
  Store,
  UserCheck,
  Wrench,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import {
  OrderHistoryTimeline,
  OrderProgressStepper,
} from "@/components/cliente/OrderStatusTimeline";
import {
  QrLiveStamp,
  QrSearchBar,
} from "@/components/cliente/QrVerificationLookup";

export const dynamic = "force-dynamic";

export default async function VerificarQrPage({
  params,
}: {
  params: Promise<{ codigo: string }>;
}) {
  await syncStoreWithSupabase();
  const { codigo } = await params;
  const session = await getServerSession(authOptions);
  const user = session?.user as { id?: string; role?: string } | undefined;
  const match = resolveVerificationCode(codigo);

  const backHref =
    user?.role === "ADMIN"
      ? "/admin/equipos"
      : user?.role === "TECNICO"
        ? "/tecnico"
        : user?.role === "CLIENTE"
          ? "/cliente/equipos"
          : user?.role === "TALLER"
            ? "/taller"
            : "/";

  return (
    <div className="h-dvh max-h-dvh overflow-hidden overscroll-none bg-background text-foreground flex flex-col">
      {/* Topbar oficial de verificación fija sin rebote */}
      <header className="shrink-0 z-30 border-b border-border bg-card/90 backdrop-blur-md">
        <div className="w-full px-4 sm:px-6 lg:px-8 h-15 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              href={backHref}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground transition-colors"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span className="hidden sm:inline">Volver al panel</span>
            </Link>
            <span className="h-4 w-px bg-border" aria-hidden="true" />
            <div className="flex items-center gap-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/logo-linkfix.png"
                alt="LinkFix"
                className="size-7 shrink-0 rounded-lg object-contain"
              />
              <span className="text-sm font-bold tracking-tight">
                LINK<span className="text-primary">FIX</span>{" "}
                <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground ml-1">
                  Verificador QR
                </span>
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main
        data-scroll-root="true"
        className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-y-none"
      >
        <div className="w-full px-4 sm:px-6 lg:px-8 py-6 sm:py-8 pb-[max(2rem,env(safe-area-inset-bottom))] space-y-6">
        {/* Buscador rápido de cualquier QR */}
        <div className="rounded-2xl border border-border bg-card p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-2xs">
          <div>
            <p className="font-mono text-[10px] font-semibold uppercase tracking-widest text-primary flex items-center gap-1.5">
              <QrCode className="w-3.5 h-3.5" aria-hidden="true" />
              Validación Criptográfica de Activos y Órdenes
            </p>
            <p className="text-xs text-muted-foreground mt-0.5">
              Cada dispositivo y pase LinkFix posee un identificador QR único con trazabilidad en tiempo real.
            </p>
          </div>
          <QrSearchBar initialValue={decodeURIComponent(codigo)} />
        </div>

        {!match ? (
          <div className="rounded-2xl border border-destructive/30 bg-card p-10 text-center space-y-4">
            <div className="size-12 rounded-2xl bg-destructive/10 text-destructive flex items-center justify-center mx-auto">
              <ShieldAlert className="w-6 h-6" aria-hidden="true" />
            </div>
            <div className="space-y-1 max-w-md mx-auto">
              <h1 className="text-xl font-bold text-foreground">
                Código QR no reconocido
              </h1>
              <p className="text-xs text-muted-foreground">
                No existe ningún equipo, orden, cita ni recibo vinculado al código{" "}
                <span className="font-mono font-semibold text-foreground">
                  {decodeURIComponent(codigo)}
                </span>
                . Verifica que la etiqueta pertenezca a un centro LinkFix.
              </p>
            </div>
            <Button
              asChild
              className="h-10 rounded-xl bg-primary text-primary-foreground text-xs font-semibold"
            >
              <Link href={backHref}>
                Regresar
              </Link>
            </Button>
          </div>
        ) : match.kind === "CITA" ? (
          /* Verificación de Cita */
          <div className="rounded-2xl border border-emerald-500/35 bg-card p-6 md:p-8 shadow-2xs space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-border">
              <div className="flex items-center gap-3.5">
                <div className="size-12 rounded-2xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                  <Calendar className="w-6 h-6" aria-hidden="true" />
                </div>
                <div>
                  <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                    Pase de Cita Verificado · {match.cita.codigo}
                  </p>
                  <h1 className="text-2xl font-bold text-foreground">
                    {match.cita.dispositivo}
                  </h1>
                </div>
              </div>
              <Badge className="bg-emerald-600 text-white font-mono text-xs uppercase px-3 py-1 rounded-lg w-fit">
                {match.cita.estado}
              </Badge>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
              <div className="md:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div className="rounded-xl border border-border bg-muted/35 p-4 space-y-1">
                  <span className="font-mono text-[10px] uppercase text-muted-foreground">
                    Sucursal y modalidad
                  </span>
                  <p className="text-sm font-bold text-foreground">
                    {match.taller?.razon_social || "Centro LinkFix"}
                  </p>
                  <p className="text-muted-foreground">Atención: {match.cita.modalidad}</p>
                </div>
                <div className="rounded-xl border border-border bg-muted/35 p-4 space-y-1">
                  <span className="font-mono text-[10px] uppercase text-muted-foreground">
                    Fecha y horario reservado
                  </span>
                  <p className="text-sm font-bold font-mono text-primary">
                    {match.cita.fecha} · {match.cita.hora} hrs
                  </p>
                  <p className="text-muted-foreground">Motivo: {match.cita.falla}</p>
                </div>
                <div className="sm:col-span-2 rounded-xl border border-border bg-muted/35 p-4 flex items-center justify-between">
                  <span className="text-muted-foreground font-medium">
                    Rango estimado de servicio
                  </span>
                  <span className="font-mono text-base font-bold text-foreground tabular-nums">
                    ${match.cita.estimado_min.toLocaleString("es-MX")} – $
                    {match.cita.estimado_max.toLocaleString("es-MX")} MXN
                  </span>
                </div>
              </div>
              <div className="md:col-span-4">
                <QrLiveStamp codigo={match.cita.codigo} />
              </div>
            </div>
          </div>
        ) : match.kind === "EQUIPO" ? (
          /* Verificación de Equipo Único */
          <>
            <div className="rounded-2xl border border-border bg-card p-6 md:p-8 shadow-2xs space-y-6">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                <div className="space-y-3 flex-1">
                  <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                    <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                    Identidad Única de Equipo Verificada
                  </div>

                  <div className="flex items-center gap-3.5">
                    <div className="size-13 rounded-2xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                      <Laptop className="w-6 h-6" aria-hidden="true" />
                    </div>
                    <div>
                      <p className="font-mono text-xs font-semibold text-muted-foreground">
                        ACTIVO #{match.equipo.id_equipo} · {match.equipo.tipoNombre.toUpperCase()}
                      </p>
                      <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-foreground">
                        {match.equipo.marca}{" "}
                        <span className="font-normal text-muted-foreground">
                          {match.equipo.modelo}
                        </span>
                      </h1>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <span className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-muted/50 px-3 py-1.5 font-mono text-xs font-semibold text-foreground">
                      <Hash className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
                      Serie: {match.equipo.numero_serie || "S/N"}
                    </span>
                    <span className="inline-flex items-center gap-1.5 rounded-lg border border-primary/25 bg-primary/8 px-3 py-1.5 font-mono text-xs font-semibold text-primary">
                      <Cpu className="w-3.5 h-3.5" aria-hidden="true" />
                      QR: {match.equipo.codigo_qr}
                    </span>
                    <Badge
                      variant="outline"
                      className={
                        match.garantiaActiva
                          ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 font-mono text-[11px] px-2.5 py-1"
                          : "border-border text-muted-foreground font-mono text-[11px] px-2.5 py-1"
                      }
                    >
                      <ShieldCheck className="w-3.5 h-3.5 mr-1" aria-hidden="true" />
                      {match.garantiaActiva
                        ? `GARANTÍA ACTIVA (${match.diasRestantes} DÍAS)`
                        : "SIN GARANTÍA VIGENTE"}
                    </Badge>
                  </div>

                  <p className="text-xs text-muted-foreground">
                    Titular registrado:{" "}
                    <strong className="text-foreground">{match.equipo.propietarioNombre}</strong> ·{" "}
                    {match.servicios.length}{" "}
                    {match.servicios.length === 1
                      ? "intervención registrada"
                      : "intervenciones registradas"}
                  </p>

                  <div className="flex flex-wrap gap-2.5 pt-2">
                    <Button
                      asChild
                      size="sm"
                      className="h-9 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-semibold"
                    >
                      <Link
                        href={`/nuevo-servicio?marca=${encodeURIComponent(match.equipo.marca)}&modelo=${encodeURIComponent(match.equipo.modelo)}&tipo=${match.equipo.id_tipo}&equipo_id=${match.equipo.id_equipo}`}
                      >
                        <Wrench className="w-3.5 h-3.5 mr-1.5" aria-hidden="true" />
                        Solicitar servicio para este equipo
                      </Link>
                    </Button>
                    {match.servicios[0] && user?.role === "CLIENTE" && (
                      <Button
                        asChild
                        variant="outline"
                        size="sm"
                        className="h-9 rounded-xl text-xs font-semibold"
                      >
                        <Link href={`/cliente/servicio/${match.servicios[0].id_service}`}>
                          Abrir Orden #{match.servicios[0].id_service}
                        </Link>
                      </Button>
                    )}
                  </div>
                </div>

                <div className="w-full lg:w-60 shrink-0">
                  <QrLiveStamp codigo={match.equipo.codigo_qr} />
                </div>
              </div>

              {match.servicios[0] && (
                <div className="pt-6 border-t border-border">
                  <OrderProgressStepper
                    estadoActual={
                      match.servicios[0].historial_estados[0]?.estado || "RECIBIDO"
                    }
                    ultimaActualizacionIso={match.servicios[0].historial_estados[0]?.fecha_hora.toISOString()}
                    entries={match.servicios[0].historial_estados.map((h) => ({
                      id_historial: h.id_historial,
                      estado: h.estado,
                      fechaIso: h.fecha_hora.toISOString(),
                      ubicacionGps: h.ubicacion_gps_tecnico,
                      detalle: h.detalle,
                    }))}
                  />
                </div>
              )}
            </div>

            {match.servicios[0] && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-6 rounded-2xl border border-border bg-card p-6 space-y-4">
                  <h2 className="text-xs font-mono font-semibold uppercase tracking-wider text-muted-foreground">
                    Expediente técnico reciente (Orden #{match.servicios[0].id_service})
                  </h2>
                  <div className="space-y-3 text-xs">
                    <div className="rounded-xl border border-border bg-muted/35 p-3.5">
                      <span className="font-mono text-[10px] uppercase text-muted-foreground">
                        Falla reportada
                      </span>
                      <p className="text-sm font-medium text-foreground mt-1">
                        &ldquo;{match.servicios[0].problema_reportado}&rdquo;
                      </p>
                    </div>
                    {match.servicios[0].diagnostico_tecnico && (
                      <div className="rounded-xl border border-primary/20 bg-primary/5 p-3.5">
                        <span className="font-mono text-[10px] uppercase text-primary font-semibold">
                          Diagnóstico de laboratorio
                        </span>
                        <p className="text-sm font-medium text-foreground mt-1">
                          {match.servicios[0].diagnostico_tecnico}
                        </p>
                      </div>
                    )}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-muted-foreground">
                      <span className="inline-flex items-center gap-1.5">
                        <Store className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
                        {match.servicios[0].talleres?.razon_social || "Sucursal central"}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <UserCheck className="w-3.5 h-3.5 text-emerald-500" aria-hidden="true" />
                        {match.servicios[0].tecnicos
                          ? `${match.servicios[0].tecnicos.nom_1} ${match.servicios[0].tecnicos.apellido_1}`
                          : "Asignación pendiente"}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="lg:col-span-6 rounded-2xl border border-border bg-card p-6 space-y-4">
                  <h2 className="text-xs font-mono font-semibold uppercase tracking-wider text-muted-foreground">
                    Bitácora verificada de movimientos
                  </h2>
                  <OrderHistoryTimeline
                    entries={match.servicios[0].historial_estados.map((h) => ({
                      id_historial: h.id_historial,
                      estado: h.estado,
                      fechaIso: h.fecha_hora.toISOString(),
                      ubicacionGps: h.ubicacion_gps_tecnico,
                      detalle: h.detalle,
                    }))}
                  />
                </div>
              </div>
            )}
          </>
        ) : (
          /* Verificación de Orden o Recibo */
          <>
            <div className="rounded-2xl border border-border bg-card p-6 md:p-8 shadow-2xs space-y-6">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 pb-6 border-b border-border">
                <div className="space-y-3 flex-1">
                  <div className="inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
                    {match.kind === "RECIBO" ? (
                      <Receipt className="w-3.5 h-3.5" aria-hidden="true" />
                    ) : (
                      <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                    {match.kind === "RECIBO"
                      ? "Comprobante Digital Certificado"
                      : "Pase Oficial de Orden y Entrega"}
                  </div>

                  <div>
                    <p className="font-mono text-xs font-semibold text-muted-foreground">
                      ORDEN #{match.servicio.id_service} · EQUIPO VINCULADO:{" "}
                      <Link
                        href={`/verificar/${encodeURIComponent(match.servicio.equipos.codigo_qr)}`}
                        className="text-primary hover:underline"
                      >
                        {match.servicio.equipos.codigo_qr}
                      </Link>
                    </p>
                    <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-foreground mt-1">
                      {match.servicio.equipos.marca}{" "}
                      <span className="font-normal text-muted-foreground">
                        {match.servicio.equipos.modelo}
                      </span>
                    </h1>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Badge className="bg-primary text-primary-foreground font-mono text-xs uppercase px-3 py-1 rounded-lg">
                      {match.servicio.historial_estados[0]?.estado || "RECIBIDO"}
                    </Badge>
                    <span className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-muted/50 px-3 py-1 font-mono text-xs text-foreground">
                      <Hash className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
                      Serie: {match.servicio.equipos.numero_serie || "S/N"}
                    </span>
                    {match.servicio.costo_total > 0 && (
                      <span className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 font-mono text-xs font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                        ${Number(match.servicio.costo_total).toLocaleString("es-MX", {
                          minimumFractionDigits: 2,
                        })}{" "}
                        MXN · {match.servicio.pagado ? "LIQUIDADO" : "POR LIQUIDAR"}
                      </span>
                    )}
                  </div>
                </div>

                <div className="w-full lg:w-60 shrink-0">
                  <QrLiveStamp codigo={match.codigoConsultado} />
                </div>
              </div>

              <OrderProgressStepper
                estadoActual={match.servicio.historial_estados[0]?.estado || "RECIBIDO"}
                ultimaActualizacionIso={match.servicio.historial_estados[0]?.fecha_hora.toISOString()}
                entries={match.servicio.historial_estados.map((h) => ({
                  id_historial: h.id_historial,
                  estado: h.estado,
                  fechaIso: h.fecha_hora.toISOString(),
                  ubicacionGps: h.ubicacion_gps_tecnico,
                  detalle: h.detalle,
                }))}
              />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-6 rounded-2xl border border-border bg-card p-6 space-y-4">
                <h2 className="text-xs font-mono font-semibold uppercase tracking-wider text-muted-foreground">
                  Detalles verificados de recepción
                </h2>
                <div className="space-y-3 text-xs">
                  <div className="rounded-xl border border-border bg-muted/35 p-3.5">
                    <span className="font-mono text-[10px] uppercase text-muted-foreground">
                      Problema reportado
                    </span>
                    <p className="text-sm font-medium text-foreground mt-1">
                      &ldquo;{match.servicio.problema_reportado}&rdquo;
                    </p>
                  </div>
                  {match.servicio.diagnostico_tecnico && (
                    <div className="rounded-xl border border-primary/20 bg-primary/5 p-3.5">
                      <span className="font-mono text-[10px] uppercase text-primary font-semibold">
                        Diagnóstico técnico
                      </span>
                      <p className="text-sm font-medium text-foreground mt-1">
                        {match.servicio.diagnostico_tecnico}
                      </p>
                    </div>
                  )}
                  <div className="flex items-center justify-between pt-2 text-muted-foreground">
                    <span>Sucursal: {match.servicio.talleres?.razon_social || "LinkFix"}</span>
                    <Link
                      href={`/verificar/${encodeURIComponent(match.servicio.equipos.codigo_qr)}`}
                      className="font-semibold text-primary hover:underline"
                    >
                      Ver ficha QR única del equipo →
                    </Link>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-6 rounded-2xl border border-border bg-card p-6 space-y-4">
                <h2 className="text-xs font-mono font-semibold uppercase tracking-wider text-muted-foreground">
                  Historial cronológico
                </h2>
                <OrderHistoryTimeline
                  entries={match.servicio.historial_estados.map((h) => ({
                    id_historial: h.id_historial,
                    estado: h.estado,
                    fechaIso: h.fecha_hora.toISOString(),
                    ubicacionGps: h.ubicacion_gps_tecnico,
                    detalle: h.detalle,
                  }))}
                />
              </div>
            </div>
          </>
        )}
        </div>
      </main>
    </div>
  );
}
