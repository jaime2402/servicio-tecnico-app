import {
  getFullServicios,
  getFullTalleres,
  getFullTecnicos,
  getTicketsSoporte,
  isTallerSuscripcionActiva,
  mockStore,
  registrarCambioEstadoServicio,
} from "@/lib/mock-data";
import { getServiceSupabase } from "@/lib/supabase";
import { invalidateSyncCache, syncStoreWithSupabase } from "@/lib/supabase-sync";
import { revalidatePath } from "next/cache";
import AdminDashboardClient, {
  type AdminOrderRow,
  type AdminPlatformSummary,
  type AdminTechOption,
} from "@/components/dashboard/AdminDashboardClient";

export const dynamic = "force-dynamic";

export default async function AdminDashboard() {
  await syncStoreWithSupabase();
  const servicios = getFullServicios();
  // Solo técnicos aprobados/vinculados a una sucursal y disponibles pueden recibir despacho
  const tecnicosData = getFullTecnicos().filter(
    (t) => t.disponible && t.id_taller !== null
  );

  const tecnicos: AdminTechOption[] = tecnicosData
    .map((tec) => {
      const carga = tec.servicios.filter((s) => {
        const estadoActual = s.historial_estados[0]?.estado || "";
        return (
          estadoActual !== "FINALIZADO" &&
          estadoActual !== "COMPLETADO" &&
          estadoActual !== "CANCELADO"
        );
      }).length;

      return {
        id_tecnico: tec.id_tecnico,
        id_taller: tec.id_taller,
        nombre: `${tec.nom_1} ${tec.apellido_1}`,
        carga,
      };
    })
    .sort((a, b) => a.carga - b.carga);

  const ordenes: AdminOrderRow[] = servicios.map((s) => ({
    id_service: s.id_service,
    id_taller: s.id_taller,
    id_tecnico: s.id_tecnico,
    clienteNombre: `${s.usuarios.nom_1} ${s.usuarios.apellido_1}`,
    tallerNombre: s.talleres?.razon_social ?? null,
    marca: s.equipos.marca,
    modelo: s.equipos.modelo,
    tipoEquipo: s.equipos.tipos_equipo?.nombre_tipo ?? "Otro",
    problema: s.problema_reportado,
    estadoActual: s.historial_estados[0]?.estado ?? "RECIBIDO",
    tecnicoNombre: s.tecnicos ? `${s.tecnicos.nom_1} ${s.tecnicos.apellido_1}` : null,
    costoTotal: Number(s.costo_total || 0),
    fechaIso: s.fecha_creacion.toISOString(),
    codigoQrEquipo: s.equipos.codigo_qr,
    codigoQrOrden: s.codigo_qr,
    pagado: Boolean(s.pagado),
  }));

  const talleresAll = getFullTalleres();
  const talleresActivosSub = talleresAll.filter((t) => isTallerSuscripcionActiva(t));
  const mrrTotal = talleresActivosSub.reduce(
    (sum, t) => sum + Number(t.suscripcion?.precio_mensual || 0),
    0
  );
  const ingresosPagados = ordenes
    .filter((o) => o.pagado)
    .reduce((sum, o) => sum + o.costoTotal, 0);
  const ingresosPendientes = ordenes
    .filter((o) => !o.pagado && o.estadoActual !== "CANCELADO")
    .reduce((sum, o) => sum + o.costoTotal, 0);

  const platformSummary: AdminPlatformSummary = {
    talleresCount: talleresAll.length,
    talleresProPartner: talleresActivosSub.length,
    mrrTotal,
    clientesCount: mockStore.usuarios.length,
    ingresosPagados,
    ingresosPendientes,
    ticketsAbiertos: getTicketsSoporte().filter((t) => t.estado !== "RESUELTO").length,
    solicitudesTechPendientes: (mockStore.solicitudes_tecnicos || []).filter(
      (x) => x.estado === "PENDIENTE"
    ).length,
  };

  async function asignarTecnico(formData: FormData) {
    "use server";

    const id_servicio = parseInt(formData.get("id_servicio") as string, 10);
    const id_tecnico = parseInt(formData.get("id_tecnico") as string, 10);

    if (isNaN(id_servicio) || isNaN(id_tecnico)) return;

    const nota = "Técnico asignado por Administración Central.";
    registrarCambioEstadoServicio({
      idServicio: id_servicio,
      nuevoEstado: "TÉCNICO ASIGNADO",
      actor: "ADMIN",
      idTecnico: id_tecnico,
      notaPersonalizada: nota,
    });

    try {
      const sb = getServiceSupabase();
      await Promise.all([
        sb.from("servicios").update({
          id_tecnico,
          updated_at: new Date().toISOString(),
        }).eq("id_service", id_servicio),
        sb.from("historial_estados").insert({
          id_servicio: id_servicio,
          estado: "TÉCNICO ASIGNADO",
          nota,
        }),
      ]);
    } catch (err) {
      console.warn("Aviso asignando técnico desde Admin en Supabase:", err);
    }

    invalidateSyncCache();
    revalidatePath("/admin");
    revalidatePath("/taller");
    revalidatePath("/tecnico");
    revalidatePath("/cliente");
    revalidatePath(`/cliente/servicio/${id_servicio}`);
  }

  return (
    <AdminDashboardClient
      ordenes={ordenes}
      tecnicos={tecnicos}
      platformSummary={platformSummary}
      asignarTecnico={asignarTecnico}
    />
  );
}
