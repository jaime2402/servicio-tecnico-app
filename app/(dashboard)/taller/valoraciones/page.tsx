import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { getFullServicios, getFullTalleres } from "@/lib/mock-data";
import { syncStoreWithSupabase } from "@/lib/supabase-sync";
import TallerValoracionesClient, {
  type TallerValoracionItem,
} from "@/components/dashboard/TallerValoracionesClient";

export const dynamic = "force-dynamic";

export default async function TallerValoracionesPage() {
  await syncStoreWithSupabase();
  const session = await getServerSession(authOptions);
  const user = session?.user as { id?: string; role?: string } | undefined;
  if (!user?.id || user.role !== "TALLER") {
    redirect("/login");
  }

  const tallerId = parseInt(user.id, 10);
  const taller = getFullTalleres().find((t) => t.id_taller === tallerId);
  if (!taller) redirect("/login");

  const serviciosTaller = getFullServicios().filter((s) => s.id_taller === tallerId);
  const resenas: TallerValoracionItem[] = serviciosTaller
    .flatMap((s) =>
      s.rese_as.map((r) => ({
        id_resena: r.id_rese_a,
        id_servicio: s.id_service,
        estrellas: Number(r.estrellas || 0),
        comentario: r.comentario || "Sin comentarios adicionales.",
        fechaIso: r.fecha_publicacion ? r.fecha_publicacion.toISOString() : null,
        clienteNombre: `${s.usuarios.nom_1} ${s.usuarios.apellido_1}`,
        equipo: `${s.equipos.marca} ${s.equipos.modelo}`,
        tecnicoNombre: s.tecnicos ? `${s.tecnicos.nom_1} ${s.tecnicos.apellido_1}` : null,
        respuestaTecnico: r.respuesta_tecnico || null,
        fechaRespuestaIso: r.fecha_respuesta ? r.fecha_respuesta.toISOString() : null,
      }))
    )
    .sort((a, b) => {
      const ta = a.fechaIso ? new Date(a.fechaIso).getTime() : 0;
      const tb = b.fechaIso ? new Date(b.fechaIso).getTime() : 0;
      return tb - ta;
    });

  return (
    <TallerValoracionesClient tallerNombre={taller.razon_social} resenas={resenas} />
  );
}
