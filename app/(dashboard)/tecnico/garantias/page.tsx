import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { getFullServicios, getFullTalleres, mockStore } from "@/lib/mock-data";
import { computeRemainingWarrantyDays } from "@/lib/order-serializer";
import { syncStoreWithSupabase } from "@/lib/supabase-sync";
import TecnicoGarantiasClient from "@/components/dashboard/TecnicoGarantiasClient";

export const dynamic = "force-dynamic";

export interface TecnicoGarantiaItem {
  id_service: number;
  marca: string;
  modelo: string;
  tipoEquipo: string;
  clienteNombre: string;
  telefonoCliente: string | null;
  problemaReportado: string;
  diagnosticoTecnico: string | null;
  costoTotal: number;
  esGarantia: boolean;
  idServicioOrigen: number | null;
  codigoQrEquipo: string;
  fechaFinalizacionIso: string;
  garantiaDiasTotal: number;
  garantiaDiasRestantes: number;
  garantiaActiva: boolean;
  fechaVencimientoIso: string;
  tieneReclamoAbierto: boolean;
  reclamoFolio: number | null;
}

export default async function TecnicoGarantiasPage() {
  await syncStoreWithSupabase();
  getFullTalleres();

  const session = await getServerSession(authOptions);
  const user = session?.user as { id?: string; role?: string } | undefined;

  if (!user?.id || user.role !== "TECNICO") {
    redirect("/login");
  }

  const techId = parseInt(user.id, 10);
  const tecnico = mockStore.tecnicos.find((t) => t.id_tecnico === techId);
  if (!tecnico?.id_taller) {
    redirect("/tecnico/vincular");
  }

  const todosServicios = getFullServicios();

  // 1. Trabajos finalizados por este especialista
  const finalizados = todosServicios.filter((s) => {
    if (s.id_tecnico !== techId) return false;
    const st = (s.historial_estados[0]?.estado || "").toUpperCase();
    return st === "FINALIZADO" || st === "COMPLETADO";
  });

  // 2. Reclamos o garantías activas
  const reclamos = todosServicios.filter((s) => s.es_garantia && s.id_servicio_origen);

  const items: TecnicoGarantiaItem[] = finalizados.map((s) => {
    const fechaCierre = s.historial_estados[0]?.fecha_hora || s.fecha_creacion;
    const diasTotal = s.garantia_dias || 90;
    const diasRestantes = computeRemainingWarrantyDays(fechaCierre, diasTotal);
    const garantiaActiva = diasRestantes > 0;
    const fechaVence = new Date(fechaCierre.getTime() + diasTotal * 86400000);

    const reclamoAsociado = reclamos.find((r) => r.id_servicio_origen === s.id_service);
    const tieneReclamoAbierto = Boolean(
      reclamoAsociado &&
        !["FINALIZADO", "COMPLETADO", "CANCELADO"].includes(
          (reclamoAsociado.historial_estados[0]?.estado || "").toUpperCase()
        )
    );

    return {
      id_service: s.id_service,
      marca: s.equipos.marca,
      modelo: s.equipos.modelo,
      tipoEquipo: s.equipos.tipos_equipo?.nombre_tipo || "Dispositivo",
      clienteNombre: `${s.usuarios.nom_1} ${s.usuarios.apellido_1}`,
      telefonoCliente: s.usuarios.telefono || null,
      problemaReportado: s.problema_reportado,
      diagnosticoTecnico: s.diagnostico_tecnico,
      costoTotal: Number(s.costo_total || 0),
      esGarantia: Boolean(s.es_garantia),
      idServicioOrigen: s.id_servicio_origen || null,
      codigoQrEquipo: s.equipos.codigo_qr,
      fechaFinalizacionIso: fechaCierre.toISOString(),
      garantiaDiasTotal: diasTotal,
      garantiaDiasRestantes: diasRestantes,
      garantiaActiva,
      fechaVencimientoIso: fechaVence.toISOString(),
      tieneReclamoAbierto,
      reclamoFolio: reclamoAsociado ? reclamoAsociado.id_service : null,
    };
  });

  return (
    <TecnicoGarantiasClient
      items={items}
      tecnicoNombre={`${tecnico.nom_1} ${tecnico.apellido_1}`}
    />
  );
}
