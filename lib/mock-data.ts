import {
  generateEquipmentQrToken,
  generateInternalSerial,
  generateOrderQrToken,
  generateReceiptQrToken,
} from "@/lib/qr-links";

export interface AdminUser {
  id_admin: number;
  nombre: string;
  email: string;
  password: string;
  nivel_privilegio: string;
}

export interface Direccion {
  id_direccion: number;
  id_usuario: number | null;
  calle_numero: string;
  colonia: string | null;
  coordenadas_gps: string | null;
  etiqueta?: "Casa" | "Oficina" | "Otro";
  principal?: boolean;
}

export interface TipoEquipo {
  id_tipo: number;
  nombre_tipo: string;
}

export interface Especialidad {
  id_especialidad: number;
  nombre: string;
}

export interface DatosFiscales {
  rfc: string;
  razon_social: string;
  regimen_fiscal: string;
  uso_cfdi: string;
  cp_fiscal: string;
}

export interface CotizacionDesgloseItem {
  concepto: string;
  tipo: "REFACCION" | "MANO_OBRA";
  costo: number;
}

export interface EvidenciaFoto {
  url: string;
  caption: string;
  etapa: "CLIENTE" | "DIAGNOSTICO" | "DESPUES";
}

export interface ChecklistRecepcion {
  estado_fisico: string;
  incluye_cargador: boolean;
  incluye_funda: boolean;
  respaldo_confirmado: boolean;
  acepto_terminos: boolean;
}

export interface MetodoPagoGuardado {
  id_metodo: string;
  marca: "Visa" | "Mastercard" | "Amex";
  ultimos4: string;
  titular: string;
  expiracion: string;
  predeterminado: boolean;
}

export interface Usuario {
  id_usuario: number;
  nom_1: string;
  nom_2: string | null;
  apellido_1: string;
  apellido_2: string | null;
  email: string;
  password: string;
  telefono: string | null;
  role: string;
  datos_fiscales?: DatosFiscales | null;
  metodos_pago?: MetodoPagoGuardado[];
}

export type PlanTaller = "FREE" | "PRO" | "PARTNER";

export interface SuscripcionTaller {
  plan: PlanTaller;
  estado: "ACTIVA" | "CANCELADA" | "VENCIDA";
  precio_mensual: number;
  periodo?: "MENSUAL" | "ANUAL";
  fecha_inicio: Date | null;
  fecha_fin: Date | null;
  renovacion_auto: boolean;
}

export interface AnuncioTaller {
  id_anuncio: number;
  id_taller: number;
  titulo: string;
  descripcion: string;
  etiqueta_promo: string;
  categoria: "Pantallas" | "Baterías" | "Laptops" | "Consolas" | "Mantenimiento" | "General";
  imagen_url: string;
  resena_destacada_id?: number | null;
  vigencia_hasta: Date;
  activo: boolean;
  vistas: number;
  clics: number;
  solicitudes: number;
  creado_en: Date;
}

export interface SolicitudVinculacionTaller {
  id_solicitud: number;
  id_tecnico: number;
  id_taller: number;
  mensaje: string;
  estado: "PENDIENTE" | "APROBADA" | "RECHAZADA";
  creada_en: Date;
  respondida_en?: Date | null;
  motivo_respuesta?: string | null;
}

export type CategoriaRefaccion =
  | "Pantallas"
  | "Baterías"
  | "Microsoldadura"
  | "Térmico"
  | "Puertos y Flex";

export interface RefaccionTaller {
  id_refaccion: number;
  id_taller: number;
  sku: string;
  nombre: string;
  categoria: CategoriaRefaccion;
  compatibilidad: string;
  stock: number;
  stock_minimo: number;
  costo_unitario: number;
  precio_sugerido: number;
  ubicacion_estante: string;
}

export interface SolicitudRefaccion {
  id_solicitud_ref: number;
  id_taller: number;
  id_tecnico: number;
  id_refaccion?: number | null;
  nombre_pieza: string;
  cantidad: number;
  id_servicio?: number | null;
  nota: string;
  estado: "PENDIENTE" | "EN_CAMINO" | "RECIBIDA";
  creada_en: Date;
}

export interface KybExpediente {
  estado: "PENDIENTE" | "APROBADO" | "RECHAZADO";
  tipo_persona?: "FISICA" | "MORAL";
  clabe?: string;
  csf_url?: string;
  csf_nombre?: string;
  ine_url?: string;
  ine_nombre?: string;
  comprobante_domicilio_url?: string;
  comprobante_domicilio_nombre?: string;
  fachada_url?: string;
  fachada_nombre?: string;
  motivo_rechazo?: string | null;
  fecha_envio?: string;
  fecha_revision?: string | null;
}

export interface Taller {
  id_taller: number;
  razon_social: string;
  rfc: string;
  documentos_validos: boolean;
  id_direccion: number | null;
  rating_promedio_calculado: number;
  horario?: string;
  telefono?: string;
  tiempo_espera?: string;
  especialidades?: string[];
  servicio_domicilio?: boolean;
  abierto?: boolean;
  descripcion?: string;
  email_dueno?: string;
  password_dueno?: string;
  nombre_dueno?: string;
  codigo_invitacion?: string;
  suscripcion?: SuscripcionTaller;
  kyb_expediente?: KybExpediente | null;
}

export interface Cita {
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
  codigo: string;
  creada_en: Date;
}

export interface Tecnico {
  id_tecnico: number;
  id_taller: number | null;
  nom_1: string;
  nom_2: string | null;
  apellido_1: string;
  apellido_2: string | null;
  email: string;
  password: string;
  telefono?: string | null;
  bio?: string | null;
  disponible: boolean;
  especialidadIds: number[];
}

export interface Equipo {
  id_equipo: number;
  id_usuario: number;
  id_tipo: number;
  marca: string;
  modelo: string;
  numero_serie: string | null;
  descripcion: string | null;
  codigo_qr: string;
}

