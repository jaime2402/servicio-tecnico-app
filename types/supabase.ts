export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export interface Database {
  public: {
    Tables: {
      admin_users: {
        Row: {
          id_admin: number;
          nombre: string;
          email: string;
          password_hash: string;
          nivel_privilegio: string;
          created_at: string;
        };
        Insert: {
          id_admin?: number;
          nombre: string;
          email: string;
          password_hash: string;
          nivel_privilegio?: string;
          created_at?: string;
        };
        Update: {
          id_admin?: number;
          nombre?: string;
          email?: string;
          password_hash?: string;
          nivel_privilegio?: string;
          created_at?: string;
        };
      };
      usuarios: {
        Row: {
          id_usuario: number;
          nom_1: string;
          nom_2: string | null;
          apellido_1: string;
          apellido_2: string | null;
          email: string;
          password_hash: string;
          telefono: string | null;
          role: string;
          datos_fiscales: Json | null;
          metodos_pago: Json | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id_usuario?: number;
          nom_1: string;
          nom_2?: string | null;
          apellido_1: string;
          apellido_2?: string | null;
          email: string;
          password_hash: string;
          telefono?: string | null;
          role?: string;
          datos_fiscales?: Json | null;
          metodos_pago?: Json | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id_usuario?: number;
          nom_1?: string;
          nom_2?: string | null;
          apellido_1?: string;
          apellido_2?: string | null;
          email?: string;
          password_hash?: string;
          telefono?: string | null;
          role?: string;
          datos_fiscales?: Json | null;
          metodos_pago?: Json | null;
          created_at?: string;
          updated_at?: string;
        };
      };
      direcciones: {
        Row: {
          id_direccion: number;
          id_usuario: number | null;
          calle_numero: string;
          colonia: string | null;
          coordenadas_gps: string | null;
          etiqueta: string;
          principal: boolean;
          created_at: string;
        };
        Insert: {
          id_direccion?: number;
          id_usuario?: number | null;
          calle_numero: string;
          colonia?: string | null;
          coordenadas_gps?: string | null;
          etiqueta?: string;
          principal?: boolean;
          created_at?: string;
        };
        Update: {
          id_direccion?: number;
          id_usuario?: number | null;
          calle_numero?: string;
          colonia?: string | null;
          coordenadas_gps?: string | null;
          etiqueta?: string;
          principal?: boolean;
          created_at?: string;
        };
      };
      talleres: {
        Row: {
          id_taller: number;
          razon_social: string;
          rfc: string;
          documentos_validos: boolean;
          id_direccion: number | null;
          rating_promedio_calculado: number;
          horario: string | null;
          telefono: string | null;
          tiempo_espera: string | null;
          especialidades: string[] | null;
          servicio_domicilio: boolean;
          abierto: boolean;
          descripcion: string | null;
          email_dueno: string | null;
          password_dueno: string | null;
          nombre_dueno: string | null;
          codigo_invitacion: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id_taller?: number;
          razon_social: string;
          rfc: string;
          documentos_validos?: boolean;
          id_direccion?: number | null;
          rating_promedio_calculado?: number;
          horario?: string | null;
          telefono?: string | null;
          tiempo_espera?: string | null;
          especialidades?: string[] | null;
          servicio_domicilio?: boolean;
          abierto?: boolean;
          descripcion?: string | null;
          email_dueno?: string | null;
          password_dueno?: string | null;
          nombre_dueno?: string | null;
          codigo_invitacion?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id_taller?: number;
          razon_social?: string;
          rfc?: string;
          documentos_validos?: boolean;
          id_direccion?: number | null;
          rating_promedio_calculado?: number;
          horario?: string | null;
          telefono?: string | null;
          tiempo_espera?: string | null;
          especialidades?: string[] | null;
          servicio_domicilio?: boolean;
          abierto?: boolean;
          descripcion?: string | null;
          email_dueno?: string | null;
          password_dueno?: string | null;
          nombre_dueno?: string | null;
          codigo_invitacion?: string | null;
          created_at?: string;
          updated_at?: string;
        };
      };
      suscripciones_taller: {
        Row: {
          id_suscripcion: number;
          id_taller: number;
          plan: "FREE" | "PRO" | "PARTNER";
          estado: "ACTIVA" | "CANCELADA" | "VENCIDA";
          precio_mensual: number;
          periodo: "MENSUAL" | "ANUAL";
          fecha_inicio: string | null;
          fecha_fin: string | null;
          renovacion_auto: boolean;
          created_at: string;
        };
        Insert: {
          id_suscripcion?: number;
          id_taller: number;
          plan?: "FREE" | "PRO" | "PARTNER";
          estado?: "ACTIVA" | "CANCELADA" | "VENCIDA";
          precio_mensual?: number;
          periodo?: "MENSUAL" | "ANUAL";
          fecha_inicio?: string | null;
          fecha_fin?: string | null;
          renovacion_auto?: boolean;
          created_at?: string;
        };
        Update: {
          id_suscripcion?: number;
          id_taller?: number;
          plan?: "FREE" | "PRO" | "PARTNER";
          estado?: "ACTIVA" | "CANCELADA" | "VENCIDA";
          precio_mensual?: number;
          periodo?: "MENSUAL" | "ANUAL";
          fecha_inicio?: string | null;
          fecha_fin?: string | null;
          renovacion_auto?: boolean;
          created_at?: string;
        };
      };
      anuncios_taller: {
        Row: {
          id_anuncio: number;
          id_taller: number;
          titulo: string;
          descripcion: string | null;
          etiqueta_promo: string | null;
          categoria: string | null;
          imagen_url: string | null;
          resena_destacada_id: number | null;
          vigencia_hasta: string | null;
          activo: boolean;
          vistas: number;
          clics: number;
          solicitudes: number;
          created_at: string;
        };
        Insert: {
          id_anuncio?: number;
          id_taller: number;
          titulo: string;
          descripcion?: string | null;
          etiqueta_promo?: string | null;
          categoria?: string | null;
          imagen_url?: string | null;
          resena_destacada_id?: number | null;
          vigencia_hasta?: string | null;
          activo?: boolean;
          vistas?: number;
          clics?: number;
          solicitudes?: number;
          created_at?: string;
        };
        Update: {
          id_anuncio?: number;
          id_taller?: number;
          titulo?: string;
          descripcion?: string | null;
          etiqueta_promo?: string | null;
          categoria?: string | null;
          imagen_url?: string | null;
          resena_destacada_id?: number | null;
          vigencia_hasta?: string | null;
          activo?: boolean;
          vistas?: number;
          clics?: number;
          solicitudes?: number;
          created_at?: string;
        };
      };
      tecnicos: {
        Row: {
          id_tecnico: number;
          id_taller: number | null;
          nom_1: string;
          nom_2: string | null;
          apellido_1: string;
          apellido_2: string | null;
          email: string;
          password_hash: string;
          telefono: string | null;
          disponible: boolean;
          rating_promedio: number;
          servicios_completados: number;
          anios_experiencia: number;
          especialidades: string[] | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id_tecnico?: number;
          id_taller?: number | null;
          nom_1: string;
          nom_2?: string | null;
          apellido_1: string;
          apellido_2?: string | null;
          email: string;
          password_hash: string;
          telefono?: string | null;
          disponible?: boolean;
          rating_promedio?: number;
          servicios_completados?: number;
          anios_experiencia?: number;
          especialidades?: string[] | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id_tecnico?: number;
          id_taller?: number | null;
          nom_1?: string;
          nom_2?: string | null;
          apellido_1?: string;
          apellido_2?: string | null;
          email?: string;
          password_hash?: string;
          telefono?: string | null;
          disponible?: boolean;
          rating_promedio?: number;
          servicios_completados?: number;
          anios_experiencia?: number;
          especialidades?: string[] | null;
          created_at?: string;
          updated_at?: string;
        };
      };
      solicitudes_vinculacion_taller: {
        Row: {
          id_solicitud: number;
          id_tecnico: number;
          id_taller: number;
          mensaje: string | null;
          estado: "PENDIENTE" | "APROBADA" | "RECHAZADA";
          creada_en: string;
          respondida_en: string | null;
          motivo_respuesta: string | null;
        };
        Insert: {
          id_solicitud?: number;
          id_tecnico: number;
          id_taller: number;
          mensaje?: string | null;
          estado?: "PENDIENTE" | "APROBADA" | "RECHAZADA";
          creada_en?: string;
          respondida_en?: string | null;
          motivo_respuesta?: string | null;
        };
        Update: {
          id_solicitud?: number;
          id_tecnico?: number;
          id_taller?: number;
          mensaje?: string | null;
          estado?: "PENDIENTE" | "APROBADA" | "RECHAZADA";
          creada_en?: string;
          respondida_en?: string | null;
          motivo_respuesta?: string | null;
        };
      };
      refacciones_taller: {
        Row: {
          id_refaccion: number;
          id_taller: number;
          sku: string;
          nombre: string;
          categoria: string;
          compatibilidad: string | null;
          stock: number;
          stock_minimo: number;
          costo_unitario: number;
          precio_sugerido: number;
          ubicacion_estante: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id_refaccion?: number;
          id_taller: number;
          sku: string;
          nombre: string;
          categoria: string;
          compatibilidad?: string | null;
          stock?: number;
          stock_minimo?: number;
          costo_unitario?: number;
          precio_sugerido?: number;
          ubicacion_estante?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id_refaccion?: number;
          id_taller?: number;
          sku?: string;
          nombre?: string;
          categoria?: string;
          compatibilidad?: string | null;
          stock?: number;
          stock_minimo?: number;
          costo_unitario?: number;
          precio_sugerido?: number;
          ubicacion_estante?: string | null;
          created_at?: string;
          updated_at?: string;
        };
      };
      solicitudes_refacciones: {
        Row: {
          id_solicitud_ref: number;
          id_taller: number;
          id_tecnico: number;
          id_refaccion: number | null;
          nombre_pieza: string;
          cantidad: number;
          id_servicio: number | null;
          nota: string | null;
          estado: "PENDIENTE" | "EN_CAMINO" | "RECIBIDA";
          creada_en: string;
        };
        Insert: {
          id_solicitud_ref?: number;
          id_taller: number;
          id_tecnico: number;
          id_refaccion?: number | null;
          nombre_pieza: string;
          cantidad?: number;
          id_servicio?: number | null;
          nota?: string | null;
          estado?: "PENDIENTE" | "EN_CAMINO" | "RECIBIDA";
          creada_en?: string;
        };
        Update: {
          id_solicitud_ref?: number;
          id_taller?: number;
          id_tecnico?: number;
          id_refaccion?: number | null;
          nombre_pieza?: string;
          cantidad?: number;
          id_servicio?: number | null;
          nota?: string | null;
          estado?: "PENDIENTE" | "EN_CAMINO" | "RECIBIDA";
          creada_en?: string;
        };
      };
      tipos_equipo: {
        Row: {
          id_tipo: number;
          nombre_tipo: string;
        };
        Insert: {
          id_tipo?: number;
          nombre_tipo: string;
        };
        Update: {
          id_tipo?: number;
          nombre_tipo?: string;
        };
      };
      equipos: {
        Row: {
          id_equipo: number;
          id_usuario: number;
          id_tipo: number;
          marca: string;
          modelo: string;
          numero_serie: string | null;
          serie_interna: string | null;
          codigo_qr: string | null;
          descripcion: string | null;
          created_at: string;
        };
        Insert: {
          id_equipo?: number;
          id_usuario: number;
          id_tipo: number;
          marca: string;
          modelo: string;
          numero_serie?: string | null;
          serie_interna?: string | null;
          codigo_qr?: string | null;
          descripcion?: string | null;
          created_at?: string;
        };
        Update: {
          id_equipo?: number;
          id_usuario?: number;
          id_tipo?: number;
          marca?: string;
          modelo?: string;
          numero_serie?: string | null;
          serie_interna?: string | null;
          codigo_qr?: string | null;
          descripcion?: string | null;
          created_at?: string;
        };
      };
      citas: {
        Row: {
          id_cita: number;
          id_usuario: number;
          id_taller: number;
          modalidad: "TALLER" | "DOMICILIO" | "ENVIO";
          dispositivo: string;
          falla: string;
          fecha: string;
          hora: string;
          estimado_min: number;
          estimado_max: number;
          estado: "CONFIRMADA" | "COMPLETADA" | "CANCELADA";
          codigo: string | null;
          creada_en: string;
        };
        Insert: {
          id_cita?: number;
          id_usuario: number;
          id_taller: number;
          modalidad?: "TALLER" | "DOMICILIO" | "ENVIO";
          dispositivo: string;
          falla: string;
          fecha: string;
          hora: string;
          estimado_min?: number;
          estimado_max?: number;
          estado?: "CONFIRMADA" | "COMPLETADA" | "CANCELADA";
          codigo?: string | null;
          creada_en?: string;
        };
        Update: {
          id_cita?: number;
          id_usuario?: number;
          id_taller?: number;
          modalidad?: "TALLER" | "DOMICILIO" | "ENVIO";
          dispositivo?: string;
          falla?: string;
          fecha?: string;
          hora?: string;
          estimado_min?: number;
          estimado_max?: number;
          estado?: "CONFIRMADA" | "COMPLETADA" | "CANCELADA";
          codigo?: string | null;
          creada_en?: string;
        };
      };
      servicios: {
        Row: {
          id_service: number;
          id_cliente: number;
          id_taller: number;
          id_tecnico: number | null;
          id_direccion: number;
          id_equipo: number;
          problema_reportado: string;
          diagnostico_tecnico: string | null;
          costo_total: number;
          pagado: boolean;
          metodo_pago: string | null;
          modalidad: "TALLER" | "DOMICILIO" | "ENVIO";
          cita_fecha: string | null;
          cita_hora: string | null;
          codigo_cita: string | null;
          pin_seguridad: string;
          pin_verificado: boolean;
          pin_verificado_en: string | null;
          codigo_qr: string | null;
          codigo_qr_recibo: string | null;
          garantia_dias: number;
          es_garantia: boolean;
          servicio_origen_id: number | null;
          eta_estimada: string | null;
          checklist_recepcion: Json | null;
          cotizacion_desglose: Json | null;
          evidencias: Json | null;
          fecha_creacion: string;
          updated_at: string;
        };
        Insert: {
          id_service?: number;
          id_cliente: number;
          id_taller: number;
          id_tecnico?: number | null;
          id_direccion: number;
          id_equipo: number;
          problema_reportado: string;
          diagnostico_tecnico?: string | null;
          costo_total?: number;
          pagado?: boolean;
          metodo_pago?: string | null;
          modalidad?: "TALLER" | "DOMICILIO" | "ENVIO";
          cita_fecha?: string | null;
          cita_hora?: string | null;
          codigo_cita?: string | null;
          pin_seguridad: string;
          pin_verificado?: boolean;
          pin_verificado_en?: string | null;
          codigo_qr?: string | null;
          codigo_qr_recibo?: string | null;
          garantia_dias?: number;
          es_garantia?: boolean;
          servicio_origen_id?: number | null;
          eta_estimada?: string | null;
          checklist_recepcion?: Json | null;
          cotizacion_desglose?: Json | null;
          evidencias?: Json | null;
          fecha_creacion?: string;
          updated_at?: string;
        };
        Update: {
          id_service?: number;
          id_cliente?: number;
          id_taller?: number;
          id_tecnico?: number | null;
          id_direccion?: number;
          id_equipo?: number;
          problema_reportado?: string;
          diagnostico_tecnico?: string | null;
          costo_total?: number;
          pagado?: boolean;
          metodo_pago?: string | null;
          modalidad?: "TALLER" | "DOMICILIO" | "ENVIO";
          cita_fecha?: string | null;
          cita_hora?: string | null;
          codigo_cita?: string | null;
          pin_seguridad?: string;
          pin_verificado?: boolean;
          pin_verificado_en?: string | null;
          codigo_qr?: string | null;
          codigo_qr_recibo?: string | null;
          garantia_dias?: number;
          es_garantia?: boolean;
          servicio_origen_id?: number | null;
          eta_estimada?: string | null;
          checklist_recepcion?: Json | null;
          cotizacion_desglose?: Json | null;
          evidencias?: Json | null;
          fecha_creacion?: string;
          updated_at?: string;
        };
      };
      historial_estados: {
        Row: {
          id_historial: number;
          id_servicio: number;
          estado: string;
          fecha_hora: string;
          ubicacion_gps_tecnico: string | null;
          nota: string | null;
        };
        Insert: {
          id_historial?: number;
          id_servicio: number;
          estado: string;
          fecha_hora?: string;
          ubicacion_gps_tecnico?: string | null;
          nota?: string | null;
        };
        Update: {
          id_historial?: number;
          id_servicio?: number;
          estado?: string;
          fecha_hora?: string;
          ubicacion_gps_tecnico?: string | null;
          nota?: string | null;
        };
      };
      mensajes_chat: {
        Row: {
          id_mensaje: number;
          id_servicio: number;
          remitente_id: number;
          remitente_tipo: "CLIENTE" | "TECNICO" | "TALLER" | "ADMIN" | "SISTEMA";
          mensaje: string;
          tipo_mensaje: "TEXTO" | "FOTO" | "ESTADO" | "COTIZACION" | "SISTEMA";
          adjunto_url: string | null;
          fecha_envio: string;
        };
        Insert: {
          id_mensaje?: number;
          id_servicio: number;
          remitente_id: number;
          remitente_tipo: "CLIENTE" | "TECNICO" | "TALLER" | "ADMIN" | "SISTEMA";
          mensaje: string;
          tipo_mensaje?: "TEXTO" | "FOTO" | "ESTADO" | "COTIZACION" | "SISTEMA";
          adjunto_url?: string | null;
          fecha_envio?: string;
        };
        Update: {
          id_mensaje?: number;
          id_servicio?: number;
          remitente_id?: number;
          remitente_tipo?: "CLIENTE" | "TECNICO" | "TALLER" | "ADMIN" | "SISTEMA";
          mensaje?: string;
          tipo_mensaje?: "TEXTO" | "FOTO" | "ESTADO" | "COTIZACION" | "SISTEMA";
          adjunto_url?: string | null;
          fecha_envio?: string;
        };
      };
      resenas: {
        Row: {
          id_resena: number;
          id_servicio: number;
          id_usuario: number;
          id_taller: number;
          id_tecnico: number | null;
          estrellas: number;
          comentario: string | null;
          fecha_publicacion: string;
        };
        Insert: {
          id_resena?: number;
          id_servicio: number;
          id_usuario: number;
          id_taller: number;
          id_tecnico?: number | null;
          estrellas: number;
          comentario?: string | null;
          fecha_publicacion?: string;
        };
        Update: {
          id_resena?: number;
          id_servicio?: number;
          id_usuario?: number;
          id_taller?: number;
          id_tecnico?: number | null;
          estrellas?: number;
          comentario?: string | null;
          fecha_publicacion?: string;
        };
      };
      tickets_soporte: {
        Row: {
          id_ticket: number;
          creador_id: number;
          creador_role: "CLIENTE" | "TECNICO" | "TALLER" | "ADMIN";
          asunto: string;
          categoria: "FACTURACION" | "SOPORTE_TECNICO" | "GARANTIA" | "DISPUTA" | "OTRO";
          estado: "ABIERTO" | "EN_PROCESO" | "RESUELTO";
          prioridad: "BAJA" | "MEDIA" | "ALTA" | "URGENTE";
          id_servicio: number | null;
          mensajes: Json;
          fecha_creacion: string;
          updated_at: string;
        };
        Insert: {
          id_ticket?: number;
          creador_id: number;
          creador_role: "CLIENTE" | "TECNICO" | "TALLER" | "ADMIN";
          asunto: string;
          categoria?: "FACTURACION" | "SOPORTE_TECNICO" | "GARANTIA" | "DISPUTA" | "OTRO";
          estado?: "ABIERTO" | "EN_PROCESO" | "RESUELTO";
          prioridad?: "BAJA" | "MEDIA" | "ALTA" | "URGENTE";
          id_servicio?: number | null;
          mensajes?: Json;
          fecha_creacion?: string;
          updated_at?: string;
        };
        Update: {
          id_ticket?: number;
          creador_id?: number;
          creador_role?: "CLIENTE" | "TECNICO" | "TALLER" | "ADMIN";
          asunto?: string;
          categoria?: "FACTURACION" | "SOPORTE_TECNICO" | "GARANTIA" | "DISPUTA" | "OTRO";
          estado?: "ABIERTO" | "EN_PROCESO" | "RESUELTO";
          prioridad?: "BAJA" | "MEDIA" | "ALTA" | "URGENTE";
          id_servicio?: number | null;
          mensajes?: Json;
          fecha_creacion?: string;
          updated_at?: string;
        };
      };
      notificaciones: {
        Row: {
          id_notificacion: number;
          usuario_id: number;
          role: string;
          titulo: string;
          mensaje: string;
          tipo: string;
          leida: boolean;
          url_destino: string | null;
          fecha: string;
        };
        Insert: {
          id_notificacion?: number;
          usuario_id: number;
          role: string;
          titulo: string;
          mensaje: string;
          tipo?: string;
          leida?: boolean;
          url_destino?: string | null;
          fecha?: string;
        };
        Update: {
          id_notificacion?: number;
          usuario_id?: number;
          role?: string;
          titulo?: string;
          mensaje?: string;
          tipo?: string;
          leida?: boolean;
          url_destino?: string | null;
          fecha?: string;
        };
      };
      configuracion_plataforma: {
        Row: {
          id: number;
          aviso_global: string | null;
          modo_mantenimiento: boolean;
          tarifa_base_garantia: number;
          updated_at: string;
        };
        Insert: {
          id?: number;
          aviso_global?: string | null;
          modo_mantenimiento?: boolean;
          tarifa_base_garantia?: number;
          updated_at?: string;
        };
        Update: {
          id?: number;
          aviso_global?: string | null;
          modo_mantenimiento?: boolean;
          tarifa_base_garantia?: number;
          updated_at?: string;
        };
      };
      garantias: {
        Row: {
          id_garantia: number;
          id_servicio: number;
          id_cliente: number;
          id_taller: number;
          id_tecnico: number | null;
          id_equipo: number;
          codigo_garantia: string;
          dias_vigencia: number;
          fecha_inicio: string;
          fecha_vencimiento: string;
          estado: "ACTIVA" | "VENCIDA" | "EN_RECLAMACION" | "CUMPLIDA" | "ANULADA";
          terminos: string | null;
          created_at: string;
        };
        Insert: {
          id_garantia?: number;
          id_servicio: number;
          id_cliente: number;
          id_taller: number;
          id_tecnico?: number | null;
          id_equipo: number;
          codigo_garantia: string;
          dias_vigencia?: number;
          fecha_inicio?: string;
          fecha_vencimiento: string;
          estado?: "ACTIVA" | "VENCIDA" | "EN_RECLAMACION" | "CUMPLIDA" | "ANULADA";
          terminos?: string | null;
          created_at?: string;
        };
        Update: {
          id_garantia?: number;
          id_servicio?: number;
          id_cliente?: number;
          id_taller?: number;
          id_tecnico?: number | null;
          id_equipo?: number;
          codigo_garantia?: string;
          dias_vigencia?: number;
          fecha_inicio?: string;
          fecha_vencimiento?: string;
          estado?: "ACTIVA" | "VENCIDA" | "EN_RECLAMACION" | "CUMPLIDA" | "ANULADA";
          terminos?: string | null;
          created_at?: string;
        };
      };
      metodos_pago: {
        Row: {
          id_metodo: number;
          id_usuario: number | null;
          id_taller: number | null;
          tipo: string;
          marca: string;
          ultimos4: string;
          titular: string;
          expiracion: string;
          predeterminado: boolean;
          token_pasarela: string | null;
          created_at: string;
        };
        Insert: {
          id_metodo?: number;
          id_usuario?: number | null;
          id_taller?: number | null;
          tipo?: string;
          marca?: string;
          ultimos4: string;
          titular: string;
          expiracion: string;
          predeterminado?: boolean;
          token_pasarela?: string | null;
          created_at?: string;
        };
        Update: {
          id_metodo?: number;
          id_usuario?: number | null;
          id_taller?: number | null;
          tipo?: string;
          marca?: string;
          ultimos4?: string;
          titular?: string;
          expiracion?: string;
          predeterminado?: boolean;
          token_pasarela?: string | null;
          created_at?: string;
        };
      };
      transacciones_taller: {
        Row: {
          id_transaccion: number;
          id_taller: number;
          tipo: "SUSCRIPCION" | "COMPRA_REFACCIONES" | "COMISION" | "PUBLICIDAD" | "OTRO";
          monto: number;
          moneda: string;
          estado: "COMPLETADA" | "PENDIENTE" | "FALLIDA" | "REEMBOLSADA";
          metodo_pago: string;
          descripcion: string;
          folio_recibo: string | null;
          url_comprobante: string | null;
          fecha: string;
        };
        Insert: {
          id_transaccion?: number;
          id_taller: number;
          tipo: "SUSCRIPCION" | "COMPRA_REFACCIONES" | "COMISION" | "PUBLICIDAD" | "OTRO";
          monto: number;
          moneda?: string;
          estado?: "COMPLETADA" | "PENDIENTE" | "FALLIDA" | "REEMBOLSADA";
          metodo_pago?: string;
          descripcion: string;
          folio_recibo?: string | null;
          url_comprobante?: string | null;
          fecha?: string;
        };
        Update: {
          id_transaccion?: number;
          id_taller?: number;
          tipo?: "SUSCRIPCION" | "COMPRA_REFACCIONES" | "COMISION" | "PUBLICIDAD" | "OTRO";
          monto?: number;
          moneda?: string;
          estado?: "COMPLETADA" | "PENDIENTE" | "FALLIDA" | "REEMBOLSADA";
          metodo_pago?: string;
          descripcion?: string;
          folio_recibo?: string | null;
          url_comprobante?: string | null;
          fecha?: string;
        };
      };
      ordenes: {
        Row: Database["public"]["Tables"]["servicios"]["Row"];
        Insert: Database["public"]["Tables"]["servicios"]["Insert"];
        Update: Database["public"]["Tables"]["servicios"]["Update"];
      };
      anuncios: {
        Row: Database["public"]["Tables"]["anuncios_taller"]["Row"];
        Insert: Database["public"]["Tables"]["anuncios_taller"]["Insert"];
        Update: Database["public"]["Tables"]["anuncios_taller"]["Update"];
      };
      suscripciones: {
        Row: Database["public"]["Tables"]["suscripciones_taller"]["Row"];
        Insert: Database["public"]["Tables"]["suscripciones_taller"]["Insert"];
        Update: Database["public"]["Tables"]["suscripciones_taller"]["Update"];
      };
      solicitudes_vinculacion: {
        Row: Database["public"]["Tables"]["solicitudes_vinculacion_taller"]["Row"];
        Insert: Database["public"]["Tables"]["solicitudes_vinculacion_taller"]["Insert"];
        Update: Database["public"]["Tables"]["solicitudes_vinculacion_taller"]["Update"];
      };
      entradas_soporte: {
        Row: Database["public"]["Tables"]["tickets_soporte"]["Row"];
        Insert: Database["public"]["Tables"]["tickets_soporte"]["Insert"];
        Update: Database["public"]["Tables"]["tickets_soporte"]["Update"];
      };
      mensajes: {
        Row: Database["public"]["Tables"]["mensajes_chat"]["Row"];
        Insert: Database["public"]["Tables"]["mensajes_chat"]["Insert"];
        Update: Database["public"]["Tables"]["mensajes_chat"]["Update"];
      };
    };
  };
}
