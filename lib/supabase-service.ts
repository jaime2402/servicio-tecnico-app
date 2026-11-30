import { getServiceSupabase } from "@/lib/supabase";

export interface SessionContext {
  id: string | number;
  role: "CLIENTE" | "TECNICO" | "TALLER" | "ADMIN";
}

/**
 * SERVICIO CENTRALIZADO DE DATOS CON CONTROL DE ACCESO BASADO EN ROLES (RBAC)
 * Implementa aislamiento estricto de datos por rol y validación de reglas de negocio.
 */
export const SupabaseService = {
  // ============================================================================
  // 1. TALLERES (Directorio y Consultas)
  // ============================================================================
  async getTalleresActivos() {
    const sb = getServiceSupabase();
    const { data, error } = await sb
      .from("talleres")
      .select("*, direcciones(*)")
      .order("rating_promedio_calculado", { ascending: false });

    if (error) {
      console.error("Error obteniendo talleres:", error);
      return [];
    }
    return data || [];
  },

  async getTallerById(idTaller: number) {
    const sb = getServiceSupabase();
    const { data, error } = await sb
      .from("talleres")
      .select("*, direcciones(*)")
      .eq("id_taller", idTaller)
      .maybeSingle();

    if (error) console.error("Error obteniendo taller:", error);
    return data;
  },

  // ============================================================================
  // 2. ÓRDENES / SERVICIOS (Con Aislamiento Estricto RBAC)
  // ============================================================================
  async getServiciosByRole(session: SessionContext) {
    const sb = getServiceSupabase();
    const numericId = parseInt(session.id.toString(), 10);
    let query = sb
      .from("servicios")
      .select(`
        *,
        usuarios:id_cliente(*),
        equipos:id_equipo(*),
        direcciones:id_direccion(*),
        talleres:id_taller(*),
        tecnicos:id_tecnico(*),
        historial_estados(*),
        resenas(*)
      `)
      .order("fecha_creacion", { ascending: false });

    // Aislamiento RBAC:
    if (session.role === "CLIENTE") {
      // Cliente: Solo ve sus propias órdenes
      query = query.eq("id_cliente", numericId);
    } else if (session.role === "TECNICO") {
      // Técnico: Solo ve reparaciones asignadas a él directamente
      query = query.eq("id_tecnico", numericId);
    } else if (session.role === "TALLER") {
      // Taller: Solo ve reparaciones de su propia sucursal
      query = query.eq("id_taller", numericId);
    }
    // ADMIN ve todas las órdenes

    const { data, error } = await query;
    if (error) {
      console.error("Error obteniendo servicios:", error);
      return [];
    }
    return data || [];
  },

  async getServicioById(idService: number, session?: SessionContext) {
    const sb = getServiceSupabase();
    const { data, error } = await sb
      .from("servicios")
      .select(`
        *,
        usuarios:id_cliente(*),
        equipos:id_equipo(*),
        direcciones:id_direccion(*),
        talleres:id_taller(*),
        tecnicos:id_tecnico(*),
        historial_estados(*),
        resenas(*)
      `)
      .eq("id_service", idService)
      .maybeSingle();

    if (error || !data) return null;

    // Validación de acceso si se pasa sesión
    if (session) {
      const numericId = parseInt(session.id.toString(), 10);
      if (session.role === "CLIENTE" && data.id_cliente !== numericId) return null;
      if (session.role === "TECNICO" && data.id_tecnico !== numericId) return null;
      if (session.role === "TALLER" && data.id_taller !== numericId) return null;
    }

    return data;
  },

  /**
   * REGLA DE NEGOCIO: ASIGNACIÓN DE TÉCNICOS
   * Únicamente el usuario con rol TALLER (dueño de la sucursal) o ADMIN
   * puede asignar o reasignar técnicos de su plantilla a una orden.
   */
  async asignarTecnicoAOrden(
    idService: number,
    idTecnico: number | null,
    session: SessionContext
  ) {
    const numericSessionId = parseInt(session.id.toString(), 10);

    // Solo TALLER o ADMIN tienen permiso de asignación
    if (session.role !== "TALLER" && session.role !== "ADMIN") {
      throw new Error("Acceso denegado: Únicamente el taller puede asignar técnicos a sus servicios.");
    }

    const sb = getServiceSupabase();

    // Si es TALLER, verificar que la orden pertenezca a este taller
    if (session.role === "TALLER") {
      const { data: orden } = await sb
        .from("servicios")
        .select("id_taller")
        .eq("id_service", idService)
        .single();

      if (!orden || orden.id_taller !== numericSessionId) {
        throw new Error("No tienes autorización para gestionar órdenes de otra sucursal.");
      }

      // Si se está asignando un técnico, verificar que pertenezca a la plantilla de este taller
      if (idTecnico) {
        const { data: tecnico } = await sb
          .from("tecnicos")
          .select("id_taller")
          .eq("id_tecnico", idTecnico)
          .single();

        if (!tecnico || tecnico.id_taller !== numericSessionId) {
          throw new Error("El técnico seleccionado no pertenece a la plantilla de este taller.");
        }
      }
    }

    const { data, error } = await sb
      .from("servicios")
      .update({
        id_tecnico: idTecnico,
        updated_at: new Date().toISOString(),
      })
      .eq("id_service", idService)
      .select()
      .single();

    if (error) throw error;
    return data;
  },

  // ============================================================================
  // 3. CITAS (Con Aislamiento Estricto RBAC)
  // ============================================================================
  async getCitasByRole(session: SessionContext) {
    const sb = getServiceSupabase();
    const numericId = parseInt(session.id.toString(), 10);
    let query = sb
      .from("citas")
      .select("*, usuarios(*), talleres(*)")
      .order("fecha", { ascending: true });

    if (session.role === "CLIENTE") {
      query = query.eq("id_usuario", numericId);
    } else if (session.role === "TALLER") {
      query = query.eq("id_taller", numericId);
    } else if (session.role === "TECNICO") {
      // Los técnicos ven citas de su taller si están asignadas a ellos o de su sucursal
      const { data: tec } = await sb
        .from("tecnicos")
        .select("id_taller")
        .eq("id_tecnico", numericId)
        .single();
      if (tec?.id_taller) {
        query = query.eq("id_taller", tec.id_taller);
      } else {
        return [];
      }
    }

    const { data, error } = await query;
    if (error) {
      console.error("Error obteniendo citas:", error);
      return [];
    }
    return data || [];
  },

  // ============================================================================
  // 4. EQUIPOS (Aislamiento Cliente)
  // ============================================================================
  async getEquiposCliente(session: SessionContext) {
    if (session.role !== "CLIENTE" && session.role !== "ADMIN") {
      return [];
    }
    const sb = getServiceSupabase();
    const numericId = parseInt(session.id.toString(), 10);
    const query = sb
      .from("equipos")
      .select("*, tipos_equipo(*)")
      .order("created_at", { ascending: false });

    if (session.role === "CLIENTE") {
      query.eq("id_usuario", numericId);
    }

    const { data, error } = await query;
    if (error) {
      console.error("Error obteniendo equipos:", error);
      return [];
    }
    return data || [];
  },

  // ============================================================================
  // 5. GARANTÍAS (Aislamiento RBAC)
  // ============================================================================
  async getGarantiasByRole(session: SessionContext) {
    const sb = getServiceSupabase();
    const numericId = parseInt(session.id.toString(), 10);

    // Consultamos la tabla garantias o fallback a servicios finalizados con garantia_dias
    let query = sb
      .from("servicios")
      .select(`
        id_service,
        codigo_qr,
        garantia_dias,
        fecha_creacion,
        problema_reportado,
        id_cliente,
        id_taller,
        id_tecnico,
        id_equipo,
        equipos(*),
        talleres(*),
        tecnicos(*),
        historial_estados(*)
      `)
      .order("fecha_creacion", { ascending: false });

    if (session.role === "CLIENTE") {
      query = query.eq("id_cliente", numericId);
    } else if (session.role === "TECNICO") {
      query = query.eq("id_tecnico", numericId);
    } else if (session.role === "TALLER") {
      query = query.eq("id_taller", numericId);
    }

    const { data, error } = await query;
    if (error) {
      console.error("Error obteniendo garantías:", error);
      return [];
    }
    return data || [];
  },

  // ============================================================================
  // 6. REFACCIONES E INVENTARIO (Taller y Técnico de sucursal)
  // ============================================================================
  async getRefaccionesTaller(tallerId: number) {
    const sb = getServiceSupabase();
    const { data, error } = await sb
      .from("refacciones_taller")
      .select("*")
      .eq("id_taller", tallerId)
      .order("nombre", { ascending: true });

    if (error) {
      console.error("Error obteniendo refacciones:", error);
      return [];
    }
    return data || [];
  },

  // ============================================================================
  // 7. ANUNCIOS Y PROMOCIONES (Públicos / Administrados por Taller)
  // ============================================================================
  async getAnunciosActivos() {
    const sb = getServiceSupabase();
    const { data, error } = await sb
      .from("anuncios_taller")
      .select("*, talleres(*)")
      .eq("activo", true)
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Error obteniendo anuncios:", error);
      return [];
    }
    return data || [];
  },

  // ============================================================================
  // 8. TÉCNICOS POR TALLER (Plantilla)
  // ============================================================================
  async getTecnicosPorTaller(tallerId: number) {
    const sb = getServiceSupabase();
    const { data, error } = await sb
      .from("tecnicos")
      .select("*")
      .eq("id_taller", tallerId)
      .order("nom_1", { ascending: true });

    if (error) {
      console.error("Error obteniendo plantilla de técnicos:", error);
      return [];
    }
    return data || [];
  },
};