export interface HistorialEstado {
  id_historial: number;
  id_servicio: number;
  estado: string;
  fecha_hora: Date;
  ubicacion_gps_tecnico: string | null;
  detalle?: string | null;
}

export interface Resena {
  id_rese_a: number;
  id_servicio: number;
  estrellas: number;
  comentario: string;
  fecha_publicacion: Date;
  respuesta_tecnico?: string | null;
  fecha_respuesta?: Date | null;
}

export interface Servicio {
  id_service: number;
  id_cliente: number;
  id_taller: number | null;
  id_tecnico: number | null;
  id_direccion: number;
  id_especialidad: number;
  id_equipo: number;
  problema_reportado: string;
  diagnostico_tecnico: string | null;
  costo_total: number;
  fecha_creacion: Date;
  pagado?: boolean;
  metodo_pago?: "Tarjeta" | "Transferencia" | "Efectivo";
  garantia_dias?: number;
  codigo_qr?: string;
  modalidad?: "TALLER" | "DOMICILIO" | "ENVIO";
  cita_fecha?: string | null;
  cita_hora?: string | null;
  codigo_cita?: string | null;
  pin_seguridad?: string;
  pin_verificado?: boolean;
  pin_verificado_en?: Date | null;
  eta_estimada?: string | null;
  cotizacion_desglose?: CotizacionDesgloseItem[];
  evidencias?: EvidenciaFoto[];
  checklist_recepcion?: ChecklistRecepcion | null;
  es_garantia?: boolean;
  id_servicio_origen?: number | null;
  factura_solicitada?: boolean;
  factura_folio?: string | null;
  id_anuncio?: number | null;
  promo_titulo?: string | null;
  promo_descuento_pct?: number | null;
}

export interface MensajeChat {
  id_mensaje: number;
  id_servicio: number;
  remitente_tipo: string;
  mensaje: string;
  imagen_url?: string | null;
  fecha_envio: Date;
}

export type RolCreadorTicket = "CLIENTE" | "TECNICO" | "TALLER";
export type PrioridadTicket = "BAJA" | "MEDIA" | "ALTA" | "URGENTE";
export type EstadoTicket = "ABIERTO" | "EN_REVISION" | "ESPERANDO_USUARIO" | "RESUELTO";

export interface MensajeTicketSoporte {
  id_mensaje: number;
  remitente_role: "CLIENTE" | "TECNICO" | "TALLER" | "ADMIN" | "SISTEMA";
  remitente_nombre: string;
  mensaje: string;
  nota_interna?: boolean;
  fecha_envio: Date;
}

export interface TicketSoporte {
  id_ticket: number;
  folio: string;
  creador_role: RolCreadorTicket;
  creador_id: number;
  creador_nombre: string;
  creador_email: string;
  sucursal_nombre?: string | null;
  id_servicio?: number | null;
  categoria: string;
  prioridad: PrioridadTicket;
  estado: EstadoTicket;
  asunto: string;
  creado_en: Date;
  actualizado_en: Date;
  mensajes: MensajeTicketSoporte[];
}

export interface ConfigPlataforma {
  garantia_estandar_dias: number;
  sla_horas: number;
  comision_base_pct: number;
  comision_bono_pct: number;
  registro_talleres_abierto: boolean;
  kyb_requerido: boolean;
  soporte_email: string;
  aviso_global: string;
}

export interface MockStore {
  admins: AdminUser[];
  usuarios: Usuario[];
  talleres: Taller[];
  tecnicos: Tecnico[];
  especialidades: Especialidad[];
  tipos_equipo: TipoEquipo[];
  direcciones: Direccion[];
  equipos: Equipo[];
  servicios: Servicio[];
  historial_estados: HistorialEstado[];
  resenas: Resena[];
  mensajes_chat: MensajeChat[];
  citas: Cita[];
  anuncios?: AnuncioTaller[];
  solicitudes_tecnicos?: SolicitudVinculacionTaller[];
  refacciones_taller?: RefaccionTaller[];
  solicitudes_refacciones?: SolicitudRefaccion[];
  config_plataforma?: ConfigPlataforma;
  tickets_soporte?: TicketSoporte[];
}

function createInitialStore(): MockStore {
  return {
    admins: [],
    usuarios: [],
    talleres: [],
    tecnicos: [],
    especialidades: [],
    tipos_equipo: [],
    direcciones: [],
    equipos: [],
    servicios: [],
    historial_estados: [],
    resenas: [],
    mensajes_chat: [],
    citas: [],
    anuncios: [],
    solicitudes_tecnicos: [],
    refacciones_taller: [],
    solicitudes_refacciones: [],
    tickets_soporte: [],
  };
}

declare const globalThis: {
  mockStoreGlobal?: MockStore;
} & typeof global;

const CANONICAL_STAGE_STATES = [
  "RECIBIDO",
  "TÉCNICO ASIGNADO",
  "ESPERANDO COTIZACIÓN",
  "REPARANDO",
  "FINALIZADO",
] as const;

export function getStatusStepIndex(estado: string): number {
  const normalized = (estado || "").trim().toUpperCase();
  if (normalized === "CANCELADO") return -1;
  if (normalized === "FINALIZADO" || normalized === "COMPLETADO") return 4;
  if (normalized === "REPARANDO" || normalized === "COTIZACIÓN ACEPTADA") return 3;
  if (normalized === "ESPERANDO COTIZACIÓN" || normalized === "REALIZANDO COTIZACIÓN") return 2;
  if (
    normalized === "TÉCNICO ASIGNADO" ||
    normalized === "ASIGNADO" ||
    normalized === "EN CAMINO"
  ) {
    return 1;
  }
  return 0;
}

