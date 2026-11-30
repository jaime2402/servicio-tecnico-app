import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import {
  getConfigPlataforma,
  getFullTalleres,
  getFullTecnicos,
  getSolicitudesRefaccionesByTaller,
  mockStore,
} from "@/lib/mock-data";
import { syncStoreWithSupabase } from "@/lib/supabase-sync";
import TallerTecnicosClient, {
  type TallerJoinRequestItem,
  type TallerPartRequestItem,
  type TallerTeamMemberItem,
} from "@/components/dashboard/TallerTecnicosClient";

export const dynamic = "force-dynamic";

export default async function TallerTecnicosPage() {
  await syncStoreWithSupabase();
  const session = await getServerSession(authOptions);
  const user = session?.user as { id?: string; role?: string } | undefined;
  if (!user?.id || user.role !== "TALLER") {
    redirect("/login");
  }

  const tallerId = parseInt(user.id, 10);
  const taller = getFullTalleres().find((t) => t.id_taller === tallerId);
  if (!taller) redirect("/login");

  const equipo: TallerTeamMemberItem[] = getFullTecnicos()
    .filter((t) => t.id_taller === tallerId)
    .map((t) => {
      const resenas = t.servicios.flatMap((s) => s.rese_as);
      const promedio =
        resenas.length > 0
          ? resenas.reduce((acc, r) => acc + r.estrellas, 0) / resenas.length
          : 5.0;
      const activas = t.servicios.filter((s) => {
        const st = s.historial_estados[0]?.estado || "";
        return st !== "FINALIZADO" && st !== "COMPLETADO" && st !== "CANCELADO";
      }).length;
      const cerradas = t.servicios.filter((s) => {
        const st = s.historial_estados[0]?.estado || "";
        return st === "FINALIZADO" || st === "COMPLETADO";
      });
      const facturacionCerrada = cerradas.reduce(
        (acc, s) => acc + (s.es_garantia ? 0 : Number(s.costo_total || 0)),
        0
      );
      const cfg = getConfigPlataforma();
      const bonoCalidad = resenas.length > 0 && promedio >= 4.8;
      const pct = bonoCalidad ? cfg.comision_bono_pct : cfg.comision_base_pct;
      const comisionEstimada = Math.round(facturacionCerrada * (pct / 100));
      return {
        id_tecnico: t.id_tecnico,
        nombre: `${t.nom_1} ${t.apellido_1}`,
        email: t.email,
        telefono: t.telefono || null,
        disponible: Boolean(t.disponible),
        especialidades: t.tecnico_especialidad.map((e) => e.especialidades.nombre),
        ordenesActivas: activas,
        totalServicios: t.servicios.length,
        rating: Number(promedio.toFixed(1)),
        facturacionCerrada,
        comisionEstimada,
        bonoCalidad,
      };
    });

  const solicitudes: TallerJoinRequestItem[] = (mockStore.solicitudes_tecnicos || [])
    .filter((sol) => sol.id_taller === tallerId)
    .sort((a, b) => b.creada_en.getTime() - a.creada_en.getTime())
    .map((sol) => {
      const tec = mockStore.tecnicos.find((t) => t.id_tecnico === sol.id_tecnico);
      const esps = (tec?.especialidadIds || [])
        .map((id) => mockStore.especialidades.find((e) => e.id_especialidad === id)?.nombre)
        .filter((n): n is string => Boolean(n));
      return {
        id_solicitud: sol.id_solicitud,
        id_tecnico: sol.id_tecnico,
        tecnicoNombre: tec ? `${tec.nom_1} ${tec.apellido_1}` : "Especialista",
        tecnicoEmail: tec?.email || "",
        tecnicoTelefono: tec?.telefono || null,
        especialidades: esps,
        mensaje: sol.mensaje,
        estado: sol.estado,
        motivo_respuesta: sol.motivo_respuesta || null,
        creada_en: sol.creada_en.toISOString(),
      };
    });

  const solicitudesRefacciones: TallerPartRequestItem[] =
    getSolicitudesRefaccionesByTaller(tallerId);

  return (
    <TallerTecnicosClient
      tallerNombre={taller.razon_social}
      initialInviteCode={taller.codigo_invitacion || `LFX-TAL-${tallerId}`}
      equipo={equipo}
      solicitudes={solicitudes}
      solicitudesRefacciones={solicitudesRefacciones}
      todasEspecialidades={mockStore.especialidades.map((e) => ({
        id_especialidad: e.id_especialidad,
        nombre: e.nombre,
      }))}
    />
  );
}
