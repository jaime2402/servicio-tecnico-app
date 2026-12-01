import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import {
  getFullServicios,
  getFullTalleres,
  mockStore,
  registrarCambioEstadoServicio,
} from "@/lib/mock-data";
import { invalidateSyncCache, syncStoreWithSupabase } from "@/lib/supabase-sync";

export const dynamic = "force-dynamic";

function serializeTechOrder(s: ReturnType<typeof getFullServicios>[number]) {
  const repEntry = s.historial_estados.find(
    (h) => h.estado.toUpperCase() === "REPARANDO"
  );
  const finEntry = s.historial_estados.find((h) => {
    const st = h.estado.toUpperCase();
    return st === "FINALIZADO" || st === "COMPLETADO";
  });
  return {
    id_service: s.id_service,
    marca: s.equipos.marca,
    modelo: s.equipos.modelo,
    tipoEquipo: s.equipos.tipos_equipo?.nombre_tipo || "Dispositivo",
    clienteNombre: `${s.usuarios.nom_1} ${s.usuarios.apellido_1}`,
    telefonoCliente: s.usuarios.telefono || null,
    direccion: s.direcciones.colonia
      ? `${s.direcciones.calle_numero}, ${s.direcciones.colonia}`
      : s.direcciones.calle_numero,
    coordenadasGps: s.direcciones.coordenadas_gps || null,
    problema: s.problema_reportado,
    diagnosticoTecnico: s.diagnostico_tecnico,
    estadoActual: s.historial_estados[0]?.estado || "TÉCNICO ASIGNADO",
    costoTotal: Number(s.costo_total || 0),
    codigoQrEquipo: s.equipos.codigo_qr,
    tienePin: Boolean(s.pin_seguridad || s.id_service),
    pinVerificado: Boolean(s.pin_verificado),
    modalidad: s.modalidad || "DOMICILIO",
    citaFecha: s.cita_fecha || null,
    citaHora: s.cita_hora || null,
    etaEstimada: s.eta_estimada || null,
    esGarantia: Boolean(s.es_garantia),
    idServicioOrigen: s.id_servicio_origen || null,
    evidenciasCount: (s.evidencias || []).length,
    evidenciasClienteCount: (s.evidencias || []).filter((e) => e.etapa === "CLIENTE").length,
    evidenciasEntregaCount: (s.evidencias || []).filter((e) => e.etapa === "DESPUES").length,
    checklistRecepcion: s.checklist_recepcion || null,
    cotizacionDesglose: s.cotizacion_desglose || [],
    pagado: Boolean(s.pagado),
    reparandoInicioIso: repEntry ? repEntry.fecha_hora.toISOString() : null,
    reparandoFinIso: finEntry ? finEntry.fecha_hora.toISOString() : null,
  };
}

export async function GET() {
  await syncStoreWithSupabase();
  getFullTalleres();
  const session = await getServerSession(authOptions);
  const user = session?.user as { id?: string; role?: string } | undefined;

  if (!user?.id || user.role !== "TECNICO") {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const techId = parseInt(user.id, 10);
  const tecnico = mockStore.tecnicos.find((t) => t.id_tecnico === techId);
  const taller = tecnico?.id_taller
    ? mockStore.talleres.find((t) => t.id_taller === tecnico.id_taller) || null
    : null;

  const todos = getFullServicios();
  const misServicios = todos.filter((s) => s.id_tecnico === techId);

  // Cola disponible de la propia sucursal del técnico (órdenes sin técnico asignado)
  const colaTaller = tecnico?.id_taller
    ? todos
        .filter((s) => {
          if (s.id_taller !== tecnico.id_taller || s.id_tecnico !== null) return false;
          const st = (s.historial_estados[0]?.estado || "RECIBIDO").toUpperCase();
          return st !== "CANCELADO" && st !== "FINALIZADO" && st !== "COMPLETADO";
        })
        .map(serializeTechOrder)
    : [];

  return NextResponse.json(
    {
      disponible: tecnico ? Boolean(tecnico.disponible) : true,
      idTaller: tecnico?.id_taller ?? null,
      tallerNombre: taller?.razon_social ?? null,
      servicios: misServicios.map(serializeTechOrder),
      colaTaller,
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}

export async function POST(request: Request) {
  try {
    await syncStoreWithSupabase();
    getFullTalleres();
    const session = await getServerSession(authOptions);
    const user = session?.user as { id?: string; role?: string } | undefined;

    if (!user?.id || user.role !== "TECNICO") {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }

    const techId = parseInt(user.id, 10);
    const tecnico = mockStore.tecnicos.find((t) => t.id_tecnico === techId);
    if (!tecnico) {
      return NextResponse.json({ error: "Técnico no encontrado" }, { status: 404 });
    }
    if (!tecnico.id_taller) {
      return NextResponse.json(
        { error: "Debes estar vinculado a una sucursal aprobada para tomar órdenes." },
        { status: 403 }
      );
    }

    const body = await request.json();

    if (body.action === "TOMAR_ORDEN") {
      const idServicio = parseInt(String(body.id_servicio || ""), 10);
      const servicio = mockStore.servicios.find((s) => s.id_service === idServicio);
      if (!servicio) {
        return NextResponse.json({ error: "Orden no encontrada." }, { status: 404 });
      }
      if (servicio.id_taller !== tecnico.id_taller) {
        return NextResponse.json(
          { error: "Solo puedes tomar órdenes pertenecientes a tu sucursal." },
          { status: 403 }
        );
      }
      if (servicio.id_tecnico !== null) {
        return NextResponse.json(
          { error: "Esta orden ya fue tomada por otro especialista." },
          { status: 409 }
        );
      }

      const taller = mockStore.talleres.find((t) => t.id_taller === tecnico.id_taller);
      registrarCambioEstadoServicio({
        idServicio,
        nuevoEstado: "TÉCNICO ASIGNADO",
        actor: "TECNICO",
        idTecnico: techId,
        notaPersonalizada: `${tecnico.nom_1} ${tecnico.apellido_1} tomó la orden desde la cola de ${taller?.razon_social || "su sucursal"}.`,
      });

      invalidateSyncCache();
      return NextResponse.json({
        success: true,
        message: `¡Orden #${idServicio} tomada! Ya aparece en tu Ruta de Servicios.`,
      });
    }

    return NextResponse.json({ error: "Acción no reconocida" }, { status: 400 });
  } catch (error) {
    console.error("Error en POST /api/tecnico/servicios:", error);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}
