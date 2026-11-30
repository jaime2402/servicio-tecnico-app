import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { mockStore, getFullServicios } from "@/lib/mock-data";
import { computeRemainingWarrantyDays } from "@/lib/order-serializer";
import { syncStoreWithSupabase } from "@/lib/supabase-sync";
import EquiposGarantiasClient, {
  type ClientDeviceCard,
} from "@/components/cliente/EquiposGarantiasClient";

export const dynamic = "force-dynamic";

export default async function ClienteEquiposPage() {
  await syncStoreWithSupabase();

  const session = await getServerSession(authOptions);
  const user = session?.user as
    | { id: string; role: string; name?: string | null }
    | undefined;

  if (!user || user.role !== "CLIENTE") {
    redirect("/login");
  }

  const userId = parseInt(user.id, 10);
  const usuario = mockStore.usuarios.find((u) => u.id_usuario === userId);
  const titularNombre = usuario
    ? `${usuario.nom_1} ${usuario.apellido_1}`
    : user.name || "Titular LinkFix";

  const allServicios = getFullServicios().filter((s) => s.id_cliente === userId);

  const equiposIniciales: ClientDeviceCard[] = mockStore.equipos
    .filter((e) => e.id_usuario === userId)
    .map((eq) => {
      const tipo = mockStore.tipos_equipo.find((t) => t.id_tipo === eq.id_tipo);
      const servs = allServicios.filter((s) => s.id_equipo === eq.id_equipo);
      const ultimo = servs[0];
      const ultimoEstado = ultimo?.historial_estados[0]?.estado || null;
      const finalizado = servs.find(
        (s) =>
          s.historial_estados[0]?.estado === "FINALIZADO" ||
          s.historial_estados[0]?.estado === "COMPLETADO"
      );

      let garantiaActiva = false;
      let diasRestantes = 0;
      let garantiaVenceIso: string | null = null;

      if (finalizado) {
        const totalGarantia = finalizado.garantia_dias || 90;
        diasRestantes = computeRemainingWarrantyDays(
          finalizado.fecha_creacion,
          totalGarantia
        );
        garantiaActiva = diasRestantes > 0;
        garantiaVenceIso = new Date(
          finalizado.fecha_creacion.getTime() + totalGarantia * 86400000
        ).toISOString();
      }

      const enTaller = servs.some((s) => {
        const st = (s.historial_estados[0]?.estado || "").toUpperCase();
        return st !== "FINALIZADO" && st !== "COMPLETADO" && st !== "CANCELADO";
      });

      return {
        id_equipo: eq.id_equipo,
        id_tipo: eq.id_tipo,
        tipoNombre: tipo?.nombre_tipo || "Dispositivo",
        marca: eq.marca,
        modelo: eq.modelo,
        numero_serie: eq.numero_serie,
        codigo_qr: eq.codigo_qr,
        descripcion: eq.descripcion,
        totalServicios: servs.length,
        ultimoEstado,
        enTaller,
        garantiaActiva,
        diasRestantes,
        garantiaVenceIso,
        ultimoTicketId: ultimo?.id_service ?? null,
        historialServicios: servs.map((s) => ({
          id_service: s.id_service,
          estado: s.historial_estados[0]?.estado || "RECIBIDO",
          problema: s.problema_reportado,
          diagnostico: s.diagnostico_tecnico,
          costoTotal: Number(s.costo_total || 0),
          tallerNombre: s.talleres?.razon_social || "Centro LinkFix",
          fechaIso: s.fecha_creacion.toISOString(),
        })),
      };
    });

  return (
    <EquiposGarantiasClient
      equiposIniciales={equiposIniciales}
      titularNombre={titularNombre}
    />
  );
}
