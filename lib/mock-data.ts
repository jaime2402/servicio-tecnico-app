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
  const now = Date.now();
  const day = 86400000;

  return {
    admins: [
      {
        id_admin: 1,
        nombre: "Admin Central",
        email: "admin@linkfix.com",
        password: "123456",
        nivel_privilegio: "SUPERADMIN",
      },
    ],
    usuarios: [
      {
        id_usuario: 1,
        nom_1: "Carlos",
        nom_2: "Eduardo",
        apellido_1: "Méndez",
        apellido_2: "López",
        email: "cliente@linkfix.com",
        password: "123456",
        telefono: "9931234567",
        role: "CLIENTE",
      },
      {
        id_usuario: 2,
        nom_1: "Ana",
        nom_2: null,
        apellido_1: "García",
        apellido_2: "Ruiz",
        email: "ana@linkfix.com",
        password: "123456",
        telefono: "9937654321",
        role: "CLIENTE",
      },
      {
        id_usuario: 3,
        nom_1: "Diego",
        nom_2: null,
        apellido_1: "Ramírez",
        apellido_2: "Vega",
        email: "diego@linkfix.com",
        password: "123456",
        telefono: "9934509988",
        role: "CLIENTE",
      },
    ],
    especialidades: [
      { id_especialidad: 1, nombre: "Soporte General" },
      { id_especialidad: 2, nombre: "Microsoldadura y Placas" },
      { id_especialidad: 3, nombre: "Pantallas y Baterías" },
    ],
    tipos_equipo: [
      { id_tipo: 1, nombre_tipo: "Laptop" },
      { id_tipo: 2, nombre_tipo: "Smartphone" },
      { id_tipo: 3, nombre_tipo: "Desktop" },
      { id_tipo: 4, nombre_tipo: "Impresora" },
      { id_tipo: 5, nombre_tipo: "Tablet" },
      { id_tipo: 6, nombre_tipo: "Consola" },
    ],
    direcciones: [
      {
        id_direccion: 1,
        id_usuario: null,
        calle_numero: "Av. Paseo Tabasco 1204, Villahermosa",
        colonia: "Jesús García",
        coordenadas_gps: "17.9895,-92.9475",
      },
      {
        id_direccion: 2,
        id_usuario: null,
        calle_numero: "Av. Universidad 310, Villahermosa",
        colonia: "Magisterial",
        coordenadas_gps: "17.9985,-92.9265",
      },
      {
        id_direccion: 3,
        id_usuario: 1,
        calle_numero: "Calle Reforma 450, Villahermosa",
        colonia: "Frente al parque central",
        coordenadas_gps: "17.9869,-92.9303",
      },
      {
        id_direccion: 4,
        id_usuario: 2,
        calle_numero: "Blvd. Adolfo Ruiz Cortines 820",
        colonia: "Portón blanco",
        coordenadas_gps: "17.9921,-92.9390",
      },
      {
        id_direccion: 5,
        id_usuario: null,
        calle_numero: "Prol. Paseo Usumacinta 104, Tabasco 2000",
        colonia: "Plaza Galerías Norte",
        coordenadas_gps: "18.0012,-92.9448",
      },
    ],
    talleres: [
      {
        id_taller: 1,
        razon_social: "TechFix Villahermosa",
        rfc: "TFV260309ABC",
        documentos_validos: true,
        id_direccion: 1,
        rating_promedio_calculado: 4.9,
        horario: "Lun–Sáb 09:00 – 19:30",
        telefono: "993 210 4480",
        tiempo_espera: "15 min",
        especialidades: ["Laptops", "Microsoldadura", "Apple"],
        servicio_domicilio: true,
        abierto: true,
      },
      {
        id_taller: 2,
        razon_social: "LinkFix Centro Sur",
        rfc: "LCS251121XYZ",
        documentos_validos: true,
        id_direccion: 2,
        rating_promedio_calculado: 4.7,
        horario: "Lun–Sáb 09:30 – 19:00",
        telefono: "993 315 8820",
        tiempo_espera: "25 min",
        especialidades: ["Smartphones", "Pantallas OLED", "Baterías"],
        servicio_domicilio: true,
        abierto: true,
      },
      {
        id_taller: 3,
        razon_social: "LinkFix Lab Tabasco 2000",
        rfc: "LLT260512KLM",
        documentos_validos: true,
        id_direccion: 5,
        rating_promedio_calculado: 4.8,
        horario: "Lun–Vie 10:00 – 20:00",
        telefono: "993 402 1195",
        tiempo_espera: "10 min",
        especialidades: ["Consolas", "Laptops", "Recuperación Datos"],
        servicio_domicilio: false,
        abierto: true,
      },
    ],
    tecnicos: [
      {
        id_tecnico: 1,
        id_taller: 1,
        nom_1: "Luis",
        nom_2: null,
        apellido_1: "Hernández",
        apellido_2: "Cruz",
        email: "tecnico@linkfix.com",
        password: "123456",
        disponible: true,
        especialidadIds: [1, 2],
      },
      {
        id_tecnico: 2,
        id_taller: 2,
        nom_1: "Sofía",
        nom_2: "María",
        apellido_1: "Torres",
        apellido_2: null,
        email: "sofia@linkfix.com",
        password: "123456",
        disponible: true,
        especialidadIds: [1, 3],
      },
    ],
    equipos: [
      {
        id_equipo: 1,
        id_usuario: 1,
        id_tipo: 1,
        marca: "Dell",
        modelo: "Latitude 5420",
        numero_serie: "DL-5420-991",
        descripcion: "Laptop de trabajo",
        codigo_qr: generateEquipmentQrToken(1, "Dell", "Latitude 5420", "DL-5420-991"),
      },
      {
        id_equipo: 2,
        id_usuario: 1,
        id_tipo: 2,
        marca: "Apple",
        modelo: "iPhone 14 Pro",
        numero_serie: "AP-14P-204",
        descripcion: "Smartphone personal",
        codigo_qr: generateEquipmentQrToken(2, "Apple", "iPhone 14 Pro", "AP-14P-204"),
      },
      {
        id_equipo: 3,
        id_usuario: 2,
        id_tipo: 1,
        marca: "HP",
        modelo: "Pavilion 15",
        numero_serie: "HP-15-882",
        descripcion: "Equipo portátil",
        codigo_qr: generateEquipmentQrToken(3, "HP", "Pavilion 15", "HP-15-882"),
      },
      {
        id_equipo: 4,
        id_usuario: 3,
        id_tipo: 6,
        marca: "Nintendo",
        modelo: "Switch OLED",
        numero_serie: "NSW-OL-774",
        descripcion: "Consola portátil",
        codigo_qr: generateEquipmentQrToken(4, "Nintendo", "Switch OLED", "NSW-OL-774"),
      },
      {
        id_equipo: 5,
        id_usuario: 2,
        id_tipo: 2,
        marca: "Samsung",
        modelo: "Galaxy S24 Ultra",
        numero_serie: "SM-S24U-318",
        descripcion: "Smartphone empresarial",
        codigo_qr: generateEquipmentQrToken(5, "Samsung", "Galaxy S24 Ultra", "SM-S24U-318"),
      },
      {
        id_equipo: 6,
        id_usuario: 1,
        id_tipo: 1,
        marca: "Apple",
        modelo: "MacBook Pro M3",
        numero_serie: "MBP-M3-512",
        descripcion: "Estación móvil de desarrollo",
        codigo_qr: generateEquipmentQrToken(6, "Apple", "MacBook Pro M3", "MBP-M3-512"),
      },
    ],
    servicios: [
      {
        id_service: 101,
        id_cliente: 1,
        id_taller: 1,
        id_tecnico: 1,
        id_direccion: 3,
        id_especialidad: 1,
        id_equipo: 1,
        problema_reportado: "No enciende la pantalla y se calienta demasiado.",
        diagnostico_tecnico: "Requiere limpieza térmica y reemplazo de flex de video.",
        costo_total: 1450,
        fecha_creacion: new Date(now - 2 * day),
        pagado: false,
        metodo_pago: "Tarjeta",
        garantia_dias: 90,
      },
      {
        id_service: 102,
        id_cliente: 1,
        id_taller: 1,
        id_tecnico: 1,
        id_direccion: 3,
        id_especialidad: 3,
        id_equipo: 2,
        problema_reportado: "Pantalla estrellada y falla en el táctil.",
        diagnostico_tecnico: "Cambio completo de módulo OLED original.",
        costo_total: 3200,
        fecha_creacion: new Date(now - 6 * day),
        pagado: true,
        metodo_pago: "Tarjeta",
        garantia_dias: 90,
      },
      {
        id_service: 103,
        id_cliente: 2,
        id_taller: 2,
        id_tecnico: null,
        id_direccion: 4,
        id_especialidad: 1,
        id_equipo: 3,
        problema_reportado: "Batería dura menos de 20 minutos y ventilador ruidoso.",
        diagnostico_tecnico: null,
        costo_total: 0,
        fecha_creacion: new Date(now - day),
      },
      {
        id_service: 104,
        id_cliente: 3,
        id_taller: 1,
        id_tecnico: 1,
        id_direccion: 3,
        id_especialidad: 2,
        id_equipo: 4,
        problema_reportado: "Puerto USB-C no reconoce carga rápida ni dock de video.",
        diagnostico_tecnico: "Sustitución de conector USB-C y verificación de IC M92T36.",
        costo_total: 1280,
        fecha_creacion: new Date(now - 3 * day),
      },
      {
        id_service: 105,
        id_cliente: 2,
        id_taller: 2,
        id_tecnico: 2,
        id_direccion: 4,
        id_especialidad: 3,
        id_equipo: 5,
        problema_reportado: "Cristal trasero fisurado tras caída y cámara desenfocada.",
        diagnostico_tecnico: "Reemplazo de tapa trasera sellada y calibración de módulo óptico.",
        costo_total: 2650,
        fecha_creacion: new Date(now - 4 * day),
      },
      {
        id_service: 106,
        id_cliente: 1,
        id_taller: 1,
        id_tecnico: null,
        id_direccion: 3,
        id_especialidad: 1,
        id_equipo: 6,
        problema_reportado: "Teclado con teclas pegadas y puerto MagSafe intermitente.",
        diagnostico_tecnico: null,
        costo_total: 0,
        fecha_creacion: new Date(now - 4 * 3600000),
      },
    ],
    historial_estados: [
      {
        id_historial: 1,
        id_servicio: 101,
        estado: "RECIBIDO",
        fecha_hora: new Date(now - 2 * day),
        ubicacion_gps_tecnico: null,
        detalle: "Solicitud registrada con código QR único y punto de recolección verificado.",
      },
      {
        id_historial: 2,
        id_servicio: 101,
        estado: "TÉCNICO ASIGNADO",
        fecha_hora: new Date(now - 1.5 * day),
        ubicacion_gps_tecnico: "17.9895,-92.9475",
        detalle: "Luis Hernández asignado en sucursal TechFix Villahermosa.",
      },
      {
        id_historial: 3,
        id_servicio: 101,
        estado: "ESPERANDO COTIZACIÓN",
        fecha_hora: new Date(now - day),
        ubicacion_gps_tecnico: null,
        detalle:
          "Diagnóstico completado ($1,450.00 MXN): Requiere limpieza térmica y reemplazo de flex de video.",
      },
      {
        id_historial: 4,
        id_servicio: 102,
        estado: "RECIBIDO",
        fecha_hora: new Date(now - 6 * day),
        ubicacion_gps_tecnico: null,
        detalle: "Equipo recibido en recepción con código QR único.",
      },
      {
        id_historial: 5,
        id_servicio: 102,
        estado: "TÉCNICO ASIGNADO",
        fecha_hora: new Date(now - 5.5 * day),
        ubicacion_gps_tecnico: null,
        detalle: "Luis Hernández asignado al diagnóstico del módulo OLED.",
      },
      {
        id_historial: 6,
        id_servicio: 102,
        estado: "ESPERANDO COTIZACIÓN",
        fecha_hora: new Date(now - 5 * day),
        ubicacion_gps_tecnico: null,
        detalle: "Presupuesto enviado por $3,200.00 MXN para cambio de módulo OLED original.",
      },
      {
        id_historial: 7,
        id_servicio: 102,
        estado: "REPARANDO",
        fecha_hora: new Date(now - 4 * day),
        ubicacion_gps_tecnico: null,
        detalle: "Cotización aprobada e intervención iniciada en laboratorio.",
      },
      {
        id_historial: 8,
        id_servicio: 102,
        estado: "FINALIZADO",
        fecha_hora: new Date(now - 3 * day),
        ubicacion_gps_tecnico: null,
        detalle: "Equipo reparado, probado y entregado con garantía digital de 90 días.",
      },
      {
        id_historial: 9,
        id_servicio: 103,
        estado: "RECIBIDO",
        fecha_hora: new Date(now - day),
        ubicacion_gps_tecnico: null,
        detalle: "Orden en fila de asignación técnica en LinkFix Centro Sur.",
      },
      {
        id_historial: 10,
        id_servicio: 104,
        estado: "RECIBIDO",
        fecha_hora: new Date(now - 3.2 * day),
        ubicacion_gps_tecnico: null,
        detalle: "Orden registrada con trazabilidad QR.",
      },
      {
        id_historial: 11,
        id_servicio: 104,
        estado: "TÉCNICO ASIGNADO",
        fecha_hora: new Date(now - 3 * day),
        ubicacion_gps_tecnico: null,
        detalle: "Luis Hernández asignado (Especialidad: Microsoldadura y Placas).",
      },
      {
        id_historial: 12,
        id_servicio: 104,
        estado: "ESPERANDO COTIZACIÓN",
        fecha_hora: new Date(now - 2 * day),
        ubicacion_gps_tecnico: null,
        detalle: "Presupuesto de $1,280.00 MXN por conector USB-C e IC M92T36.",
      },
      {
        id_historial: 13,
        id_servicio: 104,
        estado: "REPARANDO",
        fecha_hora: new Date(now - 12 * 3600000),
        ubicacion_gps_tecnico: null,
        detalle: "Sustitución de conector USB-C y pruebas de carga rápida en proceso.",
      },
      {
        id_historial: 14,
        id_servicio: 105,
        estado: "RECIBIDO",
        fecha_hora: new Date(now - 4 * day),
        ubicacion_gps_tecnico: null,
        detalle: "Equipo ingresado en LinkFix Centro Sur.",
      },
      {
        id_historial: 15,
        id_servicio: 105,
        estado: "TÉCNICO ASIGNADO",
        fecha_hora: new Date(now - 3.6 * day),
        ubicacion_gps_tecnico: null,
        detalle: "Sofía Torres asignada para diagnóstico óptico y chasis.",
      },
      {
        id_historial: 16,
        id_servicio: 105,
        estado: "ESPERANDO COTIZACIÓN",
        fecha_hora: new Date(now - 3.2 * day),
        ubicacion_gps_tecnico: null,
        detalle: "Presupuesto emitido por $2,650.00 MXN.",
      },
      {
        id_historial: 17,
        id_servicio: 105,
        estado: "REPARANDO",
        fecha_hora: new Date(now - 2.6 * day),
        ubicacion_gps_tecnico: null,
        detalle: "Reemplazo de tapa sellada y calibración de enfoque en curso.",
      },
      {
        id_historial: 18,
        id_servicio: 105,
        estado: "FINALIZADO",
        fecha_hora: new Date(now - 2 * day),
        ubicacion_gps_tecnico: null,
        detalle: "Reparación concluida satisfactoriamente con 90 días de garantía.",
      },
      {
        id_historial: 19,
        id_servicio: 106,
        estado: "RECIBIDO",
        fecha_hora: new Date(now - 4 * 3600000),
        ubicacion_gps_tecnico: null,
        detalle: "Solicitud registrada; pendiente de asignación de especialista.",
      },
    ],
    resenas: [
      {
        id_rese_a: 1,
        id_servicio: 102,
        estrellas: 5,
        comentario: "Excelente servicio, quedó como nuevo y muy rápido.",
        fecha_publicacion: new Date(now - 2 * day),
      },
      {
        id_rese_a: 2,
        id_servicio: 105,
        estrellas: 5,
        comentario: "Diagnóstico claro desde el inicio y entrega puntual con garantía.",
        fecha_publicacion: new Date(now - day),
      },
    ],
    mensajes_chat: [
      {
        id_mensaje: 1,
        id_servicio: 101,
        remitente_tipo: "TECNICO",
        mensaje: "Hola, ya revisé tu laptop Dell. Te envié la cotización para tu aprobación.",
        fecha_envio: new Date(now - 3600000),
      },
      {
        id_mensaje: 2,
        id_servicio: 101,
        remitente_tipo: "CLIENTE",
        mensaje: "Perfecto, la reviso ahora mismo. ¡Gracias!",
        fecha_envio: new Date(now - 1800000),
      },
    ],
    citas: [
      {
        id_cita: 1,
        id_usuario: 1,
        id_taller: 1,
        modalidad: "TALLER",
        dispositivo: "Apple MacBook Pro M3",
        falla: "Revisión de teclado y puerto MagSafe",
        fecha: "2026-11-26",
        hora: "11:00",
        estimado_min: 950,
        estimado_max: 1600,
        estado: "CONFIRMADA",
        codigo: "LFX-CITA-2026-01",
        creada_en: new Date(now - 3600000),
      },
    ],
    anuncios: [],
    solicitudes_tecnicos: [],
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

  // Hidratar enriquecimientos pro del portal cliente (desgloses, evidencias, PIN, checklist, tarjetas y datos fiscales)
  const carlos = store.usuarios.find((u) => u.id_usuario === 1);
  if (carlos && carlos.datos_fiscales === undefined) {
    carlos.datos_fiscales = {
      rfc: "MELC940512HT4",
      razon_social: "CARLOS EDUARDO MENDEZ LOPEZ",
      regimen_fiscal: "612 - Personas Físicas con Actividades Empresariales",
      uso_cfdi: "G03 - Gastos en general",
      cp_fiscal: "86000",
    };
  }
  if (carlos && carlos.metodos_pago === undefined) {
    carlos.metodos_pago = [
      {
        id_metodo: "card-visa-4242",
        marca: "Visa",
        ultimos4: "4242",
        titular: "CARLOS E MENDEZ LOPEZ",
        expiracion: "08/28",
        predeterminado: true,
      },
      {
        id_metodo: "card-mc-8819",
        marca: "Mastercard",
        ultimos4: "8819",
        titular: "CARLOS E MENDEZ LOPEZ",
        expiracion: "11/27",
        predeterminado: false,
      },
    ];
  }
  const dirCarlos = store.direcciones.find((d) => d.id_direccion === 3);
  if (dirCarlos && !dirCarlos.etiqueta) {
    dirCarlos.etiqueta = "Casa";
    dirCarlos.principal = true;
  }

  for (const s of store.servicios) {
    if (!s.pin_seguridad) {
      s.pin_seguridad = String(1000 + ((s.id_service * 7919) % 9000));
    }
    if (!s.modalidad) {
      s.modalidad = s.id_service % 2 === 0 ? "TALLER" : "DOMICILIO";
    }
    if (s.id_service === 101) {
      if (!s.eta_estimada) s.eta_estimada = "Lista en 24 h tras aprobar presupuesto";
      if (!s.cotizacion_desglose || s.cotizacion_desglose.length === 0) {
        s.cotizacion_desglose = [
          {
            concepto: "Cable flex de video eDP OEM (Dell Latitude 5420)",
            tipo: "REFACCION",
            costo: 850,
          },
          {
            concepto: "Pasta térmica Arctic MX-6 y limpieza ultrasónica de disipador",
            tipo: "REFACCION",
            costo: 250,
          },
          {
            concepto: "Mano de obra certificada y calibración térmica QA",
            tipo: "MANO_OBRA",
            costo: 350,
          },
        ];
      }
      if (!s.evidencias || s.evidencias.length === 0) {
        s.evidencias = [
          {
            url: "/images/nosotros/tecnico_reparando.png",
            caption: "Inspección de conector eDP y curva térmica en laboratorio ESD",
            etapa: "DIAGNOSTICO",
          },
        ];
      }
      if (!s.checklist_recepcion) {
        s.checklist_recepcion = {
          estado_fisico: "Carcasa con desgaste ligero normal; pantalla sin fracturas visibles",
          incluye_cargador: true,
          incluye_funda: false,
          respaldo_confirmado: true,
          acepto_terminos: true,
        };
      }
    }
    if (s.id_service === 102) {
      if (!s.eta_estimada) s.eta_estimada = "Entregado con pruebas QA aprobadas";
      if (!s.cotizacion_desglose || s.cotizacion_desglose.length === 0) {
        s.cotizacion_desglose = [
          {
            concepto: "Módulo display OLED Original + sello hermético IP68",
            tipo: "REFACCION",
            costo: 2450,
          },
          {
            concepto: "Instalación certificada, programación TrueTone y QA táctil",
            tipo: "MANO_OBRA",
            costo: 750,
          },
        ];
      }
      if (!s.evidencias || s.evidencias.length === 0) {
        s.evidencias = [
          {
            url: "/images/nosotros/tecnico_reparando.png",
            caption: "Inspección inicial del panel OLED antes de desensamble",
            etapa: "DIAGNOSTICO",
          },
          {
            url: "/images/nosotros/cliente_satisfecho.png",
            caption: "Equipo calibrado y verificado al momento de entrega",
            etapa: "DESPUES",
          },
        ];
      }
      if (!s.checklist_recepcion) {
        s.checklist_recepcion = {
          estado_fisico: "Cristal frontal estrellado; marco en buen estado; FaceID funcional",
          incluye_cargador: false,
          incluye_funda: true,
          respaldo_confirmado: true,
          acepto_terminos: true,
        };
      }
    }
    if (s.id_service === 104) {
      if (!s.cita_fecha) s.cita_fecha = "2026-11-27";
      if (!s.cita_hora) s.cita_hora = "14:30";
      if (!s.codigo_cita) s.codigo_cita = "LFX-CITA-2026-104";
      if (!s.eta_estimada) s.eta_estimada = "Entrega estimada hoy 18:30 h";
      if (!s.cotizacion_desglose || s.cotizacion_desglose.length === 0) {
        s.cotizacion_desglose = [
          {
            concepto: "Conector USB-C + circuito controlador de carga M92T36",
            tipo: "REFACCION",
            costo: 780,
          },
          {
            concepto: "Microsoldadura SMD bajo microscopio y prueba de carga rápida",
            tipo: "MANO_OBRA",
            costo: 500,
          },
        ];
      }
      if (!s.evidencias || s.evidencias.length === 0) {
        s.evidencias = [
          {
            url: "/images/nosotros/tecnico_reparando.png",
            caption: "Foto del cliente: puerto USB-C sin lectura de dock ni carga",
            etapa: "CLIENTE",
          },
        ];
      }
      if (!s.checklist_recepcion) {
        s.checklist_recepcion = {
          estado_fisico: "Pantalla OLED con mica intacta; Joy-Con izquierdo con desgaste leve",
          incluye_cargador: true,
          incluye_funda: true,
          respaldo_confirmado: true,
          acepto_terminos: true,
        };
      }
    }
    if (s.id_service === 106) {
      if (!s.cita_fecha) s.cita_fecha = "2026-11-28";
      if (!s.cita_hora) s.cita_hora = "11:00";
      if (!s.codigo_cita) s.codigo_cita = "LFX-CITA-2026-106";
      if (!s.eta_estimada) s.eta_estimada = "Ventana programada · 11:00 h";
      if (!s.checklist_recepcion) {
        s.checklist_recepcion = {
          estado_fisico: "Chasis aluminio impecable; teclas con retorno pegajoso",
          incluye_cargador: true,
          incluye_funda: true,
          respaldo_confirmado: true,
          acepto_terminos: true,
        };
      }
    }
  }

  const luis = store.tecnicos.find((t) => t.id_tecnico === 1);
  if (luis) {
    if (!luis.telefono) luis.telefono = "993 210 4481";
    if (!luis.bio) {
      luis.bio =
        "Especialista certificado en diagnóstico de placa madre, microsoldadura SMD y laptops empresariales.";
    }
  }

  // Diversificar dirección de Diego Ramírez (Orden #104) para no repetir dirección con Carlos
  if (!store.direcciones.some((d) => d.id_direccion === 6)) {
    store.direcciones.push({
      id_direccion: 6,
      id_usuario: 3,
      calle_numero: "Av. Adolfo Ruiz Cortines 1450, Tabasco 2000",
      colonia: "Torre Empresarial Norte",
      coordenadas_gps: "18.0028,-92.9421",
      etiqueta: "Oficina",
      principal: true,
    });
  }
  const srv104 = store.servicios.find((s) => s.id_service === 104);
  if (srv104 && srv104.id_direccion === 3) {
    srv104.id_direccion = 6;
  }

  // Incluir orden en estado REALIZANDO COTIZACIÓN para demostrar el cotizador desglosado en vivo
  if (!store.equipos.some((e) => e.id_equipo === 7)) {
    store.equipos.push({
      id_equipo: 7,
      id_usuario: 2,
      id_tipo: 1,
      marca: "Apple",
      modelo: "MacBook Air M2",
      numero_serie: "MBA-M2-409",
      descripcion: "Ultrabook de diseño",
      codigo_qr: generateEquipmentQrToken(7, "Apple", "MacBook Air M2", "MBA-M2-409"),
    });
  }
  if (!store.servicios.some((s) => s.id_service === 107)) {
    const nowMs = Date.now();
    store.servicios.push({
      id_service: 107,
      id_cliente: 2,
      id_taller: 1,
      id_tecnico: 1,
      id_direccion: 4,
      id_especialidad: 2,
      id_equipo: 7,
      problema_reportado: "Derrame leve en teclado y batería se descarga en menos de 1 hora.",
      diagnostico_tecnico: null,
      costo_total: 0,
      fecha_creacion: new Date(nowMs - 5 * 3600000),
      modalidad: "TALLER",
      cita_fecha: "2026-11-27",
      cita_hora: "16:00",
      codigo_cita: "LFX-CITA-2026-107",
      pin_seguridad: String(1000 + ((107 * 7919) % 9000)),
      codigo_qr: generateOrderQrToken(107, 7),
      evidencias: [
        {
          url: "/images/nosotros/tecnico_reparando.png",
          caption: "Foto de cliente: reporte de calentamiento junto al conector MagSafe",
          etapa: "CLIENTE",
        },
      ],
      checklist_recepcion: {
        estado_fisico: "Aluminio sin golpes; teclas espacio y retorno con resistencia",
        incluye_cargador: true,
        incluye_funda: false,
        respaldo_confirmado: true,
        acepto_terminos: true,
      },
    });
    let hid =
      store.historial_estados.length > 0
        ? Math.max(...store.historial_estados.map((h) => h.id_historial)) + 1
        : 100;
    store.historial_estados.push(
      {
        id_historial: hid++,
        id_servicio: 107,
        estado: "RECIBIDO",
        fecha_hora: new Date(nowMs - 5 * 3600000),
        ubicacion_gps_tecnico: null,
        detalle: "Equipo recibido en mostrador TechFix Villahermosa con checklist de ingreso.",
      },
      {
        id_historial: hid++,
        id_servicio: 107,
        estado: "TÉCNICO ASIGNADO",
        fecha_hora: new Date(nowMs - 3.5 * 3600000),
        ubicacion_gps_tecnico: null,
        detalle: "Luis Hernández asignado para inspección interna y pruebas de batería.",
      },
      {
        id_historial: hid++,
        id_servicio: 107,
        estado: "REALIZANDO COTIZACIÓN",
        fecha_hora: new Date(nowMs - 1.5 * 3600000),
        ubicacion_gps_tecnico: null,
        detalle: "Luis Hernández está inspeccionando el hardware y elaborando el presupuesto.",
      }
    );
  }

  // Hidratar cuentas de dueño de taller, códigos de invitación, suscripciones, anuncios y solicitudes de técnicos
  if (!Array.isArray(store.anuncios)) store.anuncios = [];
  if (!Array.isArray(store.solicitudes_tecnicos)) store.solicitudes_tecnicos = [];

  const nowMs = Date.now();
  const dayMs = 86400000;

  const t1 = store.talleres.find((t) => t.id_taller === 1);
  if (t1) {
    if (!t1.email_dueno) t1.email_dueno = "taller@linkfix.com";
    if (!t1.password_dueno) t1.password_dueno = "123456";
    if (!t1.nombre_dueno) t1.nombre_dueno = "Roberto Castillo";
    if (!t1.codigo_invitacion) t1.codigo_invitacion = "LFX-TECHFIX-26";
    if (!t1.descripcion) {
      t1.descripcion =
        "Laboratorio ESD certificado especializado en Apple, laptops corporativas y microsoldadura avanzada con garantía digital de 90 días.";
    }
    if (!t1.suscripcion) {
      t1.suscripcion = {
        plan: "PARTNER",
        estado: "ACTIVA",
        precio_mensual: 999,
        periodo: "MENSUAL",
        fecha_inicio: new Date(nowMs - 10 * dayMs),
        fecha_fin: new Date(nowMs + 20 * dayMs),
        renovacion_auto: true,
      };
    }
  }

  const t2 = store.talleres.find((t) => t.id_taller === 2);
  if (t2) {
    if (!t2.email_dueno) t2.email_dueno = "taller2@linkfix.com";
    if (!t2.password_dueno) t2.password_dueno = "123456";
    if (!t2.nombre_dueno) t2.nombre_dueno = "Valeria Morales";
    if (!t2.codigo_invitacion) t2.codigo_invitacion = "LFX-SUR-26";
    if (!t2.descripcion) {
      t2.descripcion =
        "Centro express de pantallas OLED, baterías OEM y diagnóstico en menos de 25 minutos en zona Magisterial.";
    }
    if (!t2.suscripcion) {
      t2.suscripcion = {
        plan: "PRO",
        estado: "ACTIVA",
        precio_mensual: 499,
        periodo: "MENSUAL",
        fecha_inicio: new Date(nowMs - 5 * dayMs),
        fecha_fin: new Date(nowMs + 25 * dayMs),
        renovacion_auto: true,
      };
    }
  }

  const t3 = store.talleres.find((t) => t.id_taller === 3);
  if (t3) {
    if (!t3.email_dueno) t3.email_dueno = "taller3@linkfix.com";
    if (!t3.password_dueno) t3.password_dueno = "123456";
    if (!t3.nombre_dueno) t3.nombre_dueno = "Fernando Cruz";
    if (!t3.codigo_invitacion) t3.codigo_invitacion = "LFX-TAB2000-26";
    if (!t3.descripcion) {
      t3.descripcion =
        "Especialistas en consolas, recuperación de datos y mantenimiento preventivo en Tabasco 2000.";
    }
    if (!t3.suscripcion) {
      t3.suscripcion = {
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

  // Asegurar suscripción y código en cualquier otro taller registrado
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

  // Anuncios semilla para talleres con suscripción activa
  if (store.anuncios.length === 0) {
    store.anuncios.push(
      {
        id_anuncio: 1,
        id_taller: 1,
        titulo: "Mantenimiento térmico profesional + pasta Arctic MX-6",
        descripcion:
          "Elimina sobrecalentamiento y ruido de ventiladores en laptops y MacBooks. Incluye limpieza ultrasónica ESD y reporte fotográfico Antes/Después.",
        etiqueta_promo: "-20% ESTA SEMANA",
        categoria: "Laptops",
        imagen_url: "/images/nosotros/tecnico_reparando.png",
        resena_destacada_id: 1,
        vigencia_hasta: new Date(nowMs + 14 * dayMs),
        activo: true,
        vistas: 342,
        clics: 48,
        solicitudes: 9,
        creado_en: new Date(nowMs - 4 * dayMs),
      },
      {
        id_anuncio: 2,
        id_taller: 1,
        titulo: "Diagnóstico con microscopio GRATIS en microsoldadura",
        descripcion:
          "¿Tu consola o laptop no carga o sufrió corto en placa? Al autorizar la reparación, el diagnóstico de laboratorio ESD es $0 MXN con 90 días de garantía.",
        etiqueta_promo: "DIAGNÓSTICO $0",
        categoria: "Consolas",
        imagen_url: "/images/nosotros/cliente_satisfecho.png",
        resena_destacada_id: 1,
        vigencia_hasta: new Date(nowMs + 21 * dayMs),
        activo: true,
        vistas: 215,
        clics: 31,
        solicitudes: 6,
        creado_en: new Date(nowMs - 2 * dayMs),
      },
      {
        id_anuncio: 3,
        id_taller: 2,
        titulo: "Cambio de pantalla OLED original en menos de 2 horas",
        descripcion:
          "Mica hidrogel de regalo + programación TrueTone y sello hermético en iPhone y Samsung Galaxy S24.",
        etiqueta_promo: "MICA GRATIS",
        categoria: "Pantallas",
        imagen_url: "/images/cliente_banner_v2.png",
        resena_destacada_id: 2,
        vigencia_hasta: new Date(nowMs + 18 * dayMs),
        activo: true,
        vistas: 189,
        clics: 27,
        solicitudes: 5,
        creado_en: new Date(nowMs - 3 * dayMs),
      }
    );
  }

  // Técnico independiente demo que envió solicitud (Vía A) a TechFix Villahermosa
  if (!store.tecnicos.some((t) => t.id_tecnico === 3)) {
    store.tecnicos.push({
      id_tecnico: 3,
      id_taller: null,
      nom_1: "Miguel",
      nom_2: "Ángel",
      apellido_1: "Vázquez",
      apellido_2: "Díaz",
      email: "miguel@linkfix.com",
      password: "123456",
      telefono: "993 512 8890",
      bio: "Técnico certificado en reemplazo de pantallas OLED, baterías y diagnóstico Apple/Android (5 años de experiencia).",
      disponible: true,
      especialidadIds: [1, 3],
    });
  }
  if (store.solicitudes_tecnicos.length === 0) {
    store.solicitudes_tecnicos.push({
      id_solicitud: 1,
      id_tecnico: 3,
      id_taller: 1,
      mensaje:
        "Hola, cuento con 5 años de experiencia en pantallas OLED, baterías OEM y laptops. Me gustaría integrarme al equipo de TechFix Villahermosa.",
      estado: "PENDIENTE",
      creada_en: new Date(nowMs - 6 * 3600000),
      respondida_en: null,
      motivo_respuesta: null,
    });
  }

  // Inventario inicial de refacciones por taller (para el banco de trabajo técnico)
  if (!Array.isArray(store.refacciones_taller) || store.refacciones_taller.length === 0) {
    store.refacciones_taller = [
      {
        id_refaccion: 1,
        id_taller: 1,
        sku: "LFX-FLX-DL5420",
        nombre: "Cable Flex de Video eDP 30-pin",
        categoria: "Puertos y Flex",
        compatibilidad: "Dell Latitude 5420 / 5430",
        stock: 4,
        stock_minimo: 2,
        costo_unitario: 420,
        precio_sugerido: 780,
        ubicacion_estante: "Estante A-02",
      },
      {
        id_refaccion: 2,
        id_taller: 1,
        sku: "LFX-TRM-MX6",
        nombre: "Pasta Térmica Arctic MX-6 (4g) + Pads 1.5mm",
        categoria: "Térmico",
        compatibilidad: "Laptops, MacBook y Consolas",
        stock: 9,
        stock_minimo: 3,
        costo_unitario: 185,
        precio_sugerido: 320,
        ubicacion_estante: "Banco ESD-1",
      },
      {
        id_refaccion: 3,
        id_taller: 1,
        sku: "LFX-SMD-M92T36",
        nombre: "IC Controlador Carga M92T36 + Puerto USB-C",
        categoria: "Microsoldadura",
        compatibilidad: "Nintendo Switch / Switch OLED",
        stock: 2,
        stock_minimo: 3,
        costo_unitario: 390,
        precio_sugerido: 780,
        ubicacion_estante: "Micro-Cajón M-04",
      },
      {
        id_refaccion: 4,
        id_taller: 1,
        sku: "LFX-DSP-IP14P",
        nombre: "Módulo Display OLED Original + Sello IP68",
        categoria: "Pantallas",
        compatibilidad: "Apple iPhone 14 Pro",
        stock: 3,
        stock_minimo: 2,
        costo_unitario: 1950,
        precio_sugerido: 2750,
        ubicacion_estante: "Bóveda P-01",
      },
      {
        id_refaccion: 5,
        id_taller: 1,
        sku: "LFX-KEY-MBPM3",
        nombre: "Teclado Retroiluminado Español + Flex MagSafe 3",
        categoria: "Puertos y Flex",
        compatibilidad: "MacBook Pro 14\" M2 / M3",
        stock: 1,
        stock_minimo: 2,
        costo_unitario: 1180,
        precio_sugerido: 1850,
        ubicacion_estante: "Estante B-05",
      },
      {
        id_refaccion: 6,
        id_taller: 1,
        sku: "LFX-BAT-IP14",
        nombre: "Batería OEM 0 Ciclos + Adhesivo Original",
        categoria: "Baterías",
        compatibilidad: "iPhone 13 / 14 / 14 Pro",
        stock: 0,
        stock_minimo: 3,
        costo_unitario: 460,
        precio_sugerido: 890,
        ubicacion_estante: "Gabinete B-01",
      },
      {
        id_refaccion: 7,
        id_taller: 2,
        sku: "LFX-DSP-S24U",
        nombre: "Pantalla Dynamic AMOLED 2X + Marco",
        categoria: "Pantallas",
        compatibilidad: "Samsung Galaxy S24 Ultra",
        stock: 3,
        stock_minimo: 2,
        costo_unitario: 2350,
        precio_sugerido: 3400,
        ubicacion_estante: "Vitrina S-02",
      },
      {
        id_refaccion: 8,
        id_taller: 2,
        sku: "LFX-BAT-HP15",
        nombre: "Batería HT03XL 3 Celdas OEM",
        categoria: "Baterías",
        compatibilidad: "HP Pavilion 14 / 15",
        stock: 4,
        stock_minimo: 2,
        costo_unitario: 520,
        precio_sugerido: 920,
        ubicacion_estante: "Estante L-03",
      },
      {
        id_refaccion: 9,
        id_taller: 3,
        sku: "LFX-TRM-LMQ",
        nombre: "Kit Metal Líquido Conductonaut + Limpieza",
        categoria: "Térmico",
        compatibilidad: "PlayStation 5 / Laptops Gamer",
        stock: 5,
        stock_minimo: 2,
        costo_unitario: 310,
        precio_sugerido: 650,
        ubicacion_estante: "Mesa C-01",
      },
    ];
  }
  if (!Array.isArray(store.solicitudes_refacciones)) {
    store.solicitudes_refacciones = [];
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
  if (!Array.isArray(store.tickets_soporte) || store.tickets_soporte.length === 0) {
    const now = Date.now();
    const hr = 3600000;
    store.tickets_soporte = [
      {
        id_ticket: 1,
        folio: "SUP-1001",
        creador_role: "CLIENTE",
        creador_id: 1,
        creador_nombre: "Carlos Eduardo Méndez López",
        creador_email: "cliente@linkfix.com",
        sucursal_nombre: "TechFix Villahermosa",
        id_servicio: 101,
        categoria: "Pagos y Facturación CFDI",
        prioridad: "ALTA",
        estado: "ABIERTO",
        asunto: "Confirmación de factura CFDI 4.0 con uso G03 para orden #101",
        creado_en: new Date(now - 3 * hr),
        actualizado_en: new Date(now - 2 * hr),
        mensajes: [
          {
            id_mensaje: 1,
            remitente_role: "CLIENTE",
            remitente_nombre: "Carlos Eduardo Méndez López",
            mensaje:
              "Hola equipo LinkFix, ya cargué mi RFC en Mi Cuenta y necesito confirmar que la factura de mi Dell Latitude 5420 (#101) salga con uso de CFDI G03.",
            fecha_envio: new Date(now - 3 * hr),
          },
          {
            id_mensaje: 2,
            remitente_role: "SISTEMA",
            remitente_nombre: "Mesa de Ayuda LinkFix",
            mensaje:
              "Ticket SUP-1001 registrado con prioridad ALTA. Tiempo objetivo de respuesta: menos de 2 h.",
            fecha_envio: new Date(now - 2.9 * hr),
          },
          {
            id_mensaje: 3,
            remitente_role: "ADMIN",
            remitente_nombre: "Admin Central",
            mensaje:
              "Validamos datos fiscales en perfil del cliente; esperar liquidación final para timbrar automáticamente.",
            nota_interna: true,
            fecha_envio: new Date(now - 2 * hr),
          },
        ],
      },
      {
        id_ticket: 2,
        folio: "SUP-1002",
        creador_role: "TALLER",
        creador_id: 1,
        creador_nombre: "TechFix Villahermosa",
        creador_email: "taller@linkfix.com",
        sucursal_nombre: "TechFix Villahermosa",
        id_servicio: null,
        categoria: "Suscripción Pro/Partner y Facturación",
        prioridad: "MEDIA",
        estado: "EN_REVISION",
        asunto: "Cambio a facturación anual del Plan Partner con descuento del 20%",
        creado_en: new Date(now - 9 * hr),
        actualizado_en: new Date(now - 4 * hr),
        mensajes: [
          {
            id_mensaje: 1,
            remitente_role: "TALLER",
            remitente_nombre: "TechFix Villahermosa",
            mensaje:
              "Buen día, queremos migrar nuestro Plan Partner a ciclo anual y recibir el CFDI mensual consolidado a nombre de nuestra razón social.",
            fecha_envio: new Date(now - 9 * hr),
          },
          {
            id_mensaje: 2,
            remitente_role: "ADMIN",
            remitente_nombre: "Admin Central",
            mensaje:
              "¡Hola! Ya revisamos tu cuenta Partner y tu RFC está verificado. Puedes activar el ciclo anual directo en Suscripción o te aplicamos el ajuste en el próximo corte. ¿Prefieres conservar la fecha actual?",
            fecha_envio: new Date(now - 4 * hr),
          },
        ],
      },
      {
        id_ticket: 3,
        folio: "SUP-1003",
        creador_role: "TECNICO",
        creador_id: 1,
        creador_nombre: "Luis Hernández Cruz",
        creador_email: "tecnico@linkfix.com",
        sucursal_nombre: "TechFix Villahermosa",
        id_servicio: 102,
        categoria: "Disputa con Cliente / PIN",
        prioridad: "URGENTE",
        estado: "ABIERTO",
        asunto: "Cliente de orden #102 solicita reagendar entrega y validación de PIN",
        creado_en: new Date(now - 1.2 * hr),
        actualizado_en: new Date(now - 1.2 * hr),
        mensajes: [
          {
            id_mensaje: 1,
            remitente_role: "TECNICO",
            remitente_nombre: "Luis Hernández Cruz",
            mensaje:
              "El cliente de la orden #102 no estará en casa hoy para entregar el PIN presencial. ¿Podemos autorizar recepción por un familiar registrado o reprogramamos en agenda?",
            fecha_envio: new Date(now - 1.2 * hr),
          },
        ],
      },
      {
        id_ticket: 4,
        folio: "SUP-1004",
        creador_role: "TECNICO",
        creador_id: 3,
        creador_nombre: "Miguel Ángel Vázquez Díaz",
        creador_email: "miguel@linkfix.com",
        sucursal_nombre: "Pendiente (TechFix Villahermosa)",
        id_servicio: null,
        categoria: "Vinculación de Sucursal",
        prioridad: "MEDIA",
        estado: "ESPERANDO_USUARIO",
        asunto: "Seguimiento de mi solicitud de ingreso a TechFix Villahermosa",
        creado_en: new Date(now - 5 * hr),
        actualizado_en: new Date(now - 1.5 * hr),
        mensajes: [
          {
            id_mensaje: 1,
            remitente_role: "TECNICO",
            remitente_nombre: "Miguel Ángel Vázquez Díaz",
            mensaje:
              "Hola Soporte, envié mi solicitud a TechFix Villahermosa hace unas horas. ¿Necesitan que adjunte mi constancia de microsoldadura para agilizar la aprobación?",
            fecha_envio: new Date(now - 5 * hr),
          },
          {
            id_mensaje: 2,
            remitente_role: "ADMIN",
            remitente_nombre: "Admin Central",
            mensaje:
              "Hola Miguel, ya notificamos al gerente de TechFix Villahermosa. Si ya cuentas con su código de invitación LFX-TAL-xxxx puedes ingresarlo en tu pantalla de vinculación para activarte al instante.",
            fecha_envio: new Date(now - 1.5 * hr),
          },
        ],
      },
    ];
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
      const usuario = mockStore.usuarios.find((u) => u.id_usuario === s.id_cliente) || mockStore.usuarios[0];
      const equipo = mockStore.equipos.find((e) => e.id_equipo === s.id_equipo) || mockStore.equipos[0];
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

      return {
        ...taller,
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
