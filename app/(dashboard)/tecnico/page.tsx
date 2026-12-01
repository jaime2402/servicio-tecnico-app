import {
  getFullServicios,
  getFullTalleres,
  mockStore,
  registrarCambioEstadoServicio,
} from "@/lib/mock-data";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { invalidateSyncCache, syncStoreWithSupabase } from "@/lib/supabase-sync";
import { getServiceSupabase } from "@/lib/supabase";
import TecnicoDashboardClient, {
  type TecnicoActionResult,
  type TecnicoOrderItem,
} from "@/components/dashboard/TecnicoDashboardClient";

export const dynamic = "force-dynamic";

const ALLOWED_TECH_TRANSITIONS: Record<string, string[]> = {
  RECIBIDO: ["EN CAMINO", "REALIZANDO COTIZACIÓN"],
  PENDIENTE: ["EN CAMINO", "REALIZANDO COTIZACIÓN"],
  ASIGNADO: ["EN CAMINO", "REALIZANDO COTIZACIÓN"],
  "TÉCNICO ASIGNADO": ["EN CAMINO", "REALIZANDO COTIZACIÓN"],
  "EN CAMINO": ["REALIZANDO COTIZACIÓN"],
  "REALIZANDO COTIZACIÓN": ["ESPERANDO COTIZACIÓN"],
  "COTIZACIÓN ACEPTADA": ["REPARANDO"],
  REPARANDO: ["FINALIZADO"],
};

function mapOrder(s: ReturnType<typeof getFullServicios>[number]): TecnicoOrderItem {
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
    pagado: Boolean(s.pagado),
    reparandoInicioIso: repEntry ? repEntry.fecha_hora.toISOString() : null,
    reparandoFinIso: finEntry ? finEntry.fecha_hora.toISOString() : null,
  };
}

