import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import {
  getFullServicios,
  getFullTalleres,
  getRefaccionesByTaller,
  getSolicitudesRefaccionesByTaller,
  mockStore,
} from "@/lib/mock-data";
import { syncStoreWithSupabase } from "@/lib/supabase-sync";
import TecnicoRefaccionesClient from "@/components/dashboard/TecnicoRefaccionesClient";

export const dynamic = "force-dynamic";

export default async function TecnicoRefaccionesPage() {
  await syncStoreWithSupabase();
  const talleres = getFullTalleres();
  const session = await getServerSession(authOptions);
  const user = session?.user as { id?: string; role?: string } | undefined;

  if (!user?.id || user.role !== "TECNICO") {
    redirect("/login");
  }

  const techId = parseInt(user.id, 10);
  const tecnico = mockStore.tecnicos.find((t) => t.id_tecnico === techId);
  if (!tecnico?.id_taller) {
    redirect("/tecnico/vincular");
  }

  const taller = talleres.find((t) => t.id_taller === tecnico.id_taller);
  const refacciones = getRefaccionesByTaller(tecnico.id_taller);
  const solicitudes = getSolicitudesRefaccionesByTaller(tecnico.id_taller);

  const misOrdenesActivas = getFullServicios()
    .filter((s) => {
      if (s.id_tecnico !== techId) return false;
      const st = (s.historial_estados[0]?.estado || "").toUpperCase();
      return st !== "FINALIZADO" && st !== "COMPLETADO" && st !== "CANCELADO";
    })
    .map((s) => ({
      id_service: s.id_service,
      equipo: `${s.equipos.marca} ${s.equipos.modelo}`,
      cliente: `${s.usuarios.nom_1} ${s.usuarios.apellido_1}`,
      estado: s.historial_estados[0]?.estado || "TÉCNICO ASIGNADO",
    }));

  return (
    <TecnicoRefaccionesClient
      tallerNombre={taller?.razon_social || "Sucursal LinkFix"}
      initialRefacciones={refacciones}
      initialSolicitudes={solicitudes}
      misOrdenesActivas={misOrdenesActivas}
    />
  );
}
