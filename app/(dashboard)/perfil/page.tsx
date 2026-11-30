import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function LegacyPerfilRedirectPage() {
  const session = await getServerSession(authOptions);
  const user = session?.user as { role?: string } | undefined;

  if (!user?.role) {
    redirect("/login");
  }
  if (user.role === "TECNICO") {
    redirect("/tecnico/perfil");
  }
  if (user.role === "TALLER") {
    redirect("/taller/configuracion");
  }
  if (user.role === "CLIENTE") {
    redirect("/cliente/perfil");
  }
  redirect("/admin/configuracion");
}
