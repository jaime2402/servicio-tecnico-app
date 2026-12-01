import { NextResponse } from "next/server";
import { getFullServicios, resolveVerificationCode } from "@/lib/mock-data";
import { syncStoreWithSupabase } from "@/lib/supabase-sync";

function sanitizePublicService(
  s: ReturnType<typeof getFullServicios>[number]
) {
  const titularInicial = s.usuarios
    ? `${s.usuarios.nom_1} ${s.usuarios.apellido_1.charAt(0)}.`
    : "Titular verificado";

  return {
    id_service: s.id_service,
    codigo_qr: s.codigo_qr,
    problema_reportado: s.problema_reportado,
    diagnostico_tecnico: s.diagnostico_tecnico,
    costo_total: s.costo_total,
    pagado: Boolean(s.pagado),
    garantia_dias: s.garantia_dias ?? 90,
    es_garantia: Boolean(s.es_garantia),
    modalidad: s.modalidad || "TALLER",
    fecha_creacion: new Date(s.fecha_creacion).toISOString(),
    titular: titularInicial,
    equipo: {
      id_equipo: s.equipos.id_equipo,
      marca: s.equipos.marca,
      modelo: s.equipos.modelo,
      numero_serie: s.equipos.numero_serie,
      codigo_qr: s.equipos.codigo_qr,
      tipo: s.equipos.tipos_equipo?.nombre_tipo || "Dispositivo",
    },
    taller: s.talleres
      ? {
          id_taller: s.talleres.id_taller,
          razon_social: s.talleres.razon_social,
          horario: s.talleres.horario || "Lun–Sáb 09:00 – 19:00",
          telefono: s.talleres.telefono || null,
        }
      : null,
    tecnico: s.tecnicos
      ? `${s.tecnicos.nom_1} ${s.tecnicos.apellido_1.charAt(0)}.`
      : null,
    historial_estados: s.historial_estados.map((h) => ({
      id_historial: h.id_historial,
      estado: h.estado,
      fecha_hora: new Date(h.fecha_hora).toISOString(),
      detalle: h.detalle || null,
    })),
  };
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ codigo: string }> }
) {
  await syncStoreWithSupabase();
  const { codigo } = await params;
  const match = resolveVerificationCode(codigo);

  if (!match) {
    return NextResponse.json(
      { valid: false, error: "Código QR o identificador no encontrado" },
      { status: 404 }
    );
  }

  const verifiedAt = new Date().toISOString();

  if (match.kind === "CITA") {
    return NextResponse.json({
      valid: true,
      verifiedAt,
      kind: "CITA",
      codigoConsultado: match.codigoConsultado,
      cita: {
        id_cita: match.cita.id_cita,
        codigo: match.cita.codigo,
        modalidad: match.cita.modalidad,
        dispositivo: match.cita.dispositivo,
        falla: match.cita.falla,
        fecha: match.cita.fecha,
        hora: match.cita.hora,
        estimado_min: match.cita.estimado_min,
        estimado_max: match.cita.estimado_max,
        estado: match.cita.estado,
      },
      taller: match.taller
        ? {
            id_taller: match.taller.id_taller,
            razon_social: match.taller.razon_social,
            horario: match.taller.horario || "Lun–Sáb 09:00 – 19:00",
            telefono: match.taller.telefono || null,
          }
        : null,
    });
  }

  if (match.kind === "EQUIPO") {
    const parts = match.equipo.propietarioNombre.trim().split(/\s+/);
    const maskedOwner =
      parts.length > 1
        ? `${parts[0]} ${parts[1].charAt(0)}.`
        : parts[0] || "Titular";

    return NextResponse.json({
      valid: true,
      verifiedAt,
      kind: "EQUIPO",
      codigoConsultado: match.codigoConsultado,
      garantiaActiva: match.garantiaActiva,
      diasRestantes: match.diasRestantes,
      equipo: {
        id_equipo: match.equipo.id_equipo,
        marca: match.equipo.marca,
        modelo: match.equipo.modelo,
        numero_serie: match.equipo.numero_serie,
        codigo_qr: match.equipo.codigo_qr,
        tipoNombre: match.equipo.tipoNombre,
        propietario: maskedOwner,
      },
      servicios: match.servicios.map(sanitizePublicService),
    });
  }

  return NextResponse.json({
    valid: true,
    verifiedAt,
    kind: match.kind,
    codigoConsultado: match.codigoConsultado,
    garantiaActiva: match.garantiaActiva,
    diasRestantes: match.diasRestantes,
    servicio: sanitizePublicService(match.servicio),
  });
}
