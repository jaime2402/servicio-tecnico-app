import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import {
  mockStore,
  getNextId,
  registrarCambioEstadoServicio,
  type CotizacionDesgloseItem,
  type EvidenciaFoto,
} from "@/lib/mock-data";
import { serializeOrderLivePayload } from "@/lib/order-serializer";
import { getServiceSupabase } from "@/lib/supabase";
import { invalidateSyncCache, syncStoreWithSupabase } from "@/lib/supabase-sync";

export const dynamic = "force-dynamic";

function sanitizeForRole(
  payload: NonNullable<ReturnType<typeof serializeOrderLivePayload>>,
  role: string
) {
  if (role !== "TECNICO") return payload;
  return {
    ...payload,
    pinSeguridad: "",
    historial: payload.historial.map((h) => ({
      ...h,
      detalle: h.detalle
        ? h.detalle
            .replace(/^Autorizaste el presupuesto/i, "El cliente autorizó el presupuesto")
            .replace(/pendiente de tu autorización/gi, "pendiente de autorización del cliente")
        : null,
    })),
  };
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(authOptions);
  const user = session?.user as { id?: string; role?: string } | undefined;
  if (!user?.id || !user?.role) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const { id } = await params;
  const idServicio = parseInt(id, 10);
  if (isNaN(idServicio)) {
    return NextResponse.json({ error: "ID inválido" }, { status: 400 });
  }

  await syncStoreWithSupabase();

  let servicioRaw = mockStore.servicios.find((s) => s.id_service === idServicio);
  if (!servicioRaw) {
    await syncStoreWithSupabase(true);
    servicioRaw = mockStore.servicios.find((s) => s.id_service === idServicio);
  }
  if (!servicioRaw) {
    return NextResponse.json({ error: "Orden no encontrada" }, { status: 404 });
  }

  const userId = parseInt(user.id, 10);
  if (user.role === "CLIENTE" && servicioRaw.id_cliente !== userId) {
    return NextResponse.json({ error: "Acceso denegado" }, { status: 403 });
  }
  if (user.role === "TECNICO" && servicioRaw.id_tecnico !== userId) {
    return NextResponse.json({ error: "Acceso denegado" }, { status: 403 });
  }
  if (user.role === "TALLER" && servicioRaw.id_taller !== userId) {
    return NextResponse.json({ error: "Acceso denegado" }, { status: 403 });
  }

  // Lectura fresca de esta orden para reflejar cambios en tiempo real (cotización, pago, estado, reseña)
  try {
    const sb = getServiceSupabase();
    const [{ data: fresh }, { data: freshResena }] = await Promise.all([
      sb.from("servicios").select("*").eq("id_service", idServicio).maybeSingle(),
      sb.from("resenas").select("*").eq("id_servicio", idServicio).maybeSingle(),
    ]);
    if (fresh) {
      servicioRaw.id_tecnico = fresh.id_tecnico ?? null;
      servicioRaw.diagnostico_tecnico = fresh.diagnostico_tecnico ?? null;
      servicioRaw.costo_total = Number(fresh.costo_total ?? 0);
      servicioRaw.pagado = Boolean(fresh.pagado);
      servicioRaw.eta_estimada = fresh.eta_estimada ?? servicioRaw.eta_estimada;
      if (Array.isArray(fresh.cotizacion_desglose)) {
        servicioRaw.cotizacion_desglose = fresh.cotizacion_desglose as CotizacionDesgloseItem[];
      }
      if (Array.isArray(fresh.evidencias)) {
        servicioRaw.evidencias = fresh.evidencias as EvidenciaFoto[];
      }
      if (fresh.cita_fecha !== undefined) servicioRaw.cita_fecha = fresh.cita_fecha;
      if (fresh.cita_hora !== undefined) servicioRaw.cita_hora = fresh.cita_hora;
      if (fresh.id_anuncio !== undefined) servicioRaw.id_anuncio = fresh.id_anuncio;
      if (fresh.promo_titulo !== undefined) servicioRaw.promo_titulo = fresh.promo_titulo;
      if (fresh.promo_descuento_pct !== undefined) {
        servicioRaw.promo_descuento_pct = Number(fresh.promo_descuento_pct || 0);
      }
    }
    if (freshResena) {
      const score = Number(freshResena.estrellas ?? freshResena.calificacion ?? 5);
      const fechaPub = freshResena.fecha_publicacion ?? new Date().toISOString();
      const idx = mockStore.resenas.findIndex((r) => r.id_servicio === idServicio);
      const mapped = {
        id_rese_a: freshResena.id_resena ?? freshResena.id_rese_a,
        id_servicio: idServicio,
        estrellas: score,
        comentario: freshResena.comentario ?? "",
        fecha_publicacion: new Date(fechaPub),
        respuesta_tecnico: freshResena.respuesta_tecnico ?? null,
        fecha_respuesta: freshResena.fecha_respuesta ? new Date(freshResena.fecha_respuesta) : null,
      };
      if (idx !== -1) {
        mockStore.resenas[idx] = mapped;
      } else {
        mockStore.resenas.push(mapped);
      }
    }
  } catch {
    // fallback a mockStore si Supabase no responde
  }

  const payload = serializeOrderLivePayload(idServicio);
  if (!payload) {
    return NextResponse.json({ error: "Orden no encontrada" }, { status: 404 });
  }

  return NextResponse.json(sanitizeForRole(payload, user.role), {
    headers: { "Cache-Control": "no-store" },
  });
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions);
    const user = session?.user as { id?: string; role?: string } | undefined;
    if (!user?.id || !user?.role) {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }

    const role = user.role as "CLIENTE" | "TECNICO" | "TALLER" | "ADMIN";
    const userId = parseInt(user.id, 10);

    const { id } = await params;
    const idServicio = parseInt(id, 10);
    if (isNaN(idServicio)) {
      return NextResponse.json({ error: "ID inválido" }, { status: 400 });
    }

    await syncStoreWithSupabase();

    let servicioRaw = mockStore.servicios.find((s) => s.id_service === idServicio);
    if (!servicioRaw) {
      await syncStoreWithSupabase(true);
      servicioRaw = mockStore.servicios.find((s) => s.id_service === idServicio);
    }
    if (!servicioRaw) {
      return NextResponse.json({ error: "Orden no encontrada" }, { status: 404 });
    }

    if (role === "CLIENTE" && servicioRaw.id_cliente !== userId) {
      return NextResponse.json({ error: "Acceso denegado" }, { status: 403 });
    }
    if (role === "TECNICO" && servicioRaw.id_tecnico !== userId) {
      return NextResponse.json({ error: "Acceso denegado" }, { status: 403 });
    }
    if (role === "TALLER" && servicioRaw.id_taller !== userId) {
      return NextResponse.json({ error: "Acceso denegado" }, { status: 403 });
    }

    const body = await request.json();

    if (body.action === "VERIFICAR_PIN") {
      if (role !== "TECNICO" && role !== "ADMIN") {
        return NextResponse.json(
          { error: "Solo el especialista asignado puede validar el PIN" },
          { status: 403 }
        );
      }

      const pinIngresado = String(body.pin || "").trim();

      // Consultar el PIN directamente desde Supabase para máxima seguridad
      let expectedPin = servicioRaw.pin_seguridad;
      try {
        const sb = getServiceSupabase();
        const { data: dbSrv } = await sb
          .from("servicios")
          .select("pin_seguridad, pin_verificado")
          .eq("id_service", idServicio)
          .maybeSingle();

        if (dbSrv?.pin_seguridad) {
          expectedPin = dbSrv.pin_seguridad;
        }
      } catch {
        // fallback a memoria
      }

      const expected =
        expectedPin ||
        String(1000 + ((servicioRaw.id_service * 7919) % 9000));

      if (!/^\d{4}$/.test(pinIngresado) || pinIngresado !== expected) {
        return NextResponse.json(
          { error: "El PIN ingresado no coincide con el código de esta orden." },
          { status: 400 }
        );
      }

      const yaEstabaVerificado = Boolean(servicioRaw.pin_verificado);
      servicioRaw.pin_verificado = true;
      servicioRaw.pin_verificado_en = servicioRaw.pin_verificado_en || new Date();

      // Persistir verificación de PIN en Supabase
      try {
        const sb = getServiceSupabase();
        await Promise.all([
          sb.from("servicios").update({
            pin_verificado: true,
            pin_verificado_en: servicioRaw.pin_verificado_en.toISOString(),
          }).eq("id_service", idServicio),
          !yaEstabaVerificado
            ? sb.from("mensajes_chat").insert({
                id_servicio: idServicio,
                remitente_tipo: "SISTEMA",
                mensaje: `[PIN VERIFICADO] El técnico confirmó presencialmente el PIN de seguridad del titular para la Orden #${idServicio}.`,
              })
            : Promise.resolve(),
        ]);
      } catch (err) {
        console.warn("Aviso actualizando PIN en Supabase:", err);
      }

      if (!yaEstabaVerificado) {
        mockStore.mensajes_chat.push({
          id_mensaje: getNextId(mockStore.mensajes_chat, (m) => m.id_mensaje),
          id_servicio: idServicio,
          remitente_tipo: "SISTEMA",
          mensaje: `[PIN VERIFICADO] El técnico confirmó presencialmente el PIN de seguridad del titular para la Orden #${idServicio}.`,
          fecha_envio: new Date(),
        });
      }

      return NextResponse.json({
        success: true,
        pin_verificado: true,
        pin_verificado_en: servicioRaw.pin_verificado_en.toISOString(),
      });
    }

    if (body.action === "ENVIAR_COTIZACION") {
      if (role !== "TECNICO" && role !== "ADMIN") {
        return NextResponse.json(
          { error: "Solo el especialista puede emitir o editar cotizaciones" },
          { status: 403 }
        );
      }

      const diagnostico = String(body.diagnostico || "").trim();
      if (diagnostico.length < 5) {
        return NextResponse.json(
          { error: "Describe el diagnóstico técnico (mínimo 5 caracteres)." },
          { status: 400 }
        );
      }

      const rawItems = Array.isArray(body.cotizacion_desglose)
        ? body.cotizacion_desglose
        : [];
      const desglose: CotizacionDesgloseItem[] = rawItems
        .map((item: { concepto?: string; tipo?: string; costo?: number | string }) => ({
          concepto: String(item?.concepto || "").trim(),
          tipo: item?.tipo === "MANO_OBRA" ? "MANO_OBRA" : "REFACCION",
          costo: Number(item?.costo || 0),
        }))
        .filter(
          (item: CotizacionDesgloseItem) =>
            item.concepto.length >= 2 &&
            !item.concepto.toLowerCase().startsWith("descuento promoción (") &&
            !isNaN(item.costo) &&
            item.costo >= 0 &&
            item.costo <= 200000
        );

      if (desglose.length === 0) {
        return NextResponse.json(
          { error: "Agrega al menos una partida (refacción o mano de obra) con concepto y costo." },
          { status: 400 }
        );
      }

      const subtotalBruto = Number(
        desglose.reduce((acc, item) => acc + item.costo, 0).toFixed(2)
      );
      const promoPct = !servicioRaw.es_garantia
        ? Math.min(90, Math.max(0, Number(servicioRaw.promo_descuento_pct || 0)))
        : 0;
      const promoDiscount =
        promoPct > 0 && subtotalBruto > 0
          ? Number(((subtotalBruto * promoPct) / 100).toFixed(2))
          : 0;

      if (promoDiscount > 0) {
        desglose.push({
          concepto: `Descuento Promoción (${servicioRaw.promo_titulo || `${promoPct}% OFF`} · -${promoPct}%)`,
          tipo: "MANO_OBRA",
          costo: -promoDiscount,
        });
      }

      const totalCalculado = Number(
        Math.max(0, subtotalBruto - promoDiscount).toFixed(2)
      );
      if (!servicioRaw.es_garantia && (totalCalculado <= 0 || totalCalculado > 200000)) {
        return NextResponse.json(
          { error: "El total de la cotización debe ser mayor a $0 y menor a $200,000 MXN." },
          { status: 400 }
        );
      }

      const etaEstimada = String(body.eta_estimada || "").trim() || "Lista en 24–48 h tras aprobación";
      const rawEvidencias = Array.isArray(body.evidencias) ? body.evidencias : [];
      const evidenciasNuevas: EvidenciaFoto[] = rawEvidencias
        .filter((e: { url?: string }) => typeof e?.url === "string" && e.url.length > 0)
        .slice(0, 6)
        .map((e: { url: string; caption?: string; etapa?: string }) => ({
          url: e.url,
          caption: String(e.caption || "Evidencia de diagnóstico técnico").trim(),
          etapa: e.etapa === "DESPUES" ? "DESPUES" : "DIAGNOSTICO",
        }));

      const latestHist = mockStore.historial_estados
        .filter((h) => h.id_servicio === idServicio)
        .sort((a, b) => b.fecha_hora.getTime() - a.fecha_hora.getTime())[0];
      const currentState = (latestHist?.estado || "TÉCNICO ASIGNADO").toUpperCase();

      if (currentState === "ESPERANDO COTIZACIÓN") {
        servicioRaw.diagnostico_tecnico = diagnostico;
        servicioRaw.cotizacion_desglose = desglose;
        servicioRaw.costo_total = servicioRaw.es_garantia ? 0 : totalCalculado;
        servicioRaw.eta_estimada = etaEstimada;
        if (evidenciasNuevas.length > 0) {
          const existing = servicioRaw.evidencias || [];
          const seen = new Set(existing.map((e) => e.url));
          servicioRaw.evidencias = [
            ...existing,
            ...evidenciasNuevas.filter((e) => !seen.has(e.url)),
          ];
        }
        const msgActualizacion = `[COTIZACIÓN ACTUALIZADA] El especialista ajustó el presupuesto a $${servicioRaw.costo_total.toLocaleString("es-MX", { minimumFractionDigits: 2 })} MXN (${etaEstimada}).`;
        mockStore.mensajes_chat.push({
          id_mensaje: getNextId(mockStore.mensajes_chat, (m) => m.id_mensaje),
          id_servicio: idServicio,
          remitente_tipo: "SISTEMA",
          mensaje: msgActualizacion,
          fecha_envio: new Date(),
        });

        try {
          const sb = getServiceSupabase();
          await Promise.all([
            sb
              .from("servicios")
              .update({
                diagnostico_tecnico: servicioRaw.diagnostico_tecnico,
                cotizacion_desglose: servicioRaw.cotizacion_desglose as unknown as Record<string, unknown>[],
                costo_total: servicioRaw.costo_total,
                eta_estimada: servicioRaw.eta_estimada,
                evidencias: (servicioRaw.evidencias || []) as unknown as Record<string, unknown>[],
                updated_at: new Date().toISOString(),
              })
              .eq("id_service", idServicio),
            sb.from("mensajes_chat").insert({
              id_servicio: idServicio,
              remitente_tipo: "SISTEMA",
              mensaje: msgActualizacion,
            }),
          ]);
        } catch (err) {
          console.warn("Aviso actualizando cotización en Supabase:", err);
        }
      } else {
        registrarCambioEstadoServicio({
          idServicio,
          nuevoEstado: "ESPERANDO COTIZACIÓN",
          actor: role,
          costo: servicioRaw.es_garantia ? 0 : totalCalculado,
          diagnostico,
          cotizacionDesglose: desglose,
          etaEstimada,
          evidenciasNuevas,
        });

        try {
          const sb = getServiceSupabase();
          await sb
            .from("servicios")
            .update({
              diagnostico_tecnico: servicioRaw.diagnostico_tecnico,
              cotizacion_desglose: servicioRaw.cotizacion_desglose as unknown as Record<string, unknown>[],
              costo_total: servicioRaw.costo_total,
              eta_estimada: servicioRaw.eta_estimada,
              evidencias: (servicioRaw.evidencias || []) as unknown as Record<string, unknown>[],
              updated_at: new Date().toISOString(),
            })
            .eq("id_service", idServicio);
        } catch (err) {
          console.warn("Aviso guardando nueva cotización en Supabase:", err);
        }
      }

      invalidateSyncCache();
      const payload = serializeOrderLivePayload(idServicio);
      return NextResponse.json(payload ? sanitizeForRole(payload, role) : null);
    }

    if (body.action === "AGREGAR_EVIDENCIA") {
      if (role !== "TECNICO" && role !== "ADMIN") {
        return NextResponse.json({ error: "Acción no permitida" }, { status: 403 });
      }

      if (typeof body.eliminar_url === "string" && body.eliminar_url) {
        servicioRaw.evidencias = (servicioRaw.evidencias || []).filter(
          (e) => e.url !== body.eliminar_url
        );
      }

      if (Array.isArray(body.evidencias) && body.evidencias.length > 0) {
        const etapaVal: "DIAGNOSTICO" | "DESPUES" =
          body.etapa === "DESPUES" ? "DESPUES" : "DIAGNOSTICO";
        const existing = servicioRaw.evidencias || [];
        const seen = new Set(existing.map((e) => e.url));
        const added: EvidenciaFoto[] = body.evidencias
          .filter((e: { url?: string }) => typeof e?.url === "string" && e.url.length > 0 && !seen.has(e.url))
          .slice(0, 6)
          .map((e: { url: string; caption?: string }) => ({
            url: e.url,
            caption:
              String(e.caption || "").trim() ||
              (etapaVal === "DESPUES"
                ? "Evidencia QA posterior a la reparación"
                : "Evidencia de diagnóstico en laboratorio"),
            etapa: etapaVal,
          }));
        if (added.length > 0) {
          servicioRaw.evidencias = [...existing, ...added];
          mockStore.mensajes_chat.push({
            id_mensaje: getNextId(mockStore.mensajes_chat, (m) => m.id_mensaje),
            id_servicio: idServicio,
            remitente_tipo: "SISTEMA",
            mensaje:
              etapaVal === "DESPUES"
                ? `[EVIDENCIA QA] El especialista subió ${added.length} ${added.length === 1 ? "fotografía" : "fotografías"} del resultado final para el comparador Antes/Después.`
                : `[EVIDENCIA DIAGNÓSTICO] El especialista adjuntó ${added.length} ${added.length === 1 ? "fotografía" : "fotografías"} de la inspección técnica.`,
            fecha_envio: new Date(),
          });
        }
      }

      // Persistir evidencias en Supabase
      try {
        const sb = getServiceSupabase();
        await sb
          .from("servicios")
          .update({
            evidencias: servicioRaw.evidencias as any,
            updated_at: new Date().toISOString(),
          })
          .eq("id_service", idServicio);
      } catch (err) {
        console.warn("Aviso actualizando evidencias en Supabase:", err);
      }

      invalidateSyncCache();
      const payload = serializeOrderLivePayload(idServicio);
      return NextResponse.json(payload ? sanitizeForRole(payload, role) : null);
    }

    if (body.action === "ACTUALIZAR_CHECKLIST") {
      if (role !== "TECNICO" && role !== "ADMIN") {
        return NextResponse.json({ error: "Acción no permitida" }, { status: 403 });
      }
      const prev = servicioRaw.checklist_recepcion;
      servicioRaw.checklist_recepcion = {
        estado_fisico: String(body.estado_fisico || prev?.estado_fisico || "Revisado en recepción").trim(),
        incluye_cargador: Boolean(body.incluye_cargador),
        incluye_funda: Boolean(body.incluye_funda),
        respaldo_confirmado: Boolean(body.respaldo_confirmado),
        acepto_terminos: prev?.acepto_terminos ?? true,
      };

      try {
        const sb = getServiceSupabase();
        await sb
          .from("servicios")
          .update({
            checklist_recepcion: servicioRaw.checklist_recepcion as any,
            updated_at: new Date().toISOString(),
          })
          .eq("id_service", idServicio);
      } catch (err) {
        console.warn("Aviso actualizando checklist en Supabase:", err);
      }

      const payload = serializeOrderLivePayload(idServicio);
      return NextResponse.json(payload ? sanitizeForRole(payload, role) : null);
    }

    if (body.action === "FINALIZAR_SERVICIO") {
      if (role !== "TECNICO" && role !== "ADMIN") {
        return NextResponse.json({ error: "Acción no permitida" }, { status: 403 });
      }
      if (!servicioRaw.es_garantia && !servicioRaw.pagado) {
        return NextResponse.json(
          {
            error:
              "El cliente aún no ha realizado el pago. No puedes finalizar ni entregar el equipo hasta confirmar el pago.",
          },
          { status: 400 }
        );
      }
      if (!servicioRaw.pin_verificado) {
        return NextResponse.json(
          {
            error:
              "Protocolo QA incompleto: valida primero el PIN de seguridad del titular antes de finalizar y entregar.",
          },
          { status: 400 }
        );
      }
      const rawFotos = Array.isArray(body.evidencias_entrega) ? body.evidencias_entrega : [];
      const evidenciasNuevas: EvidenciaFoto[] = rawFotos
        .filter((e: { url?: string }) => typeof e?.url === "string" && e.url.length > 0)
        .slice(0, 6)
        .map((e: { url: string; caption?: string }) => ({
          url: e.url,
          caption: String(e.caption || "Equipo calibrado y verificado para entrega QA").trim(),
          etapa: "DESPUES",
        }));

      const existingQaFotos = (servicioRaw.evidencias || []).filter(
        (e) => e.etapa === "DESPUES"
      );
      if (existingQaFotos.length + evidenciasNuevas.length === 0) {
        return NextResponse.json(
          {
            error:
              "Protocolo QA incompleto: adjunta al menos 1 fotografía de evidencia QA (Después) antes de entregar.",
          },
          { status: 400 }
        );
      }

      const notaQa = String(body.nota_qa || "").trim();
      registrarCambioEstadoServicio({
        idServicio,
        nuevoEstado: "FINALIZADO",
        actor: role,
        evidenciasNuevas,
        notaPersonalizada: notaQa
          ? `Servicio concluido con QA aprobado: ${notaQa} (garantía digital de 90 días).`
          : undefined,
      });

      invalidateSyncCache();
      const payload = serializeOrderLivePayload(idServicio);
      return NextResponse.json(payload ? sanitizeForRole(payload, role) : null);
    }

    if (body.action === "EXCEPCION_CAMPO") {
      if (role !== "TECNICO" && role !== "ADMIN") {
        return NextResponse.json({ error: "Acción no permitida" }, { status: 403 });
      }
      const tipo = String(body.tipo || "").toUpperCase();
      const nota = String(body.nota || "").trim();
      if (nota.length < 5) {
        return NextResponse.json(
          { error: "Agrega un motivo claro para dejar trazabilidad (mínimo 5 caracteres)." },
          { status: 400 }
        );
      }

      if (tipo === "REAGENDAR") {
        if (body.cita_fecha) servicioRaw.cita_fecha = String(body.cita_fecha);
        if (body.cita_hora) servicioRaw.cita_hora = String(body.cita_hora);
        const nuevaVentana =
          servicioRaw.cita_fecha && servicioRaw.cita_hora
            ? `${servicioRaw.cita_fecha} · ${servicioRaw.cita_hora} h`
            : "nueva ventana acordada";
        servicioRaw.eta_estimada = `Cita reagendada · ${nuevaVentana}`;
        const msgReagendar = `[CITA REAGENDADA] Nueva ventana: ${nuevaVentana}. Motivo: ${nota}`;
        mockStore.mensajes_chat.push({
          id_mensaje: getNextId(mockStore.mensajes_chat, (m) => m.id_mensaje),
          id_servicio: idServicio,
          remitente_tipo: "SISTEMA",
          mensaje: msgReagendar,
          fecha_envio: new Date(),
        });
        try {
          const sb = getServiceSupabase();
          await Promise.all([
            sb
              .from("servicios")
              .update({
                cita_fecha: servicioRaw.cita_fecha,
                cita_hora: servicioRaw.cita_hora,
                eta_estimada: servicioRaw.eta_estimada,
                updated_at: new Date().toISOString(),
              })
              .eq("id_service", idServicio),
            sb.from("mensajes_chat").insert({
              id_servicio: idServicio,
              remitente_tipo: "SISTEMA",
              mensaje: msgReagendar,
            }),
          ]);
        } catch (err) {
          console.warn("Aviso persistiendo reagendamiento en Supabase:", err);
        }
      } else if (tipo === "CLIENTE_AUSENTE") {
        const msgAusente = `[CLIENTE AUSENTE] El especialista registró visita sin respuesta: ${nota}`;
        mockStore.mensajes_chat.push({
          id_mensaje: getNextId(mockStore.mensajes_chat, (m) => m.id_mensaje),
          id_servicio: idServicio,
          remitente_tipo: "SISTEMA",
          mensaje: msgAusente,
          fecha_envio: new Date(),
        });
        try {
          const sb = getServiceSupabase();
          await sb.from("mensajes_chat").insert({
            id_servicio: idServicio,
            remitente_tipo: "SISTEMA",
            mensaje: msgAusente,
          });
        } catch (err) {
          console.warn("Aviso persistiendo ausencia en Supabase:", err);
        }
      } else if (tipo === "IRREPARABLE") {
        registrarCambioEstadoServicio({
          idServicio,
          nuevoEstado: "CANCELADO",
          actor: role,
          notaPersonalizada: `Orden cerrada sin reparación por dictamen técnico: ${nota}`,
        });
      } else {
        return NextResponse.json({ error: "Tipo de incidencia inválido" }, { status: 400 });
      }

      invalidateSyncCache();
      const payload = serializeOrderLivePayload(idServicio);
      return NextResponse.json(payload ? sanitizeForRole(payload, role) : null);
    }

    if (body.action === "RESENA") {
      if (role !== "CLIENTE" && role !== "ADMIN") {
        return NextResponse.json({ error: "Solo el titular puede calificar" }, { status: 403 });
      }
      const estrellas = parseInt(String(body.estrellas), 10);
      const comentario = String(body.comentario || "").trim();
      if (!estrellas || estrellas < 1 || estrellas > 5 || !comentario) {
        return NextResponse.json({ error: "Datos de reseña inválidos" }, { status: 400 });
      }

      const existingReview = mockStore.resenas.find((r) => r.id_servicio === idServicio);
      if (existingReview) {
        return NextResponse.json(
          { error: "Ya calificaste este servicio." },
          { status: 409 }
        );
      }

      const nuevaResena = {
        id_rese_a: getNextId(mockStore.resenas, (r) => r.id_rese_a),
        id_servicio: idServicio,
        estrellas,
        comentario,
        fecha_publicacion: new Date(),
      };
      mockStore.resenas.push(nuevaResena);

      // Recalcular promedio del taller en memoria
      if (servicioRaw.id_taller) {
        const tallerReviews = mockStore.resenas.filter((r) => {
          const srv = mockStore.servicios.find((s) => s.id_service === r.id_servicio);
          return srv?.id_taller === servicioRaw.id_taller;
        });
        if (tallerReviews.length > 0) {
          const avg = Number(
            (
              tallerReviews.reduce((acc, r) => acc + Number(r.estrellas || 0), 0) /
              tallerReviews.length
            ).toFixed(2)
          );
          const taller = mockStore.talleres.find((t) => t.id_taller === servicioRaw.id_taller);
          if (taller) taller.rating_promedio_calculado = avg;
        }
      }

      // Persistir reseña y promedio del taller en Supabase
      try {
        const sb = getServiceSupabase();
        const { data: dbRes } = await sb
          .from("resenas")
          .insert({
            id_servicio: idServicio,
            id_usuario: servicioRaw.id_cliente,
            id_taller: servicioRaw.id_taller,
            id_tecnico: servicioRaw.id_tecnico,
            estrellas,
            comentario,
            fecha_publicacion: nuevaResena.fecha_publicacion.toISOString(),
          })
          .select("id_resena")
          .maybeSingle();

        if (dbRes?.id_resena) {
          nuevaResena.id_rese_a = dbRes.id_resena;
        }

        if (servicioRaw.id_taller) {
          const taller = mockStore.talleres.find((t) => t.id_taller === servicioRaw.id_taller);
          if (taller) {
            await sb
              .from("talleres")
              .update({ rating_promedio_calculado: taller.rating_promedio_calculado })
              .eq("id_taller", servicioRaw.id_taller);
          }
        }
      } catch (err) {
        console.warn("Aviso guardando reseña en Supabase:", err);
      }

      invalidateSyncCache();
      const payload = serializeOrderLivePayload(idServicio);
      return NextResponse.json(payload ? sanitizeForRole(payload, role) : null);
    }

    if (body.action === "PAGAR") {
      if (role !== "CLIENTE" && role !== "ADMIN") {
        return NextResponse.json({ error: "Acción no permitida" }, { status: 403 });
      }
      const metodo: "Tarjeta" | "Transferencia" | "Efectivo" =
        body.metodo_pago === "Transferencia" || body.metodo_pago === "Efectivo"
          ? body.metodo_pago
          : "Tarjeta";

      servicioRaw.pagado = true;
      servicioRaw.metodo_pago = metodo;
      servicioRaw.garantia_dias = servicioRaw.garantia_dias || 90;

      const latest = mockStore.historial_estados
        .filter((h) => h.id_servicio === idServicio)
        .sort((a, b) => b.fecha_hora.getTime() - a.fecha_hora.getTime())[0];

      if (latest?.estado === "ESPERANDO COTIZACIÓN") {
        registrarCambioEstadoServicio({
          idServicio,
          nuevoEstado: "COTIZACIÓN ACEPTADA",
          actor: role,
          notaPersonalizada: `Pago en línea confirmado (${metodo}) y presupuesto autorizado.`,
        });
      } else {
        mockStore.mensajes_chat.push({
          id_mensaje: getNextId(mockStore.mensajes_chat, (m) => m.id_mensaje),
          id_servicio: idServicio,
          remitente_tipo: "SISTEMA",
          mensaje: `[PAGO CONFIRMADO] Se registró la liquidación de $${Number(
            servicioRaw.costo_total || 0
          ).toLocaleString("es-MX", { minimumFractionDigits: 2 })} MXN vía ${metodo}.`,
          fecha_envio: new Date(),
        });
      }

      return NextResponse.json(serializeOrderLivePayload(idServicio));
    }

    if (body.action === "SOLICITAR_FACTURA") {
      if (role !== "CLIENTE" && role !== "ADMIN") {
        return NextResponse.json({ error: "Acción no permitida" }, { status: 403 });
      }
      const cliente = mockStore.usuarios.find((u) => u.id_usuario === servicioRaw.id_cliente);
      if (!cliente?.datos_fiscales) {
        return NextResponse.json(
          { error: "Configura primero tus datos fiscales (RFC) en Mi Perfil." },
          { status: 400 }
        );
      }
      servicioRaw.factura_solicitada = true;
      servicioRaw.factura_folio =
        servicioRaw.factura_folio ||
        `CFDI-LFX-${idServicio}-${String(1000 + ((idServicio * 3571) % 9000))}`;

      return NextResponse.json(serializeOrderLivePayload(idServicio));
    }

    if (body.action === "ACTUALIZAR_DIRECCION") {
      if (role !== "CLIENTE" && role !== "ADMIN") {
        return NextResponse.json({ error: "Acción no permitida" }, { status: 403 });
      }
      const latest = mockStore.historial_estados
        .filter((h) => h.id_servicio === idServicio)
        .sort((a, b) => b.fecha_hora.getTime() - a.fecha_hora.getTime())[0];
      const st = (latest?.estado || "RECIBIDO").toUpperCase();
      if (!["RECIBIDO", "PENDIENTE", "TÉCNICO ASIGNADO", "ASIGNADO"].includes(st)) {
        return NextResponse.json(
          { error: "La dirección solo puede editarse antes de iniciar el diagnóstico o traslado." },
          { status: 400 }
        );
      }

      const nuevaDirTexto = String(body.direccion_texto || "").trim();
      if (nuevaDirTexto.length < 5) {
        return NextResponse.json({ error: "Ingresa una dirección válida." }, { status: 400 });
      }

      const dir = mockStore.direcciones.find(
        (d) => d.id_direccion === servicioRaw.id_direccion
      );
      if (dir) {
        dir.calle_numero = nuevaDirTexto;
        dir.colonia = body.referencia ? String(body.referencia).trim() : null;
      }

      mockStore.mensajes_chat.push({
        id_mensaje: getNextId(mockStore.mensajes_chat, (m) => m.id_mensaje),
        id_servicio: idServicio,
        remitente_tipo: "SISTEMA",
        mensaje: `[DIRECCIÓN ACTUALIZADA] El cliente actualizó la ubicación de entrega/recolección a: ${nuevaDirTexto}.`,
        fecha_envio: new Date(),
      });

      return NextResponse.json(serializeOrderLivePayload(idServicio));
    }

    const nuevoEstado = String(body.nuevoEstado || "").trim();
    if (!nuevoEstado) {
      return NextResponse.json({ error: "Estado requerido" }, { status: 400 });
    }

    if (
      role === "CLIENTE" &&
      nuevoEstado !== "COTIZACIÓN ACEPTADA" &&
      nuevoEstado !== "CANCELADO"
    ) {
      return NextResponse.json(
        { error: "Transición de estado no permitida para clientes" },
        { status: 403 }
      );
    }

    // Regla de asignación: Únicamente el usuario con rol TALLER (dueño de la sucursal) o ADMIN puede asignar un técnico
    let assignedTechId: number | undefined = undefined;
    if (typeof body.idTecnico === "number") {
      if (role !== "TALLER" && role !== "ADMIN") {
        return NextResponse.json(
          { error: "Acceso denegado: Únicamente el taller puede asignar un técnico a este servicio." },
          { status: 403 }
        );
      }
      if (role === "TALLER" && servicioRaw.id_taller !== userId) {
        return NextResponse.json(
          { error: "No puedes asignar técnicos a una orden que no pertenece a tu sucursal." },
          { status: 403 }
        );
      }
      assignedTechId = body.idTecnico;
    }

    registrarCambioEstadoServicio({
      idServicio,
      nuevoEstado,
      actor: role,
      costo: typeof body.costo === "number" ? body.costo : undefined,
      diagnostico: typeof body.diagnostico === "string" ? body.diagnostico : undefined,
      idTecnico: assignedTechId,
      notaPersonalizada: typeof body.nota === "string" ? body.nota : undefined,
    });

    // Persistencia explícita y sincrónica en Supabase
    try {
      const sb = getServiceSupabase();
      const notaFinal =
        typeof body.nota === "string" && body.nota.trim()
          ? body.nota.trim()
          : nuevoEstado === "COTIZACIÓN ACEPTADA"
            ? "El cliente autorizó el presupuesto formal de reparación. Se notificó al taller."
            : `Transición de estado a ${nuevoEstado} por ${role}.`;

      await Promise.all([
        sb.from("historial_estados").insert({
          id_servicio: idServicio,
          estado: nuevoEstado,
          nota: notaFinal,
          ubicacion_gps_tecnico: typeof body.ubicacionGps === "string" ? body.ubicacionGps : null,
        }),
        sb.from("servicios").update({
          id_tecnico: assignedTechId || servicioRaw.id_tecnico,
          diagnostico_tecnico: servicioRaw.diagnostico_tecnico,
          costo_total: servicioRaw.costo_total,
          eta_estimada: servicioRaw.eta_estimada,
          cotizacion_desglose: servicioRaw.cotizacion_desglose as any,
          evidencias: servicioRaw.evidencias as any,
          updated_at: new Date().toISOString(),
        }).eq("id_service", idServicio),
        sb.from("mensajes_chat").insert({
          id_servicio: idServicio,
          remitente_tipo: "SISTEMA",
          mensaje: `[${nuevoEstado}] ${notaFinal}`,
        }),
      ]);
    } catch (dbErr) {
      console.warn("Aviso: No se pudo completar la sincronización sincrónica con Supabase:", dbErr);
    }

    const payload = serializeOrderLivePayload(idServicio);
    return NextResponse.json(payload);
  } catch (error) {
    console.error("Error actualizando estado de orden:", error);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}
