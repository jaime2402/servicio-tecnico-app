import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { getConfigPlataforma, mockStore } from "@/lib/mock-data";
import { syncStoreWithSupabase } from "@/lib/supabase-sync";
import AdminConfigClient from "@/components/dashboard/AdminConfigClient";

export const dynamic = "force-dynamic";

export default async function AdminConfiguracionPage() {
  await syncStoreWithSupabase();
  const session = await getServerSession(authOptions);
  const user = session?.user as { role?: string; email?: string; name?: string } | undefined;

  if (!user) redirect("/login");
  if (user.role !== "ADMIN") {
    if (user.role === "TALLER") redirect("/taller/anuncios");
    if (user.role === "TECNICO") redirect("/tecnico");
    redirect("/cliente/anuncios");
  }

  const admin = mockStore.admins.find(
    (a) => a.email.toLowerCase() === (user.email || "").toLowerCase()
  );

  return (
    <AdminConfigClient
      initialConfig={{ ...getConfigPlataforma() }}
      adminNombre={admin?.nombre || user.name || "Administrador"}
      adminEmail={user.email || ""}
      adminNivel={admin?.nivel_privilegio || "ADMIN"}
    />
  );
}
