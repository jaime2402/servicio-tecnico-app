import { getFullServicios, mockStore } from "@/lib/mock-data";

export function computeRemainingWarrantyDays(
  fechaCreacion: Date,
  garantiaDiasTotal = 90
): number {
  const diasPasados = Math.floor(
    (Date.now() - fechaCreacion.getTime()) / 86400000
  );
  return Math.max(0, garantiaDiasTotal - diasPasados);
}

export function serializeOrderLivePayload(idServicio: number) {
  const pedido = getFullServicios().find((s) => s.id_service === idServicio);
  if (!pedido) return null;

  const mensajesOrden = mockStore.mensajes_chat
    .filter((m) => m.id_servicio === idServicio)
    .sort((a, b) => a.fecha_envio.getTime() - b.fecha_envio.getTime());

  const ultimoMensaje = mensajesOrden[mensajesOrden.length - 1] || null;
  const resena = pedido.rese_as[0] || null;

  const estadoActual = pedido.historial_estados[0]?.estado || "RECIBIDO";
  const isFinalizado = estadoActual === "FINALIZADO" || estadoActual === "COMPLETADO";
  const garantiaDiasTotal = pedido.garantia_dias || 90;
  let garantiaDiasRestantes = 0;
  if (isFinalizado) {
    const diasPasados = Math.floor(
      (Date.now() - pedido.fecha_creacion.getTime()) / 86400000
    );
    garantiaDiasRestantes = Math.max(0, garantiaDiasTotal - diasPasados);
  }

  return {
    id_service: pedido.id_service,
    id_equipo: pedido.equipos.id_equipo,
    id_tipo: pedido.equipos.id_tipo,
    tipoEquipo: pedido.equipos.tipos_equipo?.nombre_tipo || "Dispositivo",
    marca: pedido.equipos.marca,
    modelo: pedido.equipos.modelo,
    numeroSerie: pedido.equipos.numero_serie,
    codigoQrEquipo: pedido.equipos.codigo_qr,
    codigoQrOrden: pedido.codigo_qr,
    problemaReportado: pedido.problema_reportado,
    diagnosticoTecnico: pedido.diagnostico_tecnico,
    costoTotal: Number(pedido.costo_total || 0),
    pagado: Boolean(pedido.pagado),
    metodoPago: pedido.metodo_pago || "Tarjeta",
    estadoActual,
    tallerNombre: pedido.talleres?.razon_social || "Centro LinkFix",
    tallerTelefono: pedido.talleres?.telefono || null,
    direccionTexto: pedido.direcciones.colonia
      ? `${pedido.direcciones.calle_numero} (${pedido.direcciones.colonia})`
      : pedido.direcciones.calle_numero,
    coordenadasGps: pedido.direcciones.coordenadas_gps || null,
    modalidad: pedido.modalidad || "DOMICILIO",
    citaFecha: pedido.cita_fecha || null,
    citaHora: pedido.cita_hora || null,
    codigoCita: pedido.codigo_cita || null,
    pinSeguridad:
      pedido.pin_seguridad || String(1000 + ((pedido.id_service * 7919) % 9000)),
    pinVerificado: Boolean(pedido.pin_verificado),
    pinVerificadoEn: pedido.pin_verificado_en
      ? pedido.pin_verificado_en.toISOString()
      : null,
    etaEstimada: pedido.eta_estimada || null,
    cotizacionDesglose: pedido.cotizacion_desglose || [],
    evidencias: pedido.evidencias || [],
    checklistRecepcion: pedido.checklist_recepcion || null,
    esGarantia: Boolean(pedido.es_garantia),
    idServicioOrigen: pedido.id_servicio_origen || null,
    promoTitulo: pedido.promo_titulo || null,
    promoDescuentoPct: Number(pedido.promo_descuento_pct || 0),
    garantiaDias: garantiaDiasTotal,
    garantiaDiasRestantes,
    facturaSolicitada: Boolean(pedido.factura_solicitada),
    facturaFolio: pedido.factura_folio || null,
    datosFiscalesCliente: pedido.usuarios?.datos_fiscales || null,
    cliente: {
      id_usuario: pedido.usuarios.id_usuario,
      nombreCompleto: `${pedido.usuarios.nom_1} ${pedido.usuarios.apellido_1}`,
      telefono: pedido.usuarios.telefono || null,
      email: pedido.usuarios.email,
    },
    tecnico: pedido.tecnicos
      ? {
          id_tecnico: pedido.tecnicos.id_tecnico,
          nombreCompleto: `${pedido.tecnicos.nom_1} ${pedido.tecnicos.apellido_1}`,
          nom_1: pedido.tecnicos.nom_1,
        }
      : null,
    historial: pedido.historial_estados.map((h) => ({
      id_historial: h.id_historial,
      estado: h.estado,
      fechaIso: h.fecha_hora.toISOString(),
      ubicacionGps: h.ubicacion_gps_tecnico,
      detalle: h.detalle || null,
    })),
    mensajesCount: mensajesOrden.length,
    ultimoMensaje: ultimoMensaje
      ? {
          id_mensaje: ultimoMensaje.id_mensaje,
          remitente_tipo: ultimoMensaje.remitente_tipo,
          mensaje: ultimoMensaje.mensaje,
          fechaIso: ultimoMensaje.fecha_envio.toISOString(),
        }
      : null,
    resena: resena
      ? {
          id_resena: resena.id_rese_a,
          estrellas: resena.estrellas,
          comentario: resena.comentario,
          fechaPublicacion: resena.fecha_publicacion.toISOString(),
          respuestaTecnico: resena.respuesta_tecnico || null,
          fechaRespuesta: resena.fecha_respuesta
            ? resena.fecha_respuesta.toISOString()
            : null,
        }
      : null,
  };
}

export type SerializedOrderLivePayload = NonNullable<
  ReturnType<typeof serializeOrderLivePayload>
>;
