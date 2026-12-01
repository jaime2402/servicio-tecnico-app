import { NextResponse } from "next/server";
import {
  getConfigPlataforma,
  mockStore,
  getNextId,
  type EvidenciaFoto,
  type ChecklistRecepcion,
  type Servicio,
} from "@/lib/mock-data";
import {
  generateEquipmentQrToken,
  generateInternalSerial,
  generateOrderQrToken,
} from "@/lib/qr-links";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { getServiceSupabase } from "@/lib/supabase";
import { invalidateSyncCache, syncStoreWithSupabase } from "@/lib/supabase-sync";
import { validateWorkshopDateTime } from "@/lib/workshop-hours";

export async function POST(request: Request) {
  try {
    await syncStoreWithSupabase();
    const session = await getServerSession(authOptions);
    const sessionUser = session?.user as { id?: string; role?: string } | undefined;

    if (!sessionUser?.id) {
      return NextResponse.json(
        { error: "Debes iniciar sesión para registrar una orden" },
        { status: 401 }
      );
    }
    if (sessionUser.role !== "CLIENTE" && sessionUser.role !== "ADMIN") {
      return NextResponse.json(
        { error: "Solo una cuenta de cliente puede solicitar reparaciones" },
        { status: 403 }
      );
    }

    const userId = parseInt(sessionUser.id.toString(), 10);

    if (isNaN(userId)) {
      return NextResponse.json({ error: "ID de usuario inválido" }, { status: 400 });
    }

    const body = await request.json();
    const {
      marca,
      modelo,
      id_tipo,
      problema,
      coordenadas,
      direccion_texto,
      id_equipo,
      id_taller,
      modalidad,
      cita_fecha,
      cita_hora,
      evidencias,
      checklist_recepcion,
      es_garantia,
      id_servicio_origen,
      id_anuncio,
    } = body;

    const modalidadClean: "TALLER" | "DOMICILIO" | "ENVIO" =
      modalidad === "TALLER" || modalidad === "ENVIO" ? modalidad : "DOMICILIO";

    const parsedTallerId = id_taller ? parseInt(String(id_taller), 10) : 1;
    const tallerValido =
      mockStore.talleres.find((t) => t.id_taller === parsedTallerId) ||
      mockStore.talleres[0];

    if (cita_fecha && cita_hora) {
      const hoursCheck = validateWorkshopDateTime(
        tallerValido?.horario,
        String(cita_hora).trim(),
        String(cita_fecha).trim()
      );
      if (!hoursCheck.valid) {
        return NextResponse.json(
          { error: hoursCheck.reason || "Horario fuera de recepción del taller." },
          { status: 400 }
        );
      }
    }

    const parsedAnuncioId = id_anuncio ? parseInt(String(id_anuncio), 10) : NaN;
    const matchedPromo =
      !Boolean(es_garantia) && !isNaN(parsedAnuncioId)
        ? (mockStore.anuncios || []).find(
            (a) =>
              a.id_anuncio === parsedAnuncioId &&
              a.id_taller === tallerValido?.id_taller &&
              a.activo
          ) || null
        : null;
    const promoMatch = matchedPromo
      ? `${matchedPromo.etiqueta_promo} ${matchedPromo.titulo}`.match(/(\d{1,2})\s*%/)
      : null;
    const promoDescuentoPct = promoMatch
      ? Math.min(90, Math.max(0, parseInt(promoMatch[1], 10)))
      : 0;
    const promoTitulo = matchedPromo
      ? `${matchedPromo.etiqueta_promo} · ${matchedPromo.titulo}`.slice(0, 150)
      : null;

    const direccionFallback =
      modalidadClean === "TALLER"
        ? mockStore.direcciones.find((d) => d.id_direccion === tallerValido?.id_direccion)
            ?.calle_numero || "Entrega directa en sucursal"
        : "Sin dirección";

    const nuevaDireccion = {
      id_direccion: getNextId(mockStore.direcciones, (d) => d.id_direccion),
      id_usuario: userId,
      calle_numero: String(direccion_texto || "").trim() || direccionFallback,
      colonia: null,
      coordenadas_gps: coordenadas || null,
    };
    mockStore.direcciones.push(nuevaDireccion);

    let equipoVinculado = id_equipo
      ? mockStore.equipos.find(
          (eq) =>
            eq.id_equipo === parseInt(String(id_equipo), 10) && eq.id_usuario === userId
        )
      : undefined;

    if (!equipoVinculado) {
      const nextEqId = getNextId(mockStore.equipos, (e) => e.id_equipo);
      const cleanMarca = String(marca || "Equipo").trim();
      const cleanModelo = String(modelo || "Personal").trim();
      const autoSerie = generateInternalSerial(nextEqId, cleanMarca, cleanModelo);

      equipoVinculado = {
        id_equipo: nextEqId,
        id_usuario: userId,
        id_tipo: parseInt(String(id_tipo || "1"), 10) || 1,
        marca: cleanMarca,
        modelo: cleanModelo,
        numero_serie: autoSerie,
        descripcion: "Registrado desde solicitud de reparación.",
        codigo_qr: generateEquipmentQrToken(nextEqId, cleanMarca, cleanModelo, autoSerie),
      };
      mockStore.equipos.push(equipoVinculado);
    }

    const cleanEvidencias: EvidenciaFoto[] = Array.isArray(evidencias)
      ? evidencias
          .filter(
            (ev: unknown): ev is { url: string; caption?: string } =>
              Boolean(ev) &&
              typeof ev === "object" &&
              typeof (ev as { url?: unknown }).url === "string" &&
              ((ev as { url: string }).url.startsWith("data:image/") ||
                (ev as { url: string }).url.startsWith("/images/")) &&
              (ev as { url: string }).url.length <= 2_800_000
          )
          .slice(0, 4)
          .map((ev) => ({
            url: ev.url,
            caption: String(ev.caption || "Foto adjunta por el cliente").slice(0, 120),
            etapa: "CLIENTE" as const,
          }))
      : [];

    const cleanChecklist: ChecklistRecepcion | null =
      checklist_recepcion && typeof checklist_recepcion === "object"
        ? {
            estado_fisico: String(
              checklist_recepcion.estado_fisico || "Sin observaciones físicas previas"
            ).trim(),
            incluye_cargador: Boolean(checklist_recepcion.incluye_cargador),
            incluye_funda: Boolean(checklist_recepcion.incluye_funda),
            respaldo_confirmado: Boolean(checklist_recepcion.respaldo_confirmado),
            acepto_terminos: Boolean(checklist_recepcion.acepto_terminos),
          }
        : null;

    const nextServiceId = getNextId(mockStore.servicios, (s) => s.id_service);
    const hasCita = Boolean(cita_fecha && cita_hora);
    const codigoCita = hasCita
      ? `LFX-CITA-${new Date().getFullYear()}-${String(nextServiceId).padStart(3, "0")}`
      : null;

    const isGarantia = Boolean(es_garantia);
    const origenId = id_servicio_origen ? parseInt(String(id_servicio_origen), 10) : null;

    const nuevoServicio: Servicio = {
      id_service: nextServiceId,
      id_cliente: userId,
      id_taller: tallerValido?.id_taller || 1,
      id_tecnico: null,
      id_equipo: equipoVinculado.id_equipo,
      id_direccion: nuevaDireccion.id_direccion,
      id_especialidad: 1,
      problema_reportado: String(problema || "").trim() || "Revisión técnica solicitada",
      diagnostico_tecnico: null,
      costo_total: 0,
      pagado: isGarantia,
      garantia_dias: getConfigPlataforma().garantia_estandar_dias,
      fecha_creacion: new Date(),
      codigo_qr: generateOrderQrToken(nextServiceId, equipoVinculado.id_equipo),
      modalidad: modalidadClean,
      cita_fecha: hasCita ? String(cita_fecha) : null,
      cita_hora: hasCita ? String(cita_hora) : null,
      codigo_cita: codigoCita,
      pin_seguridad: String(1000 + ((nextServiceId * 7919) % 9000)),
      eta_estimada: isGarantia
        ? "Prioridad Garantía · Revisión preferente en < 12 h"
        : hasCita
          ? `Cita confirmada · ${cita_fecha} ${cita_hora} h`
          : modalidadClean === "DOMICILIO"
            ? "Asignando técnico certificado en tu zona"
            : "Listo para recepción en sucursal",
      evidencias: cleanEvidencias,
      checklist_recepcion: cleanChecklist,
      es_garantia: isGarantia,
      id_servicio_origen: origenId && !isNaN(origenId) ? origenId : null,
      id_anuncio: matchedPromo ? matchedPromo.id_anuncio : null,
      promo_titulo: promoTitulo,
      promo_descuento_pct: promoDescuentoPct,
    };

    const detalleInicial = isGarantia
      ? `Reingreso bajo Garantía Digital LinkFix (costo $0 MXN)${
          origenId ? ` vinculado a la orden #${origenId}` : ""
        }. Atención prioritaria en ${tallerValido?.razon_social || "sucursal"}.`
      : hasCita
        ? `Orden y cita #${codigoCita} registradas (${modalidadClean}) para ${cita_fecha} a las ${cita_hora} h en ${tallerValido?.razon_social || "sucursal"}.`
        : `Solicitud registrada (${modalidadClean}) con código QR único y PIN de seguridad.`;

    // Persistencia directa en base de datos Supabase
    try {
      const sb = getServiceSupabase();

      // 1. Asegurar equipo en Supabase si no existe
      let finalEquipoId = equipoVinculado.id_equipo;
      const { data: dbEq } = await sb
        .from("equipos")
        .select("id_equipo")
        .eq("id_equipo", finalEquipoId)
        .maybeSingle();

      if (!dbEq) {
        const { data: insEq } = await sb
          .from("equipos")
          .insert({
            id_usuario: userId,
            id_tipo: equipoVinculado.id_tipo || 1,
            marca: equipoVinculado.marca,
            modelo: equipoVinculado.modelo,
            numero_serie: equipoVinculado.numero_serie,
            descripcion: equipoVinculado.descripcion,
            codigo_qr: equipoVinculado.codigo_qr,
          })
          .select("id_equipo")
          .single();
        if (insEq?.id_equipo) {
          finalEquipoId = insEq.id_equipo;
          equipoVinculado.id_equipo = finalEquipoId;
        }
      }

      // 2. Asegurar dirección en Supabase
      let finalDirId = nuevaDireccion.id_direccion;
      const { data: insDir } = await sb
        .from("direcciones")
        .insert({
          id_usuario: userId,
          calle_numero: nuevaDireccion.calle_numero,
          coordenadas_gps: nuevaDireccion.coordenadas_gps,
        })
        .select("id_direccion")
        .single();
      if (insDir?.id_direccion) {
        finalDirId = insDir.id_direccion;
        nuevaDireccion.id_direccion = finalDirId;
      }

      // 3. Insertar orden en tabla servicios de Supabase (id_tecnico: null obligatoriamente)
      const { data: insServicio } = await sb
        .from("servicios")
        .insert({
          id_cliente: userId,
          id_taller: tallerValido?.id_taller || 1,
          id_tecnico: null, // Regla de negocio: Únicamente el taller asigna técnico
          id_equipo: finalEquipoId,
          id_direccion: finalDirId,
          problema_reportado: nuevoServicio.problema_reportado,
          costo_total: 0,
          pagado: isGarantia,
          modalidad: modalidadClean,
          cita_fecha: hasCita ? String(cita_fecha) : null,
          cita_hora: hasCita ? String(cita_hora) : null,
          codigo_cita: codigoCita,
          pin_seguridad: nuevoServicio.pin_seguridad,
          codigo_qr: nuevoServicio.codigo_qr,
          checklist_recepcion: cleanChecklist as unknown as never,
          cotizacion_desglose: [],
          evidencias: cleanEvidencias as unknown as never,
          es_garantia: isGarantia,
          servicio_origen_id: origenId,
          id_anuncio: matchedPromo ? matchedPromo.id_anuncio : null,
          promo_titulo: promoTitulo,
          promo_descuento_pct: promoDescuentoPct,
        })
        .select()
        .single();

      if (insServicio) {
        nuevoServicio.id_service = insServicio.id_service;

        // Incrementar solicitudes generadas del anuncio si el cliente aplicó una promoción
        if (matchedPromo) {
          matchedPromo.solicitudes = Number(matchedPromo.solicitudes || 0) + 1;
          await sb
            .from("anuncios_taller")
            .update({ solicitudes: matchedPromo.solicitudes })
            .eq("id_anuncio", matchedPromo.id_anuncio);
        }

        // Historial inicial en Supabase
        await sb.from("historial_estados").insert({
          id_servicio: insServicio.id_service,
          estado: "RECIBIDO",
          nota: detalleInicial,
        });

        // Cita en Supabase si se agendó
        if (hasCita && codigoCita) {
          await sb.from("citas").insert({
            id_usuario: userId,
            id_taller: tallerValido?.id_taller || 1,
            modalidad: modalidadClean,
            dispositivo: `${equipoVinculado.marca} ${equipoVinculado.modelo}`,
            falla: nuevoServicio.problema_reportado,
            fecha: String(cita_fecha),
            hora: String(cita_hora),
            codigo: codigoCita,
            estado: "CONFIRMADA",
          });
        }
      }
    } catch (dbErr) {
      console.warn("Aviso: Registro guardado localmente, sincronización pendiente con Supabase:", dbErr);
    }

    mockStore.servicios.push(nuevoServicio);

    if (hasCita && codigoCita) {
      mockStore.citas.unshift({
        id_cita: getNextId(mockStore.citas, (c) => c.id_cita),
        id_usuario: userId,
        id_taller: tallerValido?.id_taller || 1,
        modalidad: modalidadClean,
        dispositivo: `${equipoVinculado.marca} ${equipoVinculado.modelo}`,
        falla: nuevoServicio.problema_reportado,
        fecha: String(cita_fecha),
        hora: String(cita_hora),
        estimado_min: isGarantia ? 0 : 750,
        estimado_max: isGarantia ? 0 : 1850,
        estado: "CONFIRMADA",
        codigo: codigoCita,
        creada_en: new Date(),
      });
    }

    mockStore.historial_estados.push({
      id_historial: getNextId(mockStore.historial_estados, (h) => h.id_historial),
      id_servicio: nuevoServicio.id_service,
      estado: "RECIBIDO",
      fecha_hora: new Date(),
      ubicacion_gps_tecnico: null,
      detalle: detalleInicial,
    });

    invalidateSyncCache();
    return NextResponse.json(nuevoServicio, { status: 201 });
  } catch (error) {
    console.error("Error al guardar servicio:", error);
    return NextResponse.json(
      { error: "Error interno al crear el servicio." },
      { status: 500 }
    );
  }
}
