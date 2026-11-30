import {
  getConfigPlataforma,
  getFullServicios,
  getFullTalleres,
  mockStore,
} from "@/lib/mock-data";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { syncStoreWithSupabase } from "@/lib/supabase-sync";
import TecnicoHistorialClient, {
  type TecnicoHistorialItem,
} from "@/components/dashboard/TecnicoHistorialClient";

export const dynamic = "force-dynamic";

export default async function HistorialReparacionesTecnicoPage() {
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

  const serviciosTotales = getFullServicios().filter(
    (s) => s.id_tecnico === techId
  );

  const cerrados: TecnicoHistorialItem[] = serviciosTotales
    .filter((servicio) => {
      const estadoActual = (servicio.historial_estados[0]?.estado || "").toUpperCase();
      return (
        estadoActual === "FINALIZADO" ||
        estadoActual === "COMPLETADO" ||
        estadoActual === "CANCELADO"
      );
    })
    .map((servicio) => {
      const resena = servicio.rese_as[0] || null;
      const fechaCierre = servicio.historial_estados[0]?.fecha_hora;
      return {
        id_service: servicio.id_service,
        marca: servicio.equipos.marca,
        modelo: servicio.equipos.modelo,
        clienteNombre: `${servicio.usuarios.nom_1} ${servicio.usuarios.apellido_1}`,
        direccion: servicio.direcciones.calle_numero,
        problemaReportado: servicio.problema_reportado,
        diagnosticoTecnico: servicio.diagnostico_tecnico,
        costoTotal: Number(servicio.costo_total || 0),
        pagado: Boolean(servicio.pagado),
        esGarantia: Boolean(servicio.es_garantia),
        estadoActual: (servicio.historial_estados[0]?.estado || "FINALIZADO").toUpperCase(),
        fechaCierreIso: fechaCierre ? new Date(fechaCierre).toISOString() : null,
        codigoQrEquipo: servicio.equipos.codigo_qr,
        estrellas: resena ? resena.estrellas : null,
        comentarioResena: resena ? resena.comentario : null,
      };
    });

  const cfg = getConfigPlataforma();

  return (
    <TecnicoHistorialClient
      items={cerrados}
      baseCommissionPct={cfg.comision_base_pct}
      bonusCommissionPct={cfg.comision_bono_pct}
    />
  );
}
