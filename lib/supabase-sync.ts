import { getServiceSupabase } from "@/lib/supabase";
import { mockStore, type MockStore } from "@/lib/mock-data";

let lastSyncTime = 0;
let inFlightSync: Promise<void> | null = null;
const SYNC_INTERVAL_MS = 10000; // 10 segundos de caché para evitar sobrecargar Supabase

/**
 * Invalida el caché de sincronización para forzar una lectura fresca en la siguiente consulta
 * (útil tras mutaciones entre perfiles: Admin, Taller, Técnico o Cliente).
 */
export function invalidateSyncCache(): void {
  lastSyncTime = 0;
}

/**
 * Sincroniza dinámicamente el almacén en memoria con los registros reales de Supabase.
 * Utiliza deduplicación single-flight para evitar ráfagas de consultas paralelas.
 */
export async function syncStoreWithSupabase(force = false): Promise<void> {
  const now = Date.now();
  if (!force && now - lastSyncTime < SYNC_INTERVAL_MS) {
    return;
  }

  if (inFlightSync) {
    return inFlightSync;
  }

  inFlightSync = (async () => {
    try {
    const sb = getServiceSupabase();

    // Consultas en paralelo para máximo rendimiento
    const [
      adminsRes,
      direccionesRes,
      tiposEquipoRes,
      talleresRes,
      tecnicosRes,
      usuariosRes,
      equiposRes,
      serviciosRes,
      citasRes,
      anunciosRes,
      refaccionesRes,
      historialRes,
      mensajesRes,
      solicitudesRefRes,
      suscripcionesRes,
      vinculacionesRes,
      resenasRes,
      ticketsRes,
      configRes,
    ] = await Promise.all([
      sb.from("admin_users").select("*"),
      sb.from("direcciones").select("*"),
      sb.from("tipos_equipo").select("*"),
      sb.from("talleres").select("*"),
      sb.from("tecnicos").select("*"),
      sb.from("usuarios").select("*"),
      sb.from("equipos").select("*"),
      sb.from("servicios").select("*").order("fecha_creacion", { ascending: false }),
      sb.from("citas").select("*").order("fecha", { ascending: true }),
      sb.from("anuncios_taller").select("*"),
      sb.from("refacciones_taller").select("*"),
      sb.from("historial_estados").select("*"),
      sb.from("mensajes_chat").select("*"),
      sb.from("solicitudes_refacciones").select("*"),
      sb.from("suscripciones_taller").select("*"),
      sb.from("solicitudes_vinculacion_taller").select("*"),
      sb.from("resenas").select("*"),
      sb.from("tickets_soporte").select("*"),
      sb.from("configuracion_plataforma").select("*").eq("id", 1).maybeSingle(),
    ]);

    // 0. Administradores, Direcciones y Tipos de Equipo
    if (adminsRes.data) {
      mockStore.admins = adminsRes.data.map((a: any) => ({
        id_admin: a.id_admin,
        nombre: a.nombre,
        email: a.email,
        password: a.password_hash || "",
        nivel_privilegio: a.nivel_privilegio || "SUPERADMIN",
      }));
    }

    if (direccionesRes.data) {
      mockStore.direcciones = direccionesRes.data.map((d: any) => ({
        id_direccion: d.id_direccion,
        id_usuario: d.id_usuario ?? null,
        calle_numero: d.calle_numero,
        colonia: d.colonia ?? null,
        coordenadas_gps: d.coordenadas_gps ?? null,
        etiqueta: d.etiqueta ?? "Casa",
        principal: Boolean(d.principal),
      }));
    }

    if (tiposEquipoRes.data) {
      mockStore.tipos_equipo = tiposEquipoRes.data.map((te: any) => ({
        id_tipo: te.id_tipo,
        nombre_tipo: te.nombre_tipo,
      }));
    }

    // 1. Talleres
    if (talleresRes.data) {
      mockStore.talleres = talleresRes.data.map((t: any) => ({
        id_taller: t.id_taller,
        razon_social: t.razon_social,
        rfc: t.rfc,
        documentos_validos: t.documentos_validos ?? true,
        id_direccion: t.id_direccion,
        rating_promedio_calculado: Number(t.rating_promedio_calculado ?? 0),
        horario: t.horario || "Lun-Sáb 9:00 - 19:00",
        telefono: t.telefono || "",
        tiempo_espera: t.tiempo_espera || "24 a 48 hrs",
        especialidades: t.especialidades || [],
        servicio_domicilio: t.servicio_domicilio ?? true,
        abierto: t.abierto ?? true,
        descripcion: t.descripcion || "",
        email_dueno: t.email_dueno || "",
        password_dueno: t.password_dueno || "",
        nombre_dueno: t.nombre_dueno || "",
        codigo_invitacion: t.codigo_invitacion || `LFX-TAL-${t.id_taller}`,
        kyb_expediente: t.kyb_expediente || null,
      }));
    }

    // 2. Técnicos
    if (tecnicosRes.data) {
      mockStore.tecnicos = tecnicosRes.data.map((tec: any) => ({
        id_tecnico: tec.id_tecnico,
        id_taller: tec.id_taller,
        nom_1: tec.nom_1,
        nom_2: tec.nom_2,
        apellido_1: tec.apellido_1,
        apellido_2: tec.apellido_2,
        email: tec.email,
        password: tec.password_hash || "",
        telefono: tec.telefono,
        disponible: tec.disponible ?? true,
        especialidadIds: [1, 2],
      }));
    }

    // 3. Usuarios / Clientes
    if (usuariosRes.data) {
      mockStore.usuarios = usuariosRes.data.map((u: any) => ({
        id_usuario: u.id_usuario,
        nom_1: u.nom_1,
        nom_2: u.nom_2,
        apellido_1: u.apellido_1,
        apellido_2: u.apellido_2,
        email: u.email,
        password: u.password_hash || "",
        telefono: u.telefono,
        role: u.role || "CLIENTE",
        datos_fiscales: u.datos_fiscales as any,
        metodos_pago: (u.metodos_pago as any) || [],
      }));
    }

    // 4. Equipos
    if (equiposRes.data) {
      mockStore.equipos = equiposRes.data.map((eq: any) => ({
        id_equipo: eq.id_equipo,
        id_usuario: eq.id_usuario,
        id_tipo: eq.id_tipo,
        marca: eq.marca,
        modelo: eq.modelo,
        numero_serie: eq.numero_serie,
        descripcion: eq.descripcion,
        codigo_qr: eq.codigo_qr || `LFX-EQ-${eq.id_equipo}`,
      }));
    }

    // 5. Servicios / Órdenes
    if (serviciosRes.data) {
      mockStore.servicios = serviciosRes.data.map((s: any) => ({
        id_service: s.id_service,
        id_cliente: s.id_cliente,
        id_taller: s.id_taller,
        id_tecnico: s.id_tecnico,
        id_direccion: s.id_direccion || 1,
        id_especialidad: 1,
        id_equipo: s.id_equipo,
        problema_reportado: s.problema_reportado,
        diagnostico_tecnico: s.diagnostico_tecnico,
        costo_total: Number(s.costo_total || 0),
        fecha_creacion: new Date(s.fecha_creacion),
        pagado: Boolean(s.pagado),
        metodo_pago: (s.metodo_pago as any) || "Tarjeta",
        garantia_dias: s.garantia_dias || 90,
        codigo_qr: s.codigo_qr || `LFX-SRV-${s.id_service}`,
        modalidad: (s.modalidad as any) || "DOMICILIO",
        cita_fecha: s.cita_fecha,
        cita_hora: s.cita_hora,
        codigo_cita: s.codigo_cita,
        pin_seguridad: s.pin_seguridad || "1234",
        pin_verificado: Boolean(s.pin_verificado),
        pin_verificado_en: s.pin_verificado_en ? new Date(s.pin_verificado_en) : null,
        eta_estimada: s.eta_estimada,
        checklist_recepcion: s.checklist_recepcion as any,
        cotizacion_desglose: (s.cotizacion_desglose as any) || [],
        evidencias: (s.evidencias as any) || [],
        es_garantia: Boolean(s.es_garantia),
        id_servicio_origen: s.servicio_origen_id,
        id_anuncio: s.id_anuncio ?? null,
        promo_titulo: s.promo_titulo ?? null,
        promo_descuento_pct: Number(s.promo_descuento_pct || 0),
      }));
    }

    // 6. Citas
    if (citasRes.data) {
      mockStore.citas = citasRes.data.map((c: any) => ({
        id_cita: c.id_cita,
        id_usuario: c.id_usuario,
        id_taller: c.id_taller,
        modalidad: (c.modalidad as any) || "DOMICILIO",
        dispositivo: c.dispositivo,
        falla: c.falla,
        fecha: c.fecha,
        hora: c.hora,
        estimado_min: Number(c.estimado_min || 0),
        estimado_max: Number(c.estimado_max || 0),
        estado: (c.estado as any) || "CONFIRMADA",
        codigo: c.codigo || `CIT-${c.id_cita}`,
        creada_en: new Date(c.creada_en),
      }));
    }

    // 7. Refacciones
    if (refaccionesRes.data) {
      mockStore.refacciones_taller = refaccionesRes.data.map((r: any) => ({
        id_refaccion: r.id_refaccion,
        id_taller: r.id_taller,
        sku: r.sku,
        nombre: r.nombre,
        categoria: (r.categoria as any) || "General",
        compatibilidad: r.compatibilidad || "",
        stock: r.stock,
        stock_minimo: r.stock_minimo,
        costo_unitario: Number(r.costo_unitario || 0),
        precio_sugerido: Number(r.precio_sugerido || 0),
        ubicacion_estante: r.ubicacion_estante || "A-1",
      }));
    }

    // 8. Historial de estados
    if (historialRes.data) {
      mockStore.historial_estados = historialRes.data.map((h: any) => ({
        id_historial: h.id_historial,
        id_servicio: h.id_servicio,
        estado: h.estado,
        fecha_hora: new Date(h.fecha_hora),
        ubicacion_gps_tecnico: h.ubicacion_gps_tecnico,
        detalle: h.nota,
      }));
    }

    // 9. Mensajes de chat
    if (mensajesRes.data) {
      mockStore.mensajes_chat = mensajesRes.data.map((m: any) => ({
        id_mensaje: m.id_mensaje,
        id_servicio: m.id_servicio,
        remitente_tipo: m.remitente_tipo,
        mensaje: m.mensaje,
        imagen_url: m.adjunto_url,
        fecha_envio: new Date(m.fecha_envio),
      }));
    }

    // 10. Solicitudes de refacciones especiales
    if (solicitudesRefRes.data) {
      mockStore.solicitudes_refacciones = solicitudesRefRes.data.map((sr: any) => ({
        id_solicitud_ref: sr.id_solicitud_ref,
        id_taller: sr.id_taller,
        id_tecnico: sr.id_tecnico,
        id_refaccion: sr.id_refaccion,
        nombre_pieza: sr.nombre_pieza,
        cantidad: sr.cantidad,
        id_servicio: sr.id_servicio,
        nota: sr.nota,
        estado: sr.estado || "PENDIENTE",
        creada_en: new Date(sr.creada_en || Date.now()),
      }));
    }

    // 11. Anuncios de taller
    if (anunciosRes.data) {
      mockStore.anuncios = anunciosRes.data.map((ad: any) => ({
        id_anuncio: ad.id_anuncio,
        id_taller: ad.id_taller,
        titulo: ad.titulo,
        descripcion: ad.descripcion || "",
        etiqueta_promo: ad.etiqueta_promo || "OFERTA",
        categoria: (ad.categoria as any) || "General",
        imagen_url: ad.imagen_url || "/images/nosotros/tecnico_reparando.png",
        resena_destacada_id: ad.resena_destacada_id,
        vigencia_hasta: new Date(ad.vigencia_hasta || Date.now() + 15 * 86400000),
        activo: Boolean(ad.activo),
        vistas: Number(ad.vistas || 0),
        clics: Number(ad.clics || 0),
        solicitudes: Number(ad.solicitudes || 0),
        creado_en: new Date(ad.created_at || Date.now()),
      }));
    }

    // 12. Suscripciones de talleres
    if (suscripcionesRes.data && suscripcionesRes.data.length > 0) {
      for (const s of suscripcionesRes.data) {
        const taller = mockStore.talleres.find((t) => t.id_taller === s.id_taller);
        if (taller) {
          taller.suscripcion = {
            plan: s.plan || "FREE",
            estado: s.estado || "ACTIVA",
            precio_mensual: Number(s.precio_mensual || 0),
            periodo: s.periodo || "MENSUAL",
            fecha_inicio: s.fecha_inicio ? new Date(s.fecha_inicio) : null,
            fecha_fin: s.fecha_fin ? new Date(s.fecha_fin) : null,
            renovacion_auto: Boolean(s.renovacion_auto),
          };
        }
      }
    }

    // 13. Solicitudes de vinculación de técnicos
    if (vinculacionesRes.data) {
      mockStore.solicitudes_tecnicos = vinculacionesRes.data.map((sv: any) => ({
        id_solicitud: sv.id_solicitud,
        id_tecnico: sv.id_tecnico,
        id_taller: sv.id_taller,
        mensaje: sv.mensaje || "",
        estado: sv.estado || "PENDIENTE",
        creada_en: new Date(sv.creada_en || Date.now()),
        respondida_en: sv.respondida_en ? new Date(sv.respondida_en) : null,
        motivo_respuesta: sv.motivo_respuesta || null,
      }));
    }

    // 14. Reseñas
    if (resenasRes.data) {
      mockStore.resenas = resenasRes.data.map((r: any) => {
        const fechaPub = r.fecha_publicacion ?? r.fecha ?? new Date().toISOString();
        const score = Number(r.estrellas ?? r.calificacion ?? 5);
        return {
          id_rese_a: r.id_resena ?? r.id_rese_a,
          id_servicio: r.id_servicio,
          id_usuario: r.id_usuario,
          id_tecnico: r.id_tecnico ?? null,
          calificacion: score,
          estrellas: score,
          comentario: r.comentario ?? null,
          fecha: new Date(fechaPub),
          fecha_publicacion: new Date(fechaPub),
          respuesta_tecnico: r.respuesta_tecnico ?? null,
          fecha_respuesta: r.fecha_respuesta ? new Date(r.fecha_respuesta) : null,
        };
      });
    }

    // 15. Tickets de soporte
    if (ticketsRes.data) {
      mockStore.tickets_soporte = ticketsRes.data.map((tk: any) => {
        const creadorId = Number(tk.creador_id);
        let resolvedName = tk.creador_nombre || "";
        let resolvedEmail = tk.creador_email || "";
        let resolvedBranch: string | null = tk.sucursal_nombre ?? null;

        if (tk.creador_role === "CLIENTE") {
          const u = mockStore.usuarios.find((x) => x.id_usuario === creadorId);
          if (u) {
            if (!resolvedName) {
              resolvedName =
                [u.nom_1, u.nom_2, u.apellido_1, u.apellido_2].filter(Boolean).join(" ") ||
                "Cliente";
            }
            if (!resolvedEmail) resolvedEmail = u.email || "";
          }
          if (!resolvedBranch && tk.id_servicio) {
            const srv = mockStore.servicios.find((s) => s.id_service === tk.id_servicio);
            if (srv?.id_taller) {
              resolvedBranch =
                mockStore.talleres.find((t) => t.id_taller === srv.id_taller)?.razon_social ??
                null;
            }
          }
        } else if (tk.creador_role === "TECNICO") {
          const tech = mockStore.tecnicos.find((x) => x.id_tecnico === creadorId);
          if (tech) {
            if (!resolvedName) {
              resolvedName =
                [tech.nom_1, tech.nom_2, tech.apellido_1, tech.apellido_2]
                  .filter(Boolean)
                  .join(" ") || "Especialista";
            }
            if (!resolvedEmail) resolvedEmail = tech.email || "";
            if (!resolvedBranch && tech.id_taller) {
              resolvedBranch =
                mockStore.talleres.find((t) => t.id_taller === tech.id_taller)?.razon_social ??
                null;
            }
          }
        } else if (tk.creador_role === "TALLER") {
          const tal = mockStore.talleres.find((x) => x.id_taller === creadorId);
          if (tal) {
            if (!resolvedName) resolvedName = tal.razon_social || "Taller";
            if (!resolvedEmail) resolvedEmail = tal.email_dueno || "";
            if (!resolvedBranch) resolvedBranch = tal.razon_social || null;
          }
        }

        const parsedMsgs = Array.isArray(tk.mensajes)
          ? tk.mensajes.map((m: any) => ({
              ...m,
              fecha_envio: new Date(m.fecha_envio || Date.now()),
            }))
          : [];

        const rawEstado = String(tk.estado || "ABIERTO").toUpperCase();
        let mappedEstado: "ABIERTO" | "EN_REVISION" | "ESPERANDO_USUARIO" | "RESUELTO" =
          "ABIERTO";
        if (rawEstado === "RESUELTO") {
          mappedEstado = "RESUELTO";
        } else if (rawEstado === "EN_PROCESO" || rawEstado === "EN_REVISION" || rawEstado === "ESPERANDO_USUARIO") {
          const lastPublic = [...parsedMsgs]
            .reverse()
            .find((m: any) => m.remitente_role !== "SISTEMA" && !m.nota_interna);
          mappedEstado =
            lastPublic?.remitente_role === "ADMIN" ? "ESPERANDO_USUARIO" : "EN_REVISION";
        }

        return {
          id_ticket: tk.id_ticket,
          folio: tk.folio || `SUP-${1000 + tk.id_ticket}`,
          creador_role: tk.creador_role,
          creador_id: tk.creador_id,
          creador_nombre: resolvedName || "Usuario LinkFix",
          creador_email: resolvedEmail,
          sucursal_nombre: resolvedBranch,
          id_servicio: tk.id_servicio ?? null,
          categoria: tk.categoria || "Soporte General",
          prioridad: tk.prioridad || "MEDIA",
          estado: mappedEstado,
          asunto: tk.asunto,
          creado_en: new Date(tk.fecha_creacion || Date.now()),
          actualizado_en: new Date(tk.updated_at || tk.fecha_creacion || Date.now()),
          mensajes: parsedMsgs,
        };
      });
    }

    // 16. Configuración global
    if (configRes.data) {
      mockStore.config_plataforma = {
        garantia_estandar_dias: mockStore.config_plataforma?.garantia_estandar_dias ?? 90,
        sla_horas: mockStore.config_plataforma?.sla_horas ?? 24,
        comision_base_pct: mockStore.config_plataforma?.comision_base_pct ?? 30,
        comision_bono_pct: mockStore.config_plataforma?.comision_bono_pct ?? 35,
        registro_talleres_abierto: mockStore.config_plataforma?.registro_talleres_abierto ?? true,
        kyb_requerido: mockStore.config_plataforma?.kyb_requerido ?? true,
        soporte_email: mockStore.config_plataforma?.soporte_email ?? "soporte@linkfix.com",
        aviso_global: configRes.data.aviso_global || "",
      };
    }

    lastSyncTime = Date.now();
    } catch (err) {
      console.warn("Aviso: No se pudo completar la sincronización con Supabase:", err);
    } finally {
      inFlightSync = null;
    }
  })();

  return inFlightSync;
}
