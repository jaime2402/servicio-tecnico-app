import { getFullServicios, getPublicAnunciosForClientes, mockStore } from "@/lib/mock-data";
import { computeRemainingWarrantyDays } from "@/lib/order-serializer";
import { syncStoreWithSupabase } from "@/lib/supabase-sync";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import ClienteDashboardClient, {
  type ClienteOrderRow,
} from "@/components/dashboard/ClienteDashboardClient";

export const dynamic = "force-dynamic";

export default async function ClienteDashboard() {
  await syncStoreWithSupabase();
  const session = await getServerSession(authOptions);
  const user = session?.user as
    | { id: string; role: string; name?: string | null }
    | undefined;

  if (!user || user.role !== "CLIENTE") {
    redirect("/login");
  }

  const clientId = parseInt(user.id, 10);
  const misPedidos = getFullServicios().filter((s) => s.id_cliente === clientId);

  const pedidos: ClienteOrderRow[] = misPedidos.map((p) => {
    const estado = p.historial_estados[0]?.estado || "RECIBIDO";
    const isFinalizado = estado === "FINALIZADO" || estado === "COMPLETADO";
    const garantiaDiasRestantes = isFinalizado
      ? computeRemainingWarrantyDays(p.fecha_creacion, p.garantia_dias || 90)
      : 0;

    return {
      id_service: p.id_service,
      marca: p.equipos.marca,
      modelo: p.equipos.modelo,
      problema: p.problema_reportado,
      estado,
      tallerNombre: p.talleres?.razon_social || null,
      tecnico: p.tecnicos ? `${p.tecnicos.nom_1} ${p.tecnicos.apellido_1}` : null,
      costoTotal: Number(p.costo_total || 0),
      pagado: Boolean(p.pagado),
      modalidad: p.modalidad || "DOMICILIO",
      citaFecha: p.cita_fecha || null,
      citaHora: p.cita_hora || null,
      esGarantia: Boolean(p.es_garantia),
      garantiaDiasRestantes,
      fechaIso: p.fecha_creacion.toISOString(),
    };
  });

  const citasConfirmadasCount =
    pedidos.filter((p) => Boolean(p.citaFecha) && p.estado !== "FINALIZADO" && p.estado !== "CANCELADO").length +
    mockStore.citas.filter(
      (c) =>
        c.id_usuario === clientId &&
        c.estado === "CONFIRMADA" &&
        !misPedidos.some((p) => p.codigo_cita === c.codigo)
    ).length;

  const anunciosPartner = getPublicAnunciosForClientes().filter(
    (a) => a.taller.plan === "PARTNER"
  );

  return (
    <ClienteDashboardClient
      userName={user.name || "Cliente"}
      pedidos={pedidos}
      citasConfirmadasCount={citasConfirmadasCount}
      anunciosDestacados={anunciosPartner}
    />
  );
}