export function getStatusProgressPercentage(estado: string): number {
  const normalized = (estado || "").trim().toUpperCase();
  switch (normalized) {
    case "RECIBIDO":
    case "PENDIENTE":
      return 20;
    case "TÉCNICO ASIGNADO":
    case "ASIGNADO":
      return 35;
    case "EN CAMINO":
      return 45;
    case "REALIZANDO COTIZACIÓN":
      return 52;
    case "ESPERANDO COTIZACIÓN":
      return 60;
    case "COTIZACIÓN ACEPTADA":
      return 72;
    case "REPARANDO":
      return 85;
    case "FINALIZADO":
    case "COMPLETADO":
      return 100;
    case "CANCELADO":
      return 0;
    default:
      return 20;
  }
}

function toSafeMs(value: Date | string | number | null | undefined): number {
  if (!value) return 0;
  const d = value instanceof Date ? value : new Date(value);
  const ms = d.getTime();
  return isNaN(ms) ? 0 : ms;
}

function toSafeIso(value: Date | string | number | null | undefined): string {
  if (!value) return new Date(0).toISOString();
  const d = value instanceof Date ? value : new Date(value);
  return isNaN(d.getTime()) ? new Date(0).toISOString() : d.toISOString();
}

export function buildMessagingThreads(
  role: "CLIENTE" | "TECNICO" | "ADMIN" | string,
  userId: number
) {
  const allServicios = getFullServicios();
  const scoped =
    role === "ADMIN"
      ? allServicios
      : role === "TECNICO"
        ? allServicios.filter((s) => s.id_tecnico === userId)
        : allServicios.filter((s) => s.id_cliente === userId);

  return scoped
    .map((s) => {
      const mensajes = mockStore.mensajes_chat
        .filter((m) => m.id_servicio === s.id_service)
        .sort((a, b) => toSafeMs(a.fecha_envio) - toSafeMs(b.fecha_envio));

      const ultimoMsg = mensajes[mensajes.length - 1] || null;
      const nonSystem = mensajes.filter((m) => m.remitente_tipo !== "SISTEMA");
      let unreadCount = 0;
      for (let i = nonSystem.length - 1; i >= 0; i--) {
        const sender = nonSystem[i].remitente_tipo;
        const isCounterparty =
          role === "TECNICO"
            ? sender === "CLIENTE" || sender === "ADMIN"
            : role === "CLIENTE"
              ? sender === "TECNICO" || sender === "ADMIN"
              : sender === "CLIENTE";
        if (isCounterparty) unreadCount++;
        else break;
      }
      const estadoActual =
        s.historial_estados[0]?.estado ||
        (role === "TECNICO" ? "TÉCNICO ASIGNADO" : "RECIBIDO");
      const ultimaActividadMs =
        (ultimoMsg ? toSafeMs(ultimoMsg.fecha_envio) : 0) ||
        toSafeMs(s.historial_estados[0]?.fecha_hora) ||
        toSafeMs(s.fecha_creacion);

      return {
        id_service: s.id_service,
        marca: s.equipos.marca,
        modelo: s.equipos.modelo,
        tipoEquipo: s.equipos.tipos_equipo?.nombre_tipo || "Dispositivo",
        numeroSerie: s.equipos.numero_serie,
        codigoQrEquipo: s.equipos.codigo_qr,
        problemaReportado: s.problema_reportado,
        diagnosticoTecnico: s.diagnostico_tecnico,
        costoTotal: Number(s.costo_total || 0),
        pagado: Boolean(s.pagado),
        estadoActual,
        stepIndex: getStatusStepIndex(estadoActual),
        progresoPct: getStatusProgressPercentage(estadoActual),
        tallerNombre: s.talleres?.razon_social || "Centro LinkFix",
        clienteNombre: `${s.usuarios.nom_1} ${s.usuarios.apellido_1}`,
        tecnicoNombre: s.tecnicos
          ? `${s.tecnicos.nom_1} ${s.tecnicos.apellido_1}`
          : null,
        tieneTecnico: Boolean(s.id_tecnico),
        mensajesCount: mensajes.length,
        unreadCount,
        ultimaActividadMs,
        ultimoMensaje: ultimoMsg
          ? {
              id_mensaje: ultimoMsg.id_mensaje,
              remitente_tipo: ultimoMsg.remitente_tipo,
              mensaje: ultimoMsg.mensaje,
              fechaIso: toSafeIso(ultimoMsg.fecha_envio),
            }
          : null,
        historialReciente: s.historial_estados.slice(0, 5).map((h) => ({
          id_historial: h.id_historial,
          estado: h.estado,
          fechaIso: toSafeIso(h.fecha_hora),
          detalle: h.detalle
            ? role === "CLIENTE"
              ? h.detalle
              : h.detalle
                  .replace(/^Autorizaste el presupuesto/i, "El cliente autorizó el presupuesto")
                  .replace(/pendiente de tu autorización/gi, "pendiente de autorización del cliente")
                  .replace(/diagnosticar tu equipo/gi, "diagnosticar el equipo")
                  .replace(/en camino a tu ubicación/gi, "en camino a la ubicación del cliente")
            : null,
        })),
      };
    })
    .sort((a, b) => b.ultimaActividadMs - a.ultimaActividadMs);
}

