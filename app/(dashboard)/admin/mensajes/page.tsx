import { Suspense } from "react";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import {
  buildMessagingThreads,
  getTicketsSoporte,
} from "@/lib/mock-data";
import { syncStoreWithSupabase } from "@/lib/supabase-sync";
import { getRoleHome } from "@/lib/role-home";
import AdminHelpdeskWrapper from "@/components/dashboard/AdminHelpdeskWrapper";
import type { SerializedSupportTicket } from "@/components/dashboard/SupportDeskClient";

export const dynamic = "force-dynamic";

export default async function AdminMensajesPage() {
  await syncStoreWithSupabase();
  const session = await getServerSession(authOptions);
  const user = session?.user as { id?: string; role?: string } | undefined;

  if (!user || user.role !== "ADMIN") {
    redirect(getRoleHome(user?.role));
  }

  const adminId = parseInt(user.id || "1", 10);
  const initialThreads = buildMessagingThreads("ADMIN", adminId);

  const initialTickets: SerializedSupportTicket[] = [...getTicketsSoporte()]
    .sort(
      (a, b) =>
        new Date(b.actualizado_en).getTime() - new Date(a.actualizado_en).getTime()
    )
    .map((t) => ({
      id_ticket: t.id_ticket,
      folio: t.folio,
      creador_role: t.creador_role,
      creador_id: t.creador_id,
      creador_nombre: t.creador_nombre,
      creador_email: t.creador_email,
      sucursal_nombre: t.sucursal_nombre || null,
      id_servicio: t.id_servicio ?? null,
      categoria: t.categoria,
      prioridad: t.prioridad,
      estado: t.estado,
      asunto: t.asunto,
      creado_en: new Date(t.creado_en).toISOString(),
      actualizado_en: new Date(t.actualizado_en).toISOString(),
      mensajes: t.mensajes.map((m) => ({
        id_mensaje: m.id_mensaje,
        remitente_role: m.remitente_role,
        remitente_nombre: m.remitente_nombre,
        mensaje: m.mensaje,
        nota_interna: Boolean(m.nota_interna),
        fecha_envio: new Date(m.fecha_envio).toISOString(),
      })),
    }));

  return (
    <Suspense
      fallback={
        <div className="p-8 text-xs text-muted-foreground">
          Cargando Mesa de Ayuda LinkFix HQ...
        </div>
      }
    >
      <AdminHelpdeskWrapper
        initialTickets={initialTickets}
        initialThreads={initialThreads}
      />
    </Suspense>
  );
}
