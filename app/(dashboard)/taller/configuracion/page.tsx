import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { getFullTalleres } from "@/lib/mock-data";
import { syncStoreWithSupabase } from "@/lib/supabase-sync";
import TallerConfigClient from "@/components/dashboard/TallerConfigClient";

export const dynamic = "force-dynamic";

export default async function TallerConfiguracionPage() {
  await syncStoreWithSupabase();
  const session = await getServerSession(authOptions);
  const user = session?.user as { id?: string; role?: string } | undefined;
  if (!user?.id || user.role !== "TALLER") {
    redirect("/login");
  }

  const tallerId = parseInt(user.id, 10);
  const taller = getFullTalleres().find((t) => t.id_taller === tallerId);
  if (!taller) redirect("/login");

  return (
    <TallerConfigClient
      initialData={{
        razon_social: taller.razon_social,
        rfc: taller.rfc,
        direccion: taller.direcciones?.calle_numero || "",
        telefono: taller.telefono || "",
        horario: taller.horario || "Lun–Sáb 09:00 – 19:00",
        tiempo_espera: taller.tiempo_espera || "15 min",
        descripcion: taller.descripcion || "",
        servicio_domicilio: Boolean(taller.servicio_domicilio),
        abierto: taller.abierto !== false,
        especialidades: taller.especialidades || ["Laptops", "Smartphones"],
      }}
    />
  );
}