export function buildDefaultStatusDetail(
  estado: string,
  opts?: {
    tecnicoNombre?: string | null;
    tallerNombre?: string | null;
    costoTotal?: number;
    diagnostico?: string | null;
  }
): string {
  const normalized = (estado || "").trim().toUpperCase();
  const tec = opts?.tecnicoNombre || "Especialista LinkFix";
  const taller = opts?.tallerNombre || "centro de servicio";
  const monto =
    opts?.costoTotal && opts.costoTotal > 0
      ? `$${Number(opts.costoTotal).toLocaleString("es-MX", { minimumFractionDigits: 2 })} MXN`
      : null;

  switch (normalized) {
    case "RECIBIDO":
      return `Orden registrada en ${taller} con código QR único de trazabilidad.`;
    case "TÉCNICO ASIGNADO":
      return `${tec} fue asignado para atender y diagnosticar el equipo.`;
    case "EN CAMINO":
      return `${tec} se encuentra en camino a la ubicación registrada para recolección o revisión.`;
    case "REALIZANDO COTIZACIÓN":
      return `${tec} está inspeccionando el hardware y elaborando el presupuesto.`;
    case "ESPERANDO COTIZACIÓN":
      return opts?.diagnostico
        ? `Diagnóstico listo${monto ? ` (${monto})` : ""}: ${opts.diagnostico}`
        : `Presupuesto emitido${monto ? ` por ${monto}` : ""}; pendiente de autorización del cliente.`;
    case "COTIZACIÓN ACEPTADA":
      return `El cliente autorizó el presupuesto${monto ? ` de ${monto}` : ""}. ${tec} iniciará la reparación.`;
    case "REPARANDO":
      return `${tec} está ejecutando la reparación e instalación de componentes en laboratorio.`;
    case "FINALIZADO":
    case "COMPLETADO":
      return "Servicio concluido y validado con cobertura de garantía digital de 90 días.";
    case "CANCELADO":
      return "La orden fue cancelada por rechazo de cotización o solicitud del cliente.";
    default:
      return `Estado actualizado a ${estado}.`;
  }
}

function ensureQrTokensOnStore(store: MockStore): MockStore {
  for (const eq of store.equipos) {
    if (!eq.numero_serie) {
      eq.numero_serie = generateInternalSerial(eq.id_equipo, eq.marca, eq.modelo);
    }
    if (!eq.codigo_qr) {
      eq.codigo_qr = generateEquipmentQrToken(
        eq.id_equipo,
        eq.marca,
        eq.modelo,
        eq.numero_serie
      );
    }
  }

  let nextHistId =
    store.historial_estados.length > 0
      ? Math.max(...store.historial_estados.map((h) => h.id_historial)) + 1
      : 1;

  for (const s of store.servicios) {
    if (!s.codigo_qr) {
      s.codigo_qr = generateOrderQrToken(s.id_service, s.id_equipo);
    }

    const tec = s.id_tecnico
      ? store.tecnicos.find((t) => t.id_tecnico === s.id_tecnico)
      : null;
    const taller = s.id_taller
      ? store.talleres.find((t) => t.id_taller === s.id_taller)
      : null;
    const tecNombre = tec ? `${tec.nom_1} ${tec.apellido_1}` : null;

    const entries = store.historial_estados
      .filter((h) => h.id_servicio === s.id_service)
      .sort((a, b) => a.fecha_hora.getTime() - b.fecha_hora.getTime());

    // Asegurar detalle descriptivo en registros previos en memoria
    for (const h of entries) {
      if (!h.detalle) {
        h.detalle = buildDefaultStatusDetail(h.estado, {
          tecnicoNombre: tecNombre,
          tallerNombre: taller?.razon_social,
          costoTotal: s.costo_total,
          diagnostico: s.diagnostico_tecnico,
        });
      } else if (/^Autorizaste el presupuesto/i.test(h.detalle)) {
        h.detalle = h.detalle.replace(
          /^Autorizaste el presupuesto/i,
          "El cliente autorizó el presupuesto"
        );
      }
    }

    // Asegurar que no falten etapas previas intermedias entre línea superior e historial inferior
    const latest = entries[entries.length - 1];
    const latestIdx = latest ? getStatusStepIndex(latest.estado) : -1;
    if (latest && latestIdx > 0) {
      const coveredSteps = new Set(entries.map((e) => getStatusStepIndex(e.estado)));
      const earliestTime = entries[0].fecha_hora.getTime();
      const latestTime = latest.fecha_hora.getTime();
      const span = Math.max(3600000, latestTime - earliestTime);

      for (let stepIdx = 0; stepIdx < latestIdx; stepIdx++) {
        if (!coveredSteps.has(stepIdx)) {
          const canonicalState = CANONICAL_STAGE_STATES[stepIdx];
          const interpolatedTime = new Date(
            s.fecha_creacion.getTime() + Math.round(((stepIdx + 0.5) / (latestIdx + 1)) * span)
          );
          store.historial_estados.push({
            id_historial: nextHistId++,
            id_servicio: s.id_service,
            estado: canonicalState,
            fecha_hora:
              interpolatedTime.getTime() >= latestTime
                ? new Date(latestTime - (latestIdx - stepIdx) * 60000)
                : interpolatedTime,
            ubicacion_gps_tecnico: null,
            detalle: buildDefaultStatusDetail(canonicalState, {
              tecnicoNombre: tecNombre,
              tallerNombre: taller?.razon_social,
              costoTotal: s.costo_total,
              diagnostico: s.diagnostico_tecnico,
            }),
          });
        }
      }
    }
  }

  for (const s of store.servicios) {
    if (!s.pin_seguridad) {
      s.pin_seguridad = String(1000 + ((s.id_service * 7919) % 9000));
    }
    if (!s.modalidad) {
      s.modalidad = s.id_service % 2 === 0 ? "TALLER" : "DOMICILIO";
    }
  }

  if (!Array.isArray(store.anuncios)) store.anuncios = [];
  if (!Array.isArray(store.solicitudes_tecnicos)) store.solicitudes_tecnicos = [];
  if (!Array.isArray(store.refacciones_taller)) store.refacciones_taller = [];
  if (!Array.isArray(store.solicitudes_refacciones)) store.solicitudes_refacciones = [];
  if (!Array.isArray(store.tickets_soporte)) store.tickets_soporte = [];

  for (const t of store.talleres) {
    if (!t.codigo_invitacion) {
      t.codigo_invitacion = `LFX-TAL-${String(t.id_taller).padStart(2, "0")}26`;
    }
    if (!t.suscripcion) {
      t.suscripcion = {
        plan: "FREE",
        estado: "CANCELADA",
        precio_mensual: 0,
        periodo: "MENSUAL",
        fecha_inicio: null,
        fecha_fin: null,
        renovacion_auto: false,
      };
    }
  }

  if (!store.config_plataforma) {
    store.config_plataforma = {
      garantia_estandar_dias: 90,
      sla_horas: 24,
      comision_base_pct: 30,
      comision_bono_pct: 35,
      registro_talleres_abierto: true,
      kyb_requerido: true,
      soporte_email: "soporte@linkfix.com",
      aviso_global: "",
    };
  }
  return store;
}

