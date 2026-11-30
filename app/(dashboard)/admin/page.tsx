import {
  getFullServicios,
  getFullTecnicos,
  registrarCambioEstadoServicio,
} from "@/lib/mock-data";
import { revalidatePath } from "next/cache";
import AdminDashboardClient, {
  type AdminOrderRow,
  type AdminTechOption,
} from "@/components/dashboard/AdminDashboardClient";

export default async function AdminDashboard() {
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
  }));

  async function asignarTecnico(formData: FormData) {
    "use server";

    const id_servicio = parseInt(formData.get("id_servicio") as string, 10);
    const id_tecnico = parseInt(formData.get("id_tecnico") as string, 10);

    if (isNaN(id_servicio) || isNaN(id_tecnico)) return;

    registrarCambioEstadoServicio({
      idServicio: id_servicio,
      nuevoEstado: "TÉCNICO ASIGNADO",
      actor: "ADMIN",
      idTecnico: id_tecnico,
    });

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
      asignarTecnico={asignarTecnico}
    />
  );
}
