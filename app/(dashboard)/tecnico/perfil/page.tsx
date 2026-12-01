import { getFullTecnicos, mockStore } from "@/lib/mock-data";
import { syncStoreWithSupabase } from "@/lib/supabase-sync";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import TecnicoPerfilClient, {
  type TecnicoPerfilData,
} from "@/components/dashboard/TecnicoPerfilClient";

export const dynamic = "force-dynamic";

export default async function TecnicoPerfilPage({
  searchParams,
}: {
  searchParams?: Promise<{ tab?: string }>;
}) {
  const session = await getServerSession(authOptions);
  const user = session?.user as { id?: string; role?: string } | undefined;

  if (!user?.id || user.role !== "TECNICO") {
    redirect("/login");
  }

  const sp = searchParams ? await searchParams : undefined;
  const tabRaw = (sp?.tab || "").toUpperCase();
  const initialTab =
    tabRaw === "TALLER" ||
    tabRaw === "APARIENCIA" ||
    tabRaw === "DATOS" ||
    tabRaw === "SEGURIDAD"
      ? (tabRaw as "TALLER" | "APARIENCIA" | "DATOS" | "SEGURIDAD")
      : "RATING";

  await syncStoreWithSupabase();

  const tecnico = getFullTecnicos().find(
    (t) => t.id_tecnico === parseInt(user.id!, 10)
  );

  if (!tecnico) {
    return (
      <div className="max-w-4xl mx-auto p-6">
        <div className="rounded-2xl border border-border bg-card p-10 text-center space-y-2">
          <p className="text-base font-bold text-foreground">Técnico no encontrado</p>
          <p className="text-xs text-muted-foreground">
            Verifica tu sesión activa e intenta nuevamente.
          </p>
        </div>
      </div>
    );
  }

  const resenas = tecnico.servicios
    .flatMap((servicio) =>
      servicio.rese_as.map((res) => ({
        id: res.id_rese_a,
        id_servicio: servicio.id_service,
        estrellas: res.estrellas || 0,
        comentario: res.comentario || "Sin comentarios adicionales",
        fecha: res.fecha_publicacion ? res.fecha_publicacion.toISOString() : null,
        respuestaTecnico: res.respuesta_tecnico || null,
        fechaRespuesta: res.fecha_respuesta ? res.fecha_respuesta.toISOString() : null,
        cliente: `${servicio.usuarios.nom_1} ${servicio.usuarios.apellido_1}`,
        equipo: `${servicio.equipos.marca} ${servicio.equipos.modelo}`,
      }))
    )
    .sort((a, b) => new Date(b.fecha || 0).getTime() - new Date(a.fecha || 0).getTime());

  const initialProfile: TecnicoPerfilData = {
    id_tecnico: tecnico.id_tecnico,
    nom_1: tecnico.nom_1,
    nom_2: tecnico.nom_2 || "",
    apellido_1: tecnico.apellido_1,
    apellido_2: tecnico.apellido_2 || "",
    email: tecnico.email,
    telefono: tecnico.telefono || "",
    bio: tecnico.bio || "",
    disponible: Boolean(tecnico.disponible),
    idTaller: tecnico.id_taller ?? null,
    tallerNombre: tecnico.talleres?.razon_social || "Sin taller asignado",
    especialidadIds: tecnico.especialidadIds,
    todasEspecialidades: mockStore.especialidades.map((e) => ({
      id_especialidad: e.id_especialidad,
      nombre: e.nombre,
    })),
    totalServicios: tecnico.servicios.length,
    serviciosFinalizados: tecnico.servicios.filter((s) => {
      const st = s.historial_estados[0]?.estado || "";
      return st === "FINALIZADO" || st === "COMPLETADO";
    }).length,
    resenas,
  };

  return <TecnicoPerfilClient initialProfile={initialProfile} initialTab={initialTab} />;
}