export function getTicketsSoporte(): TicketSoporte[] {
  ensureQrTokensOnStore(mockStore);
  return mockStore.tickets_soporte!;
}

export function getConfigPlataforma(): ConfigPlataforma {
  ensureQrTokensOnStore(mockStore);
  return mockStore.config_plataforma!;
}

export function registrarCambioEstadoServicio(params: {
  idServicio: number;
  nuevoEstado: string;
  actor: "CLIENTE" | "TECNICO" | "TALLER" | "ADMIN" | "SISTEMA";
  costo?: number;
  diagnostico?: string;
  idTecnico?: number;
  ubicacionGps?: string | null;
  notaPersonalizada?: string;
  cotizacionDesglose?: CotizacionDesgloseItem[];
  etaEstimada?: string;
  evidenciasNuevas?: EvidenciaFoto[];
}) {
  const servicio = mockStore.servicios.find((s) => s.id_service === params.idServicio);
  if (!servicio) return null;

  if (typeof params.idTecnico === "number" && !isNaN(params.idTecnico)) {
    servicio.id_tecnico = params.idTecnico;
  }
  if (params.etaEstimada && params.etaEstimada.trim()) {
    servicio.eta_estimada = params.etaEstimada.trim();
  }
  if (Array.isArray(params.evidenciasNuevas) && params.evidenciasNuevas.length > 0) {
    const existing = servicio.evidencias || [];
    const seen = new Set(existing.map((e) => e.url));
    servicio.evidencias = [
      ...existing,
      ...params.evidenciasNuevas.filter((e) => e.url && !seen.has(e.url)),
    ];
  }
  if (Array.isArray(params.cotizacionDesglose) && params.cotizacionDesglose.length > 0) {
    servicio.cotizacion_desglose = params.cotizacionDesglose;
    const totalDesglose = Number(
      params.cotizacionDesglose.reduce((acc, item) => acc + Number(item.costo || 0), 0).toFixed(2)
    );
    servicio.costo_total = servicio.es_garantia ? 0 : totalDesglose;
  } else if (typeof params.costo === "number" && !isNaN(params.costo) && params.costo >= 0) {
    servicio.costo_total = params.costo;
    if (params.nuevoEstado === "ESPERANDO COTIZACIÓN" && params.costo > 0) {
      const refaccion = Math.round((params.costo * 0.65) / 10) * 10;
      const manoObra = Math.max(0, Number((params.costo - refaccion).toFixed(2)));
      servicio.cotizacion_desglose = [
        {
          concepto: "Refacciones y consumibles certificados",
          tipo: "REFACCION",
          costo: refaccion,
        },
        {
          concepto: "Mano de obra técnica, calibración y pruebas QA",
          tipo: "MANO_OBRA",
          costo: manoObra,
        },
      ];
      if (!servicio.eta_estimada) {
        servicio.eta_estimada = "Lista en 24–48 h tras aprobación";
      }
    }
  }
  if (typeof params.diagnostico === "string" && params.diagnostico.trim()) {
    servicio.diagnostico_tecnico = params.diagnostico.trim();
  }

  const tec = servicio.id_tecnico
    ? mockStore.tecnicos.find((t) => t.id_tecnico === servicio.id_tecnico)
    : null;
  const taller = servicio.id_taller
    ? mockStore.talleres.find((t) => t.id_taller === servicio.id_taller)
    : null;
  const tecNombre = tec ? `${tec.nom_1} ${tec.apellido_1}` : null;

  const existingEntries = mockStore.historial_estados
    .filter((h) => h.id_servicio === servicio.id_service)
    .sort(
      (a, b) =>
        a.fecha_hora.getTime() - b.fecha_hora.getTime() ||
        a.id_historial - b.id_historial
    );

  const lastTimeMs =
    existingEntries.length > 0
      ? existingEntries[existingEntries.length - 1].fecha_hora.getTime()
      : 0;
  const targetStepIdx = getStatusStepIndex(params.nuevoEstado);
  const baseNowMs = Math.max(Date.now(), lastTimeMs + 1000);

  // Si se salta una etapa canónica hacia adelante, insertar el hito intermedio para mantener ambas líneas del tiempo sincronizadas
  let stepOffset = 0;
  if (targetStepIdx > 0) {
    const coveredSteps = new Set(existingEntries.map((e) => getStatusStepIndex(e.estado)));
    for (let sIdx = 0; sIdx < targetStepIdx; sIdx++) {
      if (!coveredSteps.has(sIdx)) {
        const missingState = CANONICAL_STAGE_STATES[sIdx];
        mockStore.historial_estados.push({
          id_historial: getNextId(mockStore.historial_estados, (h) => h.id_historial),
          id_servicio: servicio.id_service,
          estado: missingState,
          fecha_hora: new Date(baseNowMs + stepOffset * 100),
          ubicacion_gps_tecnico: null,
          detalle: buildDefaultStatusDetail(missingState, {
            tecnicoNombre: tecNombre,
            tallerNombre: taller?.razon_social,
            costoTotal: servicio.costo_total,
            diagnostico: servicio.diagnostico_tecnico,
          }),
        });
        stepOffset++;
      }
    }
  }

  const finalTimestamp = new Date(baseNowMs + stepOffset * 100 + 100);

  const detalleFinal =
    params.notaPersonalizada?.trim() ||
    buildDefaultStatusDetail(params.nuevoEstado, {
      tecnicoNombre: tecNombre,
      tallerNombre: taller?.razon_social,
      costoTotal: servicio.costo_total,
      diagnostico: servicio.diagnostico_tecnico,
    });

  const nuevoHistorial: HistorialEstado = {
    id_historial: getNextId(mockStore.historial_estados, (h) => h.id_historial),
    id_servicio: servicio.id_service,
    estado: params.nuevoEstado,
    fecha_hora: finalTimestamp,
    ubicacion_gps_tecnico: params.ubicacionGps ?? null,
    detalle: detalleFinal,
  };
  mockStore.historial_estados.push(nuevoHistorial);

  // Publicar mensaje automático sincronizado en el canal de la orden
  mockStore.mensajes_chat.push({
    id_mensaje: getNextId(mockStore.mensajes_chat, (m) => m.id_mensaje),
    id_servicio: servicio.id_service,
    remitente_tipo: "SISTEMA",
    mensaje: `[${params.nuevoEstado}] ${detalleFinal}`,
    fecha_envio: finalTimestamp,
  });

  // Persistencia asíncrona hacia Supabase
  if (typeof window === "undefined") {
    import("@/lib/supabase")
      .then(({ getServiceSupabase }) => {
        const sb = getServiceSupabase();
        sb.from("servicios")
          .update({
            id_tecnico: servicio.id_tecnico,
            diagnostico_tecnico: servicio.diagnostico_tecnico,
            costo_total: servicio.costo_total,
            eta_estimada: servicio.eta_estimada,
            cotizacion_desglose: servicio.cotizacion_desglose as any,
            evidencias: servicio.evidencias as any,
            checklist_recepcion: servicio.checklist_recepcion as any,
            updated_at: new Date().toISOString(),
          })
          .eq("id_service", servicio.id_service)
          .then(() => {});

        sb.from("historial_estados")
          .insert({
            id_servicio: servicio.id_service,
            estado: params.nuevoEstado,
            ubicacion_gps_tecnico: params.ubicacionGps ?? null,
            nota: detalleFinal,
          })
          .then(() => {});
      })
      .catch(() => {});
  }

  return nuevoHistorial;
}

