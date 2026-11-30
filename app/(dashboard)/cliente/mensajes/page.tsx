import { Suspense } from "react";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { buildMessagingThreads } from "@/lib/mock-data";
import MessagingWorkspaceClient from "@/components/dashboard/MessagingWorkspaceClient";

export const dynamic = "force-dynamic";

export default async function ClienteMensajesPage() {
  const session = await getServerSession(authOptions);
  const user = session?.user as { id: string; role: string } | undefined;

  if (!user || user.role !== "CLIENTE") {
    redirect("/login");
  }

  const userId = parseInt(user.id, 10);
  const initialThreads = buildMessagingThreads("CLIENTE", userId);

  return (
    <Suspense fallback={<div className="p-8 text-xs text-muted-foreground">Cargando centro de mensajes...</div>}>
      <MessagingWorkspaceClient userRole="CLIENTE" initialThreads={initialThreads} />
    </Suspense>
  );
}
