import { Suspense } from "react";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { buildMessagingThreads, getFullTalleres, mockStore } from "@/lib/mock-data";
import { syncStoreWithSupabase } from "@/lib/supabase-sync";
import MessagingWorkspaceClient from "@/components/dashboard/MessagingWorkspaceClient";

export const dynamic = "force-dynamic";

export default async function TecnicoMensajesPage() {
  await syncStoreWithSupabase();

  const session = await getServerSession(authOptions);
  const user = session?.user as { id: string; role: string } | undefined;

  if (!user || user.role !== "TECNICO") {
    redirect("/login");
  }

  getFullTalleres();
  const techId = parseInt(user.id, 10);
  const tecnicoActual = mockStore.tecnicos.find((t) => t.id_tecnico === techId);
  if (!tecnicoActual?.id_taller) {
    redirect("/tecnico/vincular");
  }

  const initialThreads = buildMessagingThreads("TECNICO", techId);

  return (
    <Suspense fallback={<div className="p-8 text-xs text-muted-foreground">Cargando centro de mensajes...</div>}>
      <MessagingWorkspaceClient userRole="TECNICO" initialThreads={initialThreads} />
    </Suspense>
  );
}
