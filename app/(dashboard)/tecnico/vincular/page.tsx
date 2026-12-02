import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { getFullTalleres, mockStore } from "@/lib/mock-data";
import { syncStoreWithSupabase } from "@/lib/supabase-sync";
import TecnicoVinculacionGateClient, {
  type VinculacionGatePayload,
} from "@/components/dashboard/TecnicoVinculacionGateClient";

export const dynamic = "force-dynamic";

export default async function TecnicoVincularPage() {
  await syncStoreWithSupabase();
  const talleres = getFullTalleres();
  const session = await getServerSession(authOptions);
  const user = session?.user as { id?: string; role?: string } | undefined;

  if (!user?.id || user.role !== "TECNICO") {
    redirect("/login");
  }

  const techId = parseInt(user.id, 10);
  const tecnico = mockStore.tecnicos.find((t) => t.id_tecnico === techId);
  if (!tecnico) {
    redirect("/login");
  }

  // Si ya fue aprobado/vinculado a un taller, ir directo a su portal operativo
  if (tecnico.id_taller) {
    redirect("/tecnico");
  }

  const misSolicitudes = (mockStore.solicitudes_tecnicos || [])
    .filter((s) => s.id_tecnico === techId)
    .sort((a, b) => b.creada_en.getTime() - a.creada_en.getTime())
    .map((s) => {
      const t = mockStore.talleres.find((x) => x.id_taller === s.id_taller);
      return {
        id_solicitud: s.id_solicitud,
        id_taller: s.id_taller,
        tallerNombre: t?.razon_social || "Sucursal LinkFix",
        mensaje: s.mensaje,
        estado: s.estado,
        creada_en: s.creada_en.toISOString(),
        respondida_en: s.respondida_en ? s.respondida_en.toISOString() : null,
        motivo_respuesta: s.motivo_respuesta || null,
      };
    });

  const initialData: VinculacionGatePayload = {
    tecnicoNombre: [tecnico.nom_1, tecnico.apellido_1].filter(Boolean).join(" "),
    tallerActual: null,
    talleresDisponibles: talleres.map((t) => ({
      id_taller: t.id_taller,
      razon_social: t.razon_social,
      direccion: t.direcciones?.calle_numero || "Villahermosa, Tabasco",
      horario: t.horario || "Lun–Sáb 09:00 – 19:00",
      telefono: t.telefono || null,
      servicioDomicilio: Boolean(t.servicio_domicilio),
      especialidades: t.especialidades || [],
      rating: t.rating_promedio_calculado,
      tecnicosCount: t._count.tecnicos,
      visibilidadActiva: t.visibilidad_activa,
      plan: t.plan_suscripcion,
    })),
    misSolicitudes,
  };

  return <TecnicoVinculacionGateClient initialData={initialData} />;
}
