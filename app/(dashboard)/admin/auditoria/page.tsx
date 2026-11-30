import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { getFullServicios, getFullTalleres, mockStore } from "@/lib/mock-data";
import { syncStoreWithSupabase } from "@/lib/supabase-sync";
import AdminAuditoriaClient, {
  type AdminAuditEventItem,
  type AdminOperationalAlertItem,
  type AdminReviewAuditItem,
} from "@/components/dashboard/AdminAuditoriaClient";

export const dynamic = "force-dynamic";

export default async function AdminAuditoriaPage() {
  await syncStoreWithSupabase();
  const session = await getServerSession(authOptions);
  const role = (session?.user as { role?: string } | undefined)?.role;

  if (!session) redirect("/login");
  if (role !== "ADMIN") {
    if (role === "TALLER") redirect("/taller/anuncios");
    if (role === "TECNICO") redirect("/tecnico");
    redirect("/cliente/anuncios");
  }

  getFullTalleres();
  const servicios = getFullServicios();

  const events: AdminAuditEventItem[] = servicios
    .flatMap((s) =>
      s.historial_estados.map((h) => ({
        id_historial: h.id_historial,
        id_servicio: s.id_service,
        estado: h.estado,
        detalle:
          h.detalle || `${s.equipos.marca} ${s.equipos.modelo} registró actualización.`,
        fecha_iso: new Date(h.fecha_hora).toISOString(),
        ubicacion_gps: h.ubicacion_gps_tecnico,
        dispositivo: `${s.equipos.marca} ${s.equipos.modelo}`,
        codigo_qr: s.codigo_qr,
        clienteNombre: `${s.usuarios.nom_1} ${s.usuarios.apellido_1}`,
        tallerNombre: s.talleres?.razon_social || "Asignación central",
        tecnicoNombre: s.tecnicos
          ? `${s.tecnicos.nom_1} ${s.tecnicos.apellido_1}`
          : "Sin técnico",
        es_garantia: Boolean(s.es_garantia),
      }))
    )
    .sort((a, b) => new Date(b.fecha_iso).getTime() - new Date(a.fecha_iso).getTime());

  const reviews: AdminReviewAuditItem[] = [...mockStore.resenas]
    .sort(
      (a, b) =>
        new Date(b.fecha_publicacion).getTime() - new Date(a.fecha_publicacion).getTime()
    )
    .map((r) => {
      const srv = servicios.find((s) => s.id_service === r.id_servicio);
      return {
        id_resena: r.id_rese_a,
        id_servicio: r.id_servicio,
        estrellas: r.estrellas,
        comentario: r.comentario,
        respuesta_tecnico: r.respuesta_tecnico || null,
        fecha_iso: new Date(r.fecha_publicacion).toISOString(),
        clienteNombre: srv
          ? `${srv.usuarios.nom_1} ${srv.usuarios.apellido_1}`
          : "Cliente verificado",
        dispositivo: srv
          ? `${srv.equipos.marca} ${srv.equipos.modelo}`
          : `Orden #${r.id_servicio}`,
        tallerNombre: srv?.talleres?.razon_social || "Centro LinkFix",
        tecnicoNombre: srv?.tecnicos
          ? `${srv.tecnicos.nom_1} ${srv.tecnicos.apellido_1}`
          : "Especialista",
      };
    });

  const alerts: AdminOperationalAlertItem[] = [];

  for (const s of servicios) {
    const st = (s.historial_estados[0]?.estado || "RECIBIDO").toUpperCase();
    const isClosed = st === "CANCELADO" || st === "FINALIZADO" || st === "COMPLETADO";

    if (s.es_garantia) {
      alerts.push({
        id: `war-${s.id_service}`,
        kind: "GARANTIA",
        severity: "HIGH",
        titulo: `Reclamo de Garantía · Orden #${s.id_service}`,
        descripcion: `${s.equipos.marca} ${s.equipos.modelo} (${s.usuarios.nom_1} ${s.usuarios.apellido_1}) · Estado: ${st}`,
        sucursal: s.talleres?.razon_social || "Central",
        href: `/verificar/${encodeURIComponent(s.codigo_qr)}`,
      });
    } else if (!s.id_tecnico && !isClosed) {
      alerts.push({
        id: `unassigned-${s.id_service}`,
        kind: "SIN_TECNICO",
        severity: "HIGH",
        titulo: `Orden #${s.id_service} sin especialista asignado`,
        descripcion: `${s.equipos.marca} ${s.equipos.modelo} — "${s.problema_reportado}"`,
        sucursal: s.talleres?.razon_social || "Pendiente de taller",
        href: "/admin",
      });
    }
  }

  for (const ref of mockStore.refacciones_taller || []) {
    if (ref.stock <= ref.stock_minimo) {
      const tal = mockStore.talleres.find((t) => t.id_taller === ref.id_taller);
      alerts.push({
        id: `sku-${ref.id_refaccion}`,
        kind: "STOCK_CRITICO",
        severity: ref.stock === 0 ? "HIGH" : "MEDIUM",
        titulo: `${ref.stock === 0 ? "Agotado" : "Stock bajo"}: ${ref.nombre} (${ref.sku})`,
        descripcion: `Existencia actual: ${ref.stock} pzs (mínimo requerido: ${ref.stock_minimo}) · ${ref.compatibilidad}`,
        sucursal: tal?.razon_social || "Sucursal",
        href: "/admin/talleres",
      });
    }
  }

  for (const sol of (mockStore.solicitudes_tecnicos || []).filter(
    (x) => x.estado === "PENDIENTE"
  )) {
    const tec = mockStore.tecnicos.find((t) => t.id_tecnico === sol.id_tecnico);
    const tal = mockStore.talleres.find((t) => t.id_taller === sol.id_taller);
    alerts.push({
      id: `join-${sol.id_solicitud}`,
      kind: "VINCULACION",
      severity: "MEDIUM",
      titulo: `Solicitud de ingreso técnico pendiente`,
      descripcion: `${tec ? `${tec.nom_1} ${tec.apellido_1}` : "Especialista"} solicita integrarse a ${tal?.razon_social || "Sucursal"}.`,
      sucursal: tal?.razon_social || "Sucursal",
      href: "/admin/tecnicos",
    });
  }

  return (
    <AdminAuditoriaClient events={events} reviews={reviews} alerts={alerts} />
  );
}
