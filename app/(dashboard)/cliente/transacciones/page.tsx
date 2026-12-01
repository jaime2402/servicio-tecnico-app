import { getFullServicios, mockStore } from "@/lib/mock-data";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { syncStoreWithSupabase } from "@/lib/supabase-sync";
import TransaccionesClient, {
  type TransaccionItem,
} from "@/components/cliente/TransaccionesClient";

export const dynamic = "force-dynamic";

export default async function HistorialTransaccionesPage({
  searchParams,
}: {
  searchParams?: Promise<{ pagar?: string }>;
}) {
  await syncStoreWithSupabase();
  const sp = searchParams ? await searchParams : undefined;
  const pagarIdRaw = sp?.pagar ? parseInt(sp.pagar, 10) : NaN;
  const initialPayOrderId = !isNaN(pagarIdRaw) ? pagarIdRaw : null;

  const session = await getServerSession(authOptions);
  const user = session?.user as { id: string; role: string } | undefined;

  if (!user || user.role !== "CLIENTE") {
    redirect("/login");
  }

  const clientId = parseInt(user.id, 10);
  const serviciosConCosto = getFullServicios().filter(
    (s) => s.id_cliente === clientId && Number(s.costo_total || 0) > 0
  );
  const usuario = mockStore.usuarios.find((u) => u.id_usuario === clientId);

  const itemsIniciales: TransaccionItem[] = serviciosConCosto.map((item) => {
    const estado = item.historial_estados[0]?.estado || "RECIBIDO";
    return {
      id_service: item.id_service,
      tallerNombre: item.talleres?.razon_social || "LinkFix Oficial",
      equipo: `${item.equipos.marca} ${item.equipos.modelo}`,
      diagnostico: item.diagnostico_tecnico || item.problema_reportado,
      fechaIso: item.fecha_creacion.toISOString(),
      costoTotal: Number(item.costo_total || 0),
      estadoServicio: estado,
      pagado:
        typeof item.pagado === "boolean"
          ? item.pagado
          : estado === "FINALIZADO" || estado === "COMPLETADO",
      metodoPago: item.metodo_pago || "Tarjeta",
      facturaSolicitada: Boolean(item.factura_solicitada),
      facturaFolio: item.factura_folio || null,
      desglose: item.cotizacion_desglose || [],
    };
  });

  return (
    <TransaccionesClient
      itemsIniciales={itemsIniciales}
      datosFiscales={usuario?.datos_fiscales || null}
      metodosIniciales={usuario?.metodos_pago || []}
      initialPayOrderId={initialPayOrderId}
    />
  );
}
