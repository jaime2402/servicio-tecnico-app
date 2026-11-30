import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import {
  getFullServicios,
  getFullTalleres,
  getFullTecnicos,
  mockStore,
} from "@/lib/mock-data";
import { syncStoreWithSupabase } from "@/lib/supabase-sync";
import TallerDashboardClient, {
  type TallerOrderRow,
  type TallerTechOption,
} from "@/components/dashboard/TallerDashboardClient";

export const dynamic = "force-dynamic";

export default async function TallerDashboardPage() {
  await syncStoreWithSupabase();
  const session = await getServerSession(authOptions);
  const user = session?.user as { id?: string; role?: string } | undefined;
  if (!user?.id || user.role !== "TALLER") {
    redirect("/login");
  }

  const tallerId = parseInt(user.id, 10);
  const taller = getFullTalleres().find((t) => t.id_taller === tallerId);
  if (!taller) {
    redirect("/login");
  }

  const misOrdenesRaw = getFullServicios().filter((s) => s.id_taller === tallerId);
  const ordenes: TallerOrderRow[] = misOrdenesRaw.map((s) => ({
    id_service: s.id_service,
    marca: s.equipos.marca,
    modelo: s.equipos.modelo,
    clienteNombre: `${s.usuarios.nom_1} ${s.usuarios.apellido_1}`,
    problema: s.problema_reportado,
    estadoActual: s.historial_estados[0]?.estado || "RECIBIDO",
    costoTotal: Number(s.costo_total || 0),
    pagado: Boolean(s.pagado),
    modalidad: s.modalidad || "DOMICILIO",
    idTecnico: s.id_tecnico,
    tecnicoNombre: s.tecnicos ? `${s.tecnicos.nom_1} ${s.tecnicos.apellido_1}` : null,
    fechaIso: s.fecha_creacion.toISOString(),
  }));

  const tecnicos: TallerTechOption[] = getFullTecnicos()
    .filter((t) => t.id_taller === tallerId)
    .map((t) => ({
      id_tecnico: t.id_tecnico,
      nombre: `${t.nom_1} ${t.apellido_1}`,
      disponible: Boolean(t.disponible),
    }));

  const misAnuncios = (mockStore.anuncios || []).filter((a) => a.id_taller === tallerId);
  const vistasTotales = misAnuncios.reduce((acc, a) => acc + a.vistas, 0);
  const clicsTotales = misAnuncios.reduce((acc, a) => acc + a.clics, 0);
  const solicitudesPendientes = (mockStore.solicitudes_tecnicos || []).filter(
    (s) => s.id_taller === tallerId && s.estado === "PENDIENTE"
  ).length;

  return (
    <TallerDashboardClient
      tallerNombre={taller.razon_social}
      nombreDueno={taller.nombre_dueno || "Encargado"}
      planActual={taller.plan_suscripcion}
      visibilidadActiva={taller.visibilidad_activa}
      anunciosActivosCount={taller.anuncios_activos_count}
      vistasTotales={vistasTotales}
      clicsTotales={clicsTotales}
      solicitudesPendientes={solicitudesPendientes}
      ordenes={ordenes}
      tecnicos={tecnicos}
    />
  );
}