export const mockStore: MockStore = ensureQrTokensOnStore(
  globalThis.mockStoreGlobal ?? createInitialStore()
);

if (process.env.NODE_ENV !== "production") {
  globalThis.mockStoreGlobal = mockStore;
}

export function getNextId<T>(items: T[], selector: (item: T) => number): number {
  if (items.length === 0) return 1;
  return Math.max(...items.map(selector)) + 1;
}

export function getFullServicios() {
  ensureQrTokensOnStore(mockStore);
  return [...mockStore.servicios]
    .sort((a, b) => b.fecha_creacion.getTime() - a.fecha_creacion.getTime())
    .map((s) => {
      const usuario = mockStore.usuarios.find((u) => u.id_usuario === s.id_cliente) || {
        id_usuario: s.id_cliente,
        nom_1: "Cliente",
        nom_2: null,
        apellido_1: "",
        apellido_2: null,
        email: "",
        password: "",
        telefono: null,
        role: "CLIENTE",
      };
      const equipo = mockStore.equipos.find((e) => e.id_equipo === s.id_equipo) || {
        id_equipo: s.id_equipo,
        id_usuario: s.id_cliente,
        id_tipo: 1,
        marca: "Equipo",
        modelo: "",
        numero_serie: null,
        descripcion: null,
        codigo_qr: "",
      };
      const tipo_equipo = mockStore.tipos_equipo.find((t) => t.id_tipo === equipo?.id_tipo) || { id_tipo: 1, nombre_tipo: "Otro" };
      const direccion = mockStore.direcciones.find((d) => d.id_direccion === s.id_direccion) || {
        id_direccion: 0,
        id_usuario: null,
        calle_numero: "Sin dirección",
        colonia: null,
        coordenadas_gps: null,
      };
      const tecnico = s.id_tecnico
        ? mockStore.tecnicos.find((t) => t.id_tecnico === s.id_tecnico) || null
        : null;
      const taller = s.id_taller
        ? mockStore.talleres.find((t) => t.id_taller === s.id_taller) || null
        : null;
      const historial_estados = mockStore.historial_estados
        .filter((h) => h.id_servicio === s.id_service)
        .sort(
          (a, b) =>
            b.fecha_hora.getTime() - a.fecha_hora.getTime() ||
            b.id_historial - a.id_historial
        );
      const rese_as = mockStore.resenas.filter((r) => r.id_servicio === s.id_service);

      return {
        ...s,
        codigo_qr: s.codigo_qr || generateOrderQrToken(s.id_service, equipo.id_equipo),
        usuarios: usuario,
        equipos: {
          ...equipo,
          codigo_qr:
            equipo.codigo_qr ||
            generateEquipmentQrToken(
              equipo.id_equipo,
              equipo.marca,
              equipo.modelo,
              equipo.numero_serie
            ),
          tipos_equipo: tipo_equipo,
        },
        direcciones: direccion,
        tecnicos: tecnico,
        talleres: taller,
        historial_estados,
        rese_as,
      };
    });
}

export type VerificationMatch =
  | {
      kind: "EQUIPO";
      codigoConsultado: string;
      equipo: Equipo & { tipoNombre: string; propietarioNombre: string };
      servicios: ReturnType<typeof getFullServicios>;
      garantiaActiva: boolean;
      diasRestantes: number;
    }
  | {
      kind: "ORDEN" | "RECIBO";
      codigoConsultado: string;
      servicio: ReturnType<typeof getFullServicios>[number];
      garantiaActiva: boolean;
      diasRestantes: number;
    }
  | {
      kind: "CITA";
      codigoConsultado: string;
      cita: Cita;
      taller: Taller | null;
    };

