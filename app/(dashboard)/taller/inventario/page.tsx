import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import {
  getFullTalleres,
  getRefaccionesByTaller,
  getSolicitudesRefaccionesByTaller,
} from "@/lib/mock-data";
import { syncStoreWithSupabase } from "@/lib/supabase-sync";
import TallerInventarioClient from "@/components/dashboard/TallerInventarioClient";

export const dynamic = "force-dynamic";

export default async function TallerInventarioPage() {
  await syncStoreWithSupabase();
  const talleres = getFullTalleres();
  const session = await getServerSession(authOptions);
  const user = session?.user as { id?: string; role?: string } | undefined;

  if (!user?.id || user.role !== "TALLER") {
    redirect("/login");
  }

  const tallerId = parseInt(user.id, 10);
  const taller = talleres.find((t) => t.id_taller === tallerId);
  if (!taller) redirect("/login");

  const refacciones = getRefaccionesByTaller(tallerId);
  const solicitudes = getSolicitudesRefaccionesByTaller(tallerId);

  return (
    <TallerInventarioClient
      tallerNombre={taller.razon_social}
      initialRefacciones={refacciones}
      initialSolicitudes={solicitudes}
    />
  );
}