export default async function TecnicoDashboard() {
  await syncStoreWithSupabase();

  const talleres = getFullTalleres();
  const session = await getServerSession(authOptions);
  const user = session?.user as
    | { id: string; role: string; name?: string | null }
    | undefined;

  if (!user || user.role !== "TECNICO") {
    redirect("/login");
  }

  const techId = parseInt(user.id, 10);
  const tecnicoActual = mockStore.tecnicos.find((t) => t.id_tecnico === techId);

  // Puerta de vinculación: si el técnico todavía no pertenece a ninguna sucursal aprobada,
  // dirigirlo a la pantalla de selección de sucursal y espera de aprobación.
  if (!tecnicoActual?.id_taller) {
    redirect("/tecnico/vincular");
  }

  const tallerActual =
    talleres.find((t) => t.id_taller === tecnicoActual.id_taller) || null;

  // Aislamiento estricto: El técnico solo ve las órdenes que su taller le ha asignado directamente
  const todosServicios = getFullServicios();
  const servicios: TecnicoOrderItem[] = todosServicios
    .filter((s) => s.id_tecnico === techId)
    .map(mapOrder);

  // Cola vacía para cumplir la regla RBAC de que únicamente el Taller asigna casos
  const colaTaller: TecnicoOrderItem[] = [];

  async function actualizarEstado(formData: FormData): Promise<TecnicoActionResult> {
    "use server";

    const actionSession = await getServerSession(authOptions);
    const actionUser = actionSession?.user as
      | { id?: string; role?: string }
      | undefined;

    if (!actionUser?.id || actionUser.role !== "TECNICO") {
      return {
        ok: false,
        message: "Tu sesión de especialista expiró. Inicia sesión nuevamente.",
      };
    }

    const activeTechId = parseInt(actionUser.id, 10);
    const id_servicio = parseInt(String(formData.get("id_servicio") || ""), 10);
    const nuevo_estado = String(formData.get("nuevo_estado") || "").trim().toUpperCase();
    const costoRaw = String(formData.get("costo") || "").trim();
    const costoRefRaw = String(formData.get("costo_refacciones") || "").trim();
    const costoMoRaw = String(formData.get("costo_mano_obra") || "").trim();
    const detallesRaw = String(formData.get("detalles") || "").trim();

    if (!nuevo_estado || isNaN(id_servicio)) {
      return { ok: false, message: "Faltan datos válidos para actualizar la orden." };
    }

    const servicio = mockStore.servicios.find((s) => s.id_service === id_servicio);
    if (!servicio || servicio.id_tecnico !== activeTechId) {
      return {
        ok: false,
        message: "No tienes permisos para modificar esta orden de servicio.",
      };
    }

    const ultimoHistorial = mockStore.historial_estados
      .filter((h) => h.id_servicio === id_servicio)
      .sort((a, b) => b.fecha_hora.getTime() - a.fecha_hora.getTime())[0];
    const estadoActual = (ultimoHistorial?.estado || "TÉCNICO ASIGNADO").toUpperCase();

    const permitidos = ALLOWED_TECH_TRANSITIONS[estadoActual] || [];
    if (!permitidos.includes(nuevo_estado)) {
      return {
        ok: false,
        message: `No se puede pasar de "${estadoActual}" a "${nuevo_estado}". Recarga para ver el estado actual.`,
      };
    }

    if (nuevo_estado === "FINALIZADO" && !servicio.es_garantia && !servicio.pagado) {
      return {
        ok: false,
        message:
          "El cliente aún no ha realizado el pago. No puedes finalizar ni entregar el equipo hasta confirmar el pago.",
      };
    }

    if (nuevo_estado === "FINALIZADO" && !servicio.pin_verificado) {
      return {
        ok: false,
        message:
          "Protocolo QA incompleto: valida primero el PIN de seguridad del cliente antes de entregar.",
      };
    }

    if (
      nuevo_estado === "FINALIZADO" &&
      !(servicio.evidencias || []).some((e) => e.etapa === "DESPUES")
    ) {
      return {
        ok: false,
        message:
          "Protocolo QA incompleto: sube al menos 1 fotografía de evidencia QA (Después) en el expediente antes de entregar.",
      };
    }

    let costoNum: number | undefined;
    let diagnosticoVal: string | undefined;
    let desgloseExacto: { concepto: string; tipo: "REFACCION" | "MANO_OBRA"; costo: number }[] | undefined;

    if (nuevo_estado === "ESPERANDO COTIZACIÓN") {
      const refNum = costoRefRaw !== "" ? parseFloat(costoRefRaw) : NaN;
      const moNum = costoMoRaw !== "" ? parseFloat(costoMoRaw) : NaN;
      if (!isNaN(refNum) && !isNaN(moNum) && refNum >= 0 && moNum >= 0) {
        costoNum = Number((refNum + moNum).toFixed(2));
        desgloseExacto = [];
        if (refNum > 0) {
          desgloseExacto.push({
            concepto: "Refacciones y piezas requeridas",
            tipo: "REFACCION",
            costo: refNum,
          });
        }
        if (moNum > 0) {
          desgloseExacto.push({
            concepto: "Mano de obra técnica y pruebas QA",
            tipo: "MANO_OBRA",
            costo: moNum,
          });
        }
      } else {
        costoNum = parseFloat(costoRaw);
      }
      if (isNaN(costoNum) || costoNum <= 0 || costoNum > 200000) {
        return {
          ok: false,
          message: "Ingresa un monto estimado válido entre $1 y $200,000 MXN.",
        };
      }
      if (detallesRaw.length < 5) {
        return {
          ok: false,
          message: "Describe el diagnóstico y las piezas requeridas (mínimo 5 caracteres).",
        };
      }
      diagnosticoVal = detallesRaw;
    }

    registrarCambioEstadoServicio({
      idServicio: id_servicio,
      nuevoEstado: nuevo_estado,
      actor: "TECNICO",
      costo: costoNum,
      diagnostico: diagnosticoVal,
    });

    if (desgloseExacto && desgloseExacto.length > 0) {
      servicio.cotizacion_desglose = desgloseExacto;
    }

    // Persistir de inmediato en Supabase
    try {
      const sb = getServiceSupabase();
      await Promise.all([
        sb.from("historial_estados").insert({
          id_servicio,
          estado: nuevo_estado,
          nota: diagnosticoVal || `Transición a ${nuevo_estado} por especialista.`,
        }),
        sb.from("servicios").update({
          costo_total: costoNum || servicio.costo_total,
          diagnostico_tecnico: diagnosticoVal || servicio.diagnostico_tecnico,
          ...(desgloseExacto ? { cotizacion_desglose: desgloseExacto } : {}),
          updated_at: new Date().toISOString(),
        }).eq("id_service", id_servicio),
      ]);
    } catch (err) {
      console.warn("Aviso actualizando estado técnico en Supabase:", err);
    }

    invalidateSyncCache();
    revalidatePath("/tecnico");
    revalidatePath("/tecnico/agenda");
    revalidatePath("/tecnico/historial");
    revalidatePath("/tecnico/mensajes");
    revalidatePath("/cliente");
    revalidatePath(`/cliente/servicio/${id_servicio}`);
    revalidatePath("/taller");
    revalidatePath("/admin");

    return {
      ok: true,
      nuevoEstado: nuevo_estado,
      message: `Orden #${id_servicio} actualizada a ${nuevo_estado}.`,
    };
  }

  return (
    <TecnicoDashboardClient
      servicios={servicios}
      colaTaller={colaTaller}
      initialDisponible={tecnicoActual ? Boolean(tecnicoActual.disponible) : true}
      tallerNombre={tallerActual?.razon_social || null}
      tallerHorario={tallerActual?.horario || null}
      actualizarEstado={actualizarEstado}
    />
  );
}