export function resolveVerificationCode(rawCode: string): VerificationMatch | null {
  ensureQrTokensOnStore(mockStore);
  const code = decodeURIComponent(rawCode).trim().toUpperCase().replace(/^#/, "");
  if (!code) return null;

  const allFullServicios = getFullServicios();
  const now = Date.now();

  const computeWarranty = (servs: ReturnType<typeof getFullServicios>) => {
    const fin = servs.find(
      (s) =>
        s.historial_estados[0]?.estado === "FINALIZADO" ||
        s.historial_estados[0]?.estado === "COMPLETADO"
    );
    if (!fin) return { garantiaActiva: false, diasRestantes: 0 };
    const diasPasados = Math.floor((now - fin.fecha_creacion.getTime()) / 86400000);
    const total = fin.garantia_dias || 90;
    const diasRestantes = Math.max(0, total - diasPasados);
    return { garantiaActiva: diasRestantes > 0, diasRestantes };
  };

  // 1. Buscar cita por código LFX-CITA-...
  const citaMatch = mockStore.citas.find((c) => c.codigo.toUpperCase() === code);
  if (citaMatch) {
    const taller = mockStore.talleres.find((t) => t.id_taller === citaMatch.id_taller) || null;
    return {
      kind: "CITA",
      codigoConsultado: citaMatch.codigo,
      cita: citaMatch,
      taller,
    };
  }

  // 2. Buscar orden o recibo por código QR o folio numérico
  const receiptMatch = allFullServicios.find(
    (s) => generateReceiptQrToken(s.id_service).toUpperCase() === code
  );
  if (receiptMatch) {
    const w = computeWarranty([receiptMatch]);
    return {
      kind: "RECIBO",
      codigoConsultado: generateReceiptQrToken(receiptMatch.id_service),
      servicio: receiptMatch,
      ...w,
    };
  }

  const ordRegexMatch = code.match(/^LFX-ORD-0*(\d+)/);
  const serviceMatch = allFullServicios.find(
    (s) =>
      (s.codigo_qr && s.codigo_qr.toUpperCase() === code) ||
      (ordRegexMatch && s.id_service === parseInt(ordRegexMatch[1], 10)) ||
      `ORDEN-${s.id_service}` === code ||
      String(s.id_service) === code
  );
  if (serviceMatch) {
    const eqServs = allFullServicios.filter(
      (s) => s.id_equipo === serviceMatch.id_equipo
    );
    const w = computeWarranty(eqServs);
    return {
      kind: "ORDEN",
      codigoConsultado: serviceMatch.codigo_qr || code,
      servicio: serviceMatch,
      ...w,
    };
  }

  // 3. Buscar equipo por su código QR único o número de serie
  const eqRegexMatch = code.match(/^LFX-EQ-0*(\d+)/);
  const equipoMatch = mockStore.equipos.find(
    (e) =>
      e.codigo_qr.toUpperCase() === code ||
      (e.numero_serie && e.numero_serie.toUpperCase() === code) ||
      (eqRegexMatch && e.id_equipo === parseInt(eqRegexMatch[1], 10))
  );
  if (equipoMatch) {
    const tipo = mockStore.tipos_equipo.find((t) => t.id_tipo === equipoMatch.id_tipo);
    const owner = mockStore.usuarios.find((u) => u.id_usuario === equipoMatch.id_usuario);
    const eqServs = allFullServicios.filter((s) => s.id_equipo === equipoMatch.id_equipo);
    const w = computeWarranty(eqServs);

    return {
      kind: "EQUIPO",
      codigoConsultado: equipoMatch.codigo_qr,
      equipo: {
        ...equipoMatch,
        tipoNombre: tipo?.nombre_tipo || "Dispositivo",
        propietarioNombre: owner
          ? `${owner.nom_1} ${owner.apellido_1}`
          : "Cliente registrado",
      },
      servicios: eqServs,
      ...w,
    };
  }

  return null;
}

export function isTallerSuscripcionActiva(taller?: Taller | null): boolean {
  if (!taller?.suscripcion) return false;
  if (taller.suscripcion.plan === "FREE") return false;
  if (taller.suscripcion.estado !== "ACTIVA") return false;
  if (
    taller.suscripcion.fecha_fin &&
    new Date(taller.suscripcion.fecha_fin).getTime() <= Date.now()
  ) {
    return false;
  }
  return true;
}

export function getTallerPlanRank(taller?: Taller | null): number {
  if (!isTallerSuscripcionActiva(taller)) return 0;
  return taller?.suscripcion?.plan === "PARTNER" ? 2 : 1;
}

export function getPublicAnunciosForClientes() {
  ensureQrTokensOnStore(mockStore);
  const allServicios = getFullServicios();
  const anunciosRaw = mockStore.anuncios || [];

  return anunciosRaw
    .filter((ad) => {
      if (!ad.activo) return false;
      const taller = mockStore.talleres.find((t) => t.id_taller === ad.id_taller);
      return isTallerSuscripcionActiva(taller);
    })
    .map((ad) => {
      const taller = mockStore.talleres.find((t) => t.id_taller === ad.id_taller)!;
      const dir = taller.id_direccion
        ? mockStore.direcciones.find((d) => d.id_direccion === taller.id_direccion) || null
        : null;

      // Buscar reseña destacada real o la mejor reseña del taller
      const tallerServs = allServicios.filter((s) => s.id_taller === taller.id_taller);
      const tallerResenas = tallerServs.flatMap((s) =>
        s.rese_as.map((r) => ({
          id_resena: r.id_rese_a,
          estrellas: r.estrellas,
          comentario: r.comentario,
          cliente: `${s.usuarios.nom_1} ${s.usuarios.apellido_1[0]}.`,
          equipo: `${s.equipos.marca} ${s.equipos.modelo}`,
        }))
      );
      const resenaDestacada =
        (ad.resena_destacada_id
          ? tallerResenas.find((r) => r.id_resena === ad.resena_destacada_id)
          : null) ||
        tallerResenas[0] ||
        null;

      return {
        id_anuncio: ad.id_anuncio,
        id_taller: ad.id_taller,
        titulo: ad.titulo,
        descripcion: ad.descripcion,
        etiqueta_promo: ad.etiqueta_promo,
        categoria: ad.categoria,
        imagen_url: ad.imagen_url,
        vigencia_hasta: toSafeIso(ad.vigencia_hasta),
        vistas: ad.vistas,
        clics: ad.clics,
        solicitudes: ad.solicitudes,
        creado_en: toSafeIso(ad.creado_en),
        taller: {
          id_taller: taller.id_taller,
          razon_social: taller.razon_social,
          rating: taller.rating_promedio_calculado,
          plan: taller.suscripcion?.plan || "PRO",
          horario: taller.horario || "Lun–Sáb 09:00 – 19:00",
          telefono: taller.telefono || null,
          servicio_domicilio: Boolean(taller.servicio_domicilio),
          direccion: dir?.calle_numero || "Villahermosa, Tabasco",
        },
        resenaDestacada,
      };
    })
    .sort((a, b) => {
      const rankA = a.taller.plan === "PARTNER" ? 2 : 1;
      const rankB = b.taller.plan === "PARTNER" ? 2 : 1;
      if (rankB !== rankA) return rankB - rankA;
      return new Date(b.creado_en).getTime() - new Date(a.creado_en).getTime();
    });
}

export function getFullTalleres() {
  ensureQrTokensOnStore(mockStore);
  const anunciosRaw = mockStore.anuncios || [];
  const serviciosMap = new Map(mockStore.servicios.map((s) => [s.id_service, s.id_taller]));

  return mockStore.talleres
    .map((taller) => {
      const visibilidadActiva = isTallerSuscripcionActiva(taller);
      const anunciosActivos = visibilidadActiva
        ? anunciosRaw.filter((a) => a.id_taller === taller.id_taller && a.activo)
        : [];
      const anuncioDestacado = anunciosActivos[0]
        ? {
            id_anuncio: anunciosActivos[0].id_anuncio,
            titulo: anunciosActivos[0].titulo,
            etiqueta_promo: anunciosActivos[0].etiqueta_promo,
          }
        : null;

      const resenasTaller = mockStore.resenas.filter(
        (r) => serviciosMap.get(r.id_servicio) === taller.id_taller
      );
      const resenasCount = resenasTaller.length;
      const ratingReal =
        resenasCount > 0
          ? Number(
              (
                resenasTaller.reduce((acc, r) => acc + Number(r.estrellas ?? 0), 0) /
                resenasCount
              ).toFixed(1)
            )
          : 0;

      return {
        ...taller,
        rating_promedio_calculado: ratingReal,
        resenas_count: resenasCount,
        password_dueno: undefined,
        visibilidad_activa: visibilidadActiva,
        plan_suscripcion: visibilidadActiva ? taller.suscripcion?.plan || "FREE" : "FREE",
        anuncios_activos_count: anunciosActivos.length,
        anuncio_destacado: anuncioDestacado,
        direcciones: taller.id_direccion
          ? mockStore.direcciones.find((d) => d.id_direccion === taller.id_direccion) || null
          : null,
        tecnicos: mockStore.tecnicos.filter((tec) => tec.id_taller === taller.id_taller),
        _count: {
          tecnicos: mockStore.tecnicos.filter((tec) => tec.id_taller === taller.id_taller).length,
        },
      };
    })
    .sort((a, b) => {
      const rankDiff = getTallerPlanRank(b) - getTallerPlanRank(a);
      if (rankDiff !== 0) return rankDiff;
      return b.rating_promedio_calculado - a.rating_promedio_calculado;
    });
}

export function getRefaccionesByTaller(tallerId: number): RefaccionTaller[] {
  ensureQrTokensOnStore(mockStore);
  return (mockStore.refacciones_taller || []).filter((r) => r.id_taller === tallerId);
}

export function getSolicitudesRefaccionesByTaller(tallerId: number) {
  ensureQrTokensOnStore(mockStore);
  return (mockStore.solicitudes_refacciones || [])
    .filter((s) => s.id_taller === tallerId)
    .sort((a, b) => b.creada_en.getTime() - a.creada_en.getTime())
    .map((s) => {
      const tec = mockStore.tecnicos.find((t) => t.id_tecnico === s.id_tecnico);
      return {
        ...s,
        creada_en: toSafeIso(s.creada_en),
        tecnicoNombre: tec ? `${tec.nom_1} ${tec.apellido_1}` : "Especialista",
      };
    });
}

export function getFullTecnicos() {
  const serviciosCompletos = getFullServicios();
  return [...mockStore.tecnicos]
    .sort((a, b) => a.nom_1.localeCompare(b.nom_1))
    .map((tec) => ({
      ...tec,
      talleres: mockStore.talleres.find((t) => t.id_taller === tec.id_taller) || null,
      tecnico_especialidad: tec.especialidadIds.map((espId) => ({
        id_tecnico: tec.id_tecnico,
        id_especialidad: espId,
        especialidades: mockStore.especialidades.find((e) => e.id_especialidad === espId) || {
          id_especialidad: espId,
          nombre: "Soporte General",
        },
      })),
      servicios: serviciosCompletos.filter((s) => s.id_tecnico === tec.id_tecnico),
    }));
}
