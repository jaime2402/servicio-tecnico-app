import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { getPublicAnunciosForClientes } from "@/lib/mock-data";
import ClienteAnunciosClient from "@/components/dashboard/ClienteAnunciosClient";

export const dynamic = "force-dynamic";

export default async function ClienteAnunciosPage() {
  const session = await getServerSession(authOptions);
  const user = session?.user as { id?: string; role?: string } | undefined;

  if (!user || user.role !== "CLIENTE") {
    redirect("/login");
  }

  const anuncios = getPublicAnunciosForClientes();

  return <ClienteAnunciosClient anuncios={anuncios} />;
}
