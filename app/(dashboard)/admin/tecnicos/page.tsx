import { getFullTalleres, getFullTecnicos, mockStore } from "@/lib/mock-data";
import { syncStoreWithSupabase } from "@/lib/supabase-sync";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { getRoleHome } from "@/lib/role-home";
import AdminTecnicosClient, {
  type AdminPendingRequestItem,
  type AdminTechnicianCardItem,
} from "@/components/dashboard/AdminTecnicosClient";

export const dynamic = "force-dynamic";

export default async function AdminTecnicosPage() {
  await syncStoreWithSupabase();
  const talleres = getFullTalleres();
  const session = await getServerSession(authOptions);
  const user = session?.user as { id: string; role: string } | undefined;

  if (!user || user.role !== "ADMIN") {
    redirect(getRoleHome(user?.role));
  }

  const tecnicosData = getFullTecnicos();
  const allSolicitudes = mockStore.solicitudes_tecnicos || [];

  const tecnicos: AdminTechnicianCardItem[] = tecnicosData.map((tec) => {
    const especialidades = tec.tecnico_especialidad.map((te) => te.especialidades.nombre);
    const serviciosActivos = tec.servicios
      .filter((s) => {
        const estadoActual = s.historial_estados[0]?.estado || "";
        return (
          estadoActual !== "FINALIZADO" &&
          estadoActual !== "COMPLETADO" &&
          estadoActual !== "CANCELADO"
        );
      })
      .map((s) => ({
        id_service: s.id_service,
        marca: s.equipos.marca,
        modelo: s.equipos.modelo,
        estado: s.historial_estados[0]?.estado || "EN PROCESO",
      }));

    const resenas = tec.servicios.flatMap((s) => s.rese_as);
    const rating =
      resenas.length > 0
        ? resenas.reduce((acc, r) => acc + (r.estrellas || 0), 0) / resenas.length
        : 4.9;

    const pendingReq = allSolicitudes.find(
      (sol) => sol.id_tecnico === tec.id_tecnico && sol.estado === "PENDIENTE"
    );
    const pendingTallerName = pendingReq
      ? mockStore.talleres.find((t) => t.id_taller === pendingReq.id_taller)?.razon_social || null
      : null;

    return {
      id_tecnico: tec.id_tecnico,
      nombre: `${tec.nom_1} ${tec.apellido_1}`,
      iniciales: `${tec.nom_1?.[0] ?? "T"}${tec.apellido_1?.[0] ?? ""}`.toUpperCase(),
      email: tec.email,
      disponible: Boolean(tec.disponible),
      idTaller: tec.id_taller ?? null,
      tallerNombre: tec.talleres?.razon_social || null,
      pendingTallerNombre: pendingTallerName,
      especialidades,
      serviciosActivos,
      rating: Number(rating.toFixed(1)),
      totalResenas: resenas.length,
    };
  });

  const solicitudesPendientes: AdminPendingRequestItem[] = allSolicitudes
    .filter((sol) => sol.estado === "PENDIENTE")
    .sort((a, b) => b.creada_en.getTime() - a.creada_en.getTime())
    .map((sol) => {
      const tec = mockStore.tecnicos.find((t) => t.id_tecnico === sol.id_tecnico);
      const tal = mockStore.talleres.find((t) => t.id_taller === sol.id_taller);
      return {
        id_solicitud: sol.id_solicitud,
        id_tecnico: sol.id_tecnico,
        tecnicoNombre: tec ? `${tec.nom_1} ${tec.apellido_1}` : "Especialista",
        tecnicoEmail: tec?.email || "",
        id_taller: sol.id_taller,
        tallerNombre: tal?.razon_social || "Sucursal",
        mensaje: sol.mensaje,
        creada_en: sol.creada_en.toISOString(),
      };
    });

  const talleresOptions = talleres.map((t) => ({
    id_taller: t.id_taller,
    razon_social: t.razon_social,
  }));

  return (
    <AdminTecnicosClient
      tecnicos={tecnicos}
      solicitudesPendientes={solicitudesPendientes}
      talleresOptions={talleresOptions}
    />
  );
}
