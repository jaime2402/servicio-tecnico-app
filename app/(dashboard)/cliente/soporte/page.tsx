import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { getFullServicios, getTicketsSoporte } from "@/lib/mock-data";
import { getRoleHome } from "@/lib/role-home";
import { syncStoreWithSupabase } from "@/lib/supabase-sync";
import SupportDeskClient, {
  type SerializedSupportTicket,
} from "@/components/dashboard/SupportDeskClient";

export const dynamic = "force-dynamic";

export default async function ClienteSoportePage() {
  await syncStoreWithSupabase();

  const session = await getServerSession(authOptions);
  const user = session?.user as { id?: string; role?: string } | undefined;

  if (!user || user.role !== "CLIENTE") {
    redirect(getRoleHome(user?.role));
  }

  const userId = parseInt(user.id || "0", 10);
  const initialTickets: SerializedSupportTicket[] = getTicketsSoporte()
    .filter((t) => t.creador_role === "CLIENTE" && t.creador_id === userId)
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
      mensajes: t.mensajes
        .filter((m) => !m.nota_interna)
        .map((m) => ({
          id_mensaje: m.id_mensaje,
          remitente_role: m.remitente_role,
          remitente_nombre: m.remitente_nombre,
          mensaje: m.mensaje,
          nota_interna: false,
          fecha_envio: new Date(m.fecha_envio).toISOString(),
        })),
    }));

  const ordenesDisponibles = getFullServicios()
    .filter((s) => s.id_cliente === userId)
    .slice(0, 15)
    .map((s) => ({
      id_service: s.id_service,
      label: `#${s.id_service} · ${s.equipos.marca} ${s.equipos.modelo} (${s.historial_estados[0]?.estado || "RECIBIDO"})`,
    }));

  return (
    <SupportDeskClient
      userRole="CLIENTE"
      initialTickets={initialTickets}
      ordenesDisponibles={ordenesDisponibles}
    />
  );
}
