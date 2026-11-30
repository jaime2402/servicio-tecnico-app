-- ==============================================================================
-- LINKFIX (SERVICIO TÉCNICO APP) - ESQUEMA DE BASE DE DATOS PARA SUPABASE
-- Motor: PostgreSQL 15+ / Supabase
-- ==============================================================================

-- 1. Extensiones necesarias
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ==============================================================================
-- 2. TABLAS PRINCIPALES DE IDENTIDAD Y USUARIOS
-- ==============================================================================

-- Administradores de la plataforma
CREATE TABLE IF NOT EXISTS public.admin_users (
    id_admin SERIAL PRIMARY KEY,
    nombre VARCHAR(255) NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    nivel_privilegio VARCHAR(50) DEFAULT 'SUPERADMIN',
    created_at TIMESTAMPTZ DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- Clientes / Usuarios de la plataforma
CREATE TABLE IF NOT EXISTS public.usuarios (
    id_usuario SERIAL PRIMARY KEY,
    nom_1 VARCHAR(100) NOT NULL,
    nom_2 VARCHAR(100),
    apellido_1 VARCHAR(100) NOT NULL,
    apellido_2 VARCHAR(100),
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    telefono VARCHAR(30),
    role VARCHAR(20) DEFAULT 'CLIENTE' NOT NULL,
    datos_fiscales JSONB DEFAULT NULL, -- rfc, razon_social, regimen_fiscal, uso_cfdi, cp_fiscal
    metodos_pago JSONB DEFAULT '[]'::jsonb,
    created_at TIMESTAMPTZ DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- Direcciones registradas
CREATE TABLE IF NOT EXISTS public.direcciones (
    id_direccion SERIAL PRIMARY KEY,
    id_usuario INT REFERENCES public.usuarios(id_usuario) ON DELETE CASCADE,
    calle_numero VARCHAR(255) NOT NULL,
    colonia VARCHAR(120),
    coordenadas_gps VARCHAR(100),
    etiqueta VARCHAR(30) DEFAULT 'Casa', -- Casa, Oficina, Taller, Otro
    principal BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- ==============================================================================
-- 3. TALLERES, SUSCRIPCIONES Y ANUNCIOS
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.talleres (
    id_taller SERIAL PRIMARY KEY,
    razon_social VARCHAR(255) NOT NULL,
    rfc VARCHAR(15) NOT NULL,
    documentos_validos BOOLEAN DEFAULT FALSE,
    id_direccion INT REFERENCES public.direcciones(id_direccion) ON DELETE SET NULL,
    rating_promedio_calculado NUMERIC(3, 2) DEFAULT 5.00,
    horario VARCHAR(120) DEFAULT 'Lun-Sáb 9:00 - 19:00',
    telefono VARCHAR(30),
    tiempo_espera VARCHAR(60) DEFAULT '24 a 48 hrs',
    especialidades TEXT[] DEFAULT '{}',
    servicio_domicilio BOOLEAN DEFAULT TRUE,
    abierto BOOLEAN DEFAULT TRUE,
    descripcion TEXT,
    email_dueno VARCHAR(255) UNIQUE,
    password_dueno VARCHAR(255),
    nombre_dueno VARCHAR(255),
    codigo_invitacion VARCHAR(50) UNIQUE,
    created_at TIMESTAMPTZ DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- Suscripciones de talleres a la plataforma
CREATE TABLE IF NOT EXISTS public.suscripciones_taller (
    id_suscripcion SERIAL PRIMARY KEY,
    id_taller INT UNIQUE REFERENCES public.talleres(id_taller) ON DELETE CASCADE,
    plan VARCHAR(20) DEFAULT 'FREE' CHECK (plan IN ('FREE', 'PRO', 'PARTNER')),
    estado VARCHAR(20) DEFAULT 'ACTIVA' CHECK (estado IN ('ACTIVA', 'CANCELADA', 'VENCIDA')),
    precio_mensual NUMERIC(10, 2) DEFAULT 0.00,
    periodo VARCHAR(20) DEFAULT 'MENSUAL' CHECK (periodo IN ('MENSUAL', 'ANUAL')),
    fecha_inicio TIMESTAMPTZ DEFAULT TIMEZONE('utc'::text, NOW()),
    fecha_fin TIMESTAMPTZ,
    renovacion_auto BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- Anuncios y campañas de talleres
CREATE TABLE IF NOT EXISTS public.anuncios_taller (
    id_anuncio SERIAL PRIMARY KEY,
    id_taller INT REFERENCES public.talleres(id_taller) ON DELETE CASCADE,
    titulo VARCHAR(255) NOT NULL,
    descripcion TEXT,
    etiqueta_promo VARCHAR(80),
    categoria VARCHAR(60) CHECK (categoria IN ('Pantallas', 'Baterías', 'Laptops', 'Consolas', 'Mantenimiento', 'General')),
    imagen_url TEXT,
    resena_destacada_id INT,
    vigencia_hasta TIMESTAMPTZ,
    activo BOOLEAN DEFAULT TRUE,
    vistas INT DEFAULT 0,
    clics INT DEFAULT 0,
    solicitudes INT DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- ==============================================================================
-- 4. TÉCNICOS, VINCULACIONES Y ESPECIALIDADES
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.tecnicos (
    id_tecnico SERIAL PRIMARY KEY,
    id_taller INT REFERENCES public.talleres(id_taller) ON DELETE SET NULL,
    nom_1 VARCHAR(100) NOT NULL,
    nom_2 VARCHAR(100),
    apellido_1 VARCHAR(100) NOT NULL,
    apellido_2 VARCHAR(100),
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    telefono VARCHAR(30),
    disponible BOOLEAN DEFAULT TRUE,
    rating_promedio NUMERIC(3, 2) DEFAULT 5.00,
    servicios_completados INT DEFAULT 0,
    anios_experiencia INT DEFAULT 1,
    especialidades TEXT[] DEFAULT '{}',
    created_at TIMESTAMPTZ DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- Solicitudes de vinculación de técnicos a talleres
CREATE TABLE IF NOT EXISTS public.solicitudes_vinculacion_taller (
    id_solicitud SERIAL PRIMARY KEY,
    id_tecnico INT REFERENCES public.tecnicos(id_tecnico) ON DELETE CASCADE,
    id_taller INT REFERENCES public.talleres(id_taller) ON DELETE CASCADE,
    mensaje TEXT,
    estado VARCHAR(20) DEFAULT 'PENDIENTE' CHECK (estado IN ('PENDIENTE', 'APROBADA', 'RECHAZADA')),
    creada_en TIMESTAMPTZ DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
    respondida_en TIMESTAMPTZ,
    motivo_respuesta TEXT
);

-- Inventario de refacciones por taller
CREATE TABLE IF NOT EXISTS public.refacciones_taller (
    id_refaccion SERIAL PRIMARY KEY,
    id_taller INT REFERENCES public.talleres(id_taller) ON DELETE CASCADE,
    sku VARCHAR(60) NOT NULL,
    nombre VARCHAR(200) NOT NULL,
    categoria VARCHAR(60) CHECK (categoria IN ('Pantallas', 'Baterías', 'Microsoldadura', 'Térmico', 'Puertos y Flex', 'General')),
    compatibilidad TEXT,
    stock INT DEFAULT 0,
    stock_minimo INT DEFAULT 2,
    costo_unitario NUMERIC(10, 2) DEFAULT 0.00,
    precio_sugerido NUMERIC(10, 2) DEFAULT 0.00,
    ubicacion_estante VARCHAR(100),
    created_at TIMESTAMPTZ DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- Solicitudes de refacciones hechas por técnicos
CREATE TABLE IF NOT EXISTS public.solicitudes_refacciones (
    id_solicitud_ref SERIAL PRIMARY KEY,
    id_taller INT REFERENCES public.talleres(id_taller) ON DELETE CASCADE,
    id_tecnico INT REFERENCES public.tecnicos(id_tecnico) ON DELETE CASCADE,
    id_refaccion INT REFERENCES public.refacciones_taller(id_refaccion) ON DELETE SET NULL,
    nombre_pieza VARCHAR(200) NOT NULL,
    cantidad INT DEFAULT 1,
    id_servicio INT,
    nota TEXT,
    estado VARCHAR(20) DEFAULT 'PENDIENTE' CHECK (estado IN ('PENDIENTE', 'EN_CAMINO', 'RECIBIDA')),
    creada_en TIMESTAMPTZ DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- ==============================================================================
-- 5. EQUIPOS Y TIPOS DE DISPOSITIVOS
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.tipos_equipo (
    id_tipo SERIAL PRIMARY KEY,
    nombre_tipo VARCHAR(100) UNIQUE NOT NULL
);

CREATE TABLE IF NOT EXISTS public.equipos (
    id_equipo SERIAL PRIMARY KEY,
    id_usuario INT REFERENCES public.usuarios(id_usuario) ON DELETE CASCADE,
    id_tipo INT REFERENCES public.tipos_equipo(id_tipo) ON DELETE RESTRICT,
    marca VARCHAR(100) NOT NULL,
    modelo VARCHAR(120) NOT NULL,
    numero_serie VARCHAR(100),
    serie_interna VARCHAR(100),
    codigo_qr VARCHAR(150) UNIQUE,
    descripcion TEXT,
    created_at TIMESTAMPTZ DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- ==============================================================================
-- 6. CITAS PREVIAS / AGENDAMIENTO
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.citas (
    id_cita SERIAL PRIMARY KEY,
    id_usuario INT REFERENCES public.usuarios(id_usuario) ON DELETE CASCADE,
    id_taller INT REFERENCES public.talleres(id_taller) ON DELETE CASCADE,
    modalidad VARCHAR(20) DEFAULT 'DOMICILIO' CHECK (modalidad IN ('TALLER', 'DOMICILIO', 'ENVIO')),
    dispositivo VARCHAR(200) NOT NULL,
    falla TEXT NOT NULL,
    fecha DATE NOT NULL,
    hora VARCHAR(30) NOT NULL,
    estimado_min NUMERIC(10, 2) DEFAULT 0.00,
    estimado_max NUMERIC(10, 2) DEFAULT 0.00,
    estado VARCHAR(20) DEFAULT 'CONFIRMADA' CHECK (estado IN ('CONFIRMADA', 'COMPLETADA', 'CANCELADA')),
    codigo VARCHAR(50) UNIQUE,
    creada_en TIMESTAMPTZ DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- ==============================================================================
-- 7. ÓRDENES DE SERVICIO (CORE TRANSACCIONAL)
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.servicios (
    id_service SERIAL PRIMARY KEY,
    id_cliente INT REFERENCES public.usuarios(id_usuario) ON DELETE RESTRICT,
    id_taller INT REFERENCES public.talleres(id_taller) ON DELETE RESTRICT,
    id_tecnico INT REFERENCES public.tecnicos(id_tecnico) ON DELETE SET NULL,
    id_direccion INT REFERENCES public.direcciones(id_direccion) ON DELETE RESTRICT,
    id_equipo INT REFERENCES public.equipos(id_equipo) ON DELETE RESTRICT,
    problema_reportado TEXT NOT NULL,
    diagnostico_tecnico TEXT,
    costo_total NUMERIC(10, 2) DEFAULT 0.00,
    pagado BOOLEAN DEFAULT FALSE,
    metodo_pago VARCHAR(50) DEFAULT 'Tarjeta',
    modalidad VARCHAR(20) DEFAULT 'DOMICILIO' CHECK (modalidad IN ('TALLER', 'DOMICILIO', 'ENVIO')),
    cita_fecha DATE,
    cita_hora VARCHAR(30),
    codigo_cita VARCHAR(50),
    pin_seguridad VARCHAR(6) NOT NULL,
    pin_verificado BOOLEAN DEFAULT FALSE,
    pin_verificado_en TIMESTAMPTZ,
    codigo_qr VARCHAR(150) UNIQUE,
    codigo_qr_recibo VARCHAR(150),
    garantia_dias INT DEFAULT 90,
    es_garantia BOOLEAN DEFAULT FALSE,
    servicio_origen_id INT REFERENCES public.servicios(id_service) ON DELETE SET NULL,
    eta_estimada VARCHAR(80),
    checklist_recepcion JSONB DEFAULT NULL,
    cotizacion_desglose JSONB DEFAULT '[]'::jsonb,
    evidencias JSONB DEFAULT '[]'::jsonb,
    fecha_creacion TIMESTAMPTZ DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- Historial de transiciones de estado
CREATE TABLE IF NOT EXISTS public.historial_estados (
    id_historial SERIAL PRIMARY KEY,
    id_servicio INT REFERENCES public.servicios(id_service) ON DELETE CASCADE,
    estado VARCHAR(60) NOT NULL,
    fecha_hora TIMESTAMPTZ DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
    ubicacion_gps_tecnico VARCHAR(100),
    nota TEXT
);

-- ==============================================================================
-- 8. COMUNICACIÓN Y CHAT EN VIVO
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.mensajes_chat (
    id_mensaje SERIAL PRIMARY KEY,
    id_servicio INT REFERENCES public.servicios(id_service) ON DELETE CASCADE,
    remitente_id INT NOT NULL,
    remitente_tipo VARCHAR(20) CHECK (remitente_tipo IN ('CLIENTE', 'TECNICO', 'TALLER', 'ADMIN', 'SISTEMA')) NOT NULL,
    mensaje TEXT NOT NULL,
    tipo_mensaje VARCHAR(20) DEFAULT 'TEXTO' CHECK (tipo_mensaje IN ('TEXTO', 'FOTO', 'ESTADO', 'COTIZACION', 'SISTEMA')),
    adjunto_url TEXT,
    fecha_envio TIMESTAMPTZ DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- ==============================================================================
-- 9. CALIFICACIONES, SOPORTE Y NOTIFICACIONES
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.resenas (
    id_resena SERIAL PRIMARY KEY,
    id_servicio INT REFERENCES public.servicios(id_service) ON DELETE CASCADE,
    id_usuario INT REFERENCES public.usuarios(id_usuario) ON DELETE CASCADE,
    id_taller INT REFERENCES public.talleres(id_taller) ON DELETE CASCADE,
    id_tecnico INT REFERENCES public.tecnicos(id_tecnico) ON DELETE SET NULL,
    estrellas INT CHECK (estrellas BETWEEN 1 AND 5) NOT NULL,
    comentario TEXT,
    fecha_publicacion TIMESTAMPTZ DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

CREATE TABLE IF NOT EXISTS public.tickets_soporte (
    id_ticket SERIAL PRIMARY KEY,
    creador_id INT NOT NULL,
    creador_role VARCHAR(20) CHECK (creador_role IN ('CLIENTE', 'TECNICO', 'TALLER', 'ADMIN')) NOT NULL,
    asunto VARCHAR(255) NOT NULL,
    categoria VARCHAR(40) CHECK (categoria IN ('FACTURACION', 'SOPORTE_TECNICO', 'GARANTIA', 'DISPUTA', 'OTRO')),
    estado VARCHAR(20) DEFAULT 'ABIERTO' CHECK (estado IN ('ABIERTO', 'EN_PROCESO', 'RESUELTO')),
    prioridad VARCHAR(20) DEFAULT 'MEDIA' CHECK (prioridad IN ('BAJA', 'MEDIA', 'ALTA', 'URGENTE')),
    id_servicio INT REFERENCES public.servicios(id_service) ON DELETE SET NULL,
    mensajes JSONB DEFAULT '[]'::jsonb,
    fecha_creacion TIMESTAMPTZ DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

CREATE TABLE IF NOT EXISTS public.notificaciones (
    id_notificacion SERIAL PRIMARY KEY,
    usuario_id INT NOT NULL,
    role VARCHAR(20) NOT NULL,
    titulo VARCHAR(200) NOT NULL,
    mensaje TEXT NOT NULL,
    tipo VARCHAR(40) DEFAULT 'INFO',
    leida BOOLEAN DEFAULT FALSE,
    url_destino TEXT,
    fecha TIMESTAMPTZ DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

CREATE TABLE IF NOT EXISTS public.configuracion_plataforma (
    id INT PRIMARY KEY DEFAULT 1,
    aviso_global TEXT,
    modo_mantenimiento BOOLEAN DEFAULT FALSE,
    tarifa_base_garantia NUMERIC(10, 2) DEFAULT 0.00,
    updated_at TIMESTAMPTZ DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- Asegurar registro único de configuración
INSERT INTO public.configuracion_plataforma (id, aviso_global, modo_mantenimiento, tarifa_base_garantia)
VALUES (1, NULL, FALSE, 0.00)
ON CONFLICT (id) DO NOTHING;

-- ==============================================================================
-- 10. ÍNDICES DE ALTO RENDIMIENTO
-- ==============================================================================

CREATE INDEX IF NOT EXISTS idx_servicios_cliente ON public.servicios(id_cliente);
CREATE INDEX IF NOT EXISTS idx_servicios_taller ON public.servicios(id_taller);
CREATE INDEX IF NOT EXISTS idx_servicios_tecnico ON public.servicios(id_tecnico);
CREATE INDEX IF NOT EXISTS idx_servicios_codigo_qr ON public.servicios(codigo_qr);
CREATE INDEX IF NOT EXISTS idx_equipos_codigo_qr ON public.equipos(codigo_qr);
CREATE INDEX IF NOT EXISTS idx_equipos_usuario ON public.equipos(id_usuario);
CREATE INDEX IF NOT EXISTS idx_historial_servicio ON public.historial_estados(id_servicio);
CREATE INDEX IF NOT EXISTS idx_mensajes_servicio ON public.mensajes_chat(id_servicio);
CREATE INDEX IF NOT EXISTS idx_notificaciones_usuario ON public.notificaciones(usuario_id, role);
CREATE INDEX IF NOT EXISTS idx_refacciones_taller ON public.refacciones_taller(id_taller);

-- ==============================================================================
-- 11. TRIGGERS PARA UPDATED_AT AUTOMÁTICO
-- ==============================================================================

CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = TIMEZONE('utc'::text, NOW());
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS set_usuarios_updated_at ON public.usuarios;
CREATE TRIGGER set_usuarios_updated_at
BEFORE UPDATE ON public.usuarios
FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS set_talleres_updated_at ON public.talleres;
CREATE TRIGGER set_talleres_updated_at
BEFORE UPDATE ON public.talleres
FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS set_tecnicos_updated_at ON public.tecnicos;
CREATE TRIGGER set_tecnicos_updated_at
BEFORE UPDATE ON public.tecnicos
FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS set_servicios_updated_at ON public.servicios;
CREATE TRIGGER set_servicios_updated_at
BEFORE UPDATE ON public.servicios
FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS set_tickets_updated_at ON public.tickets_soporte;
CREATE TRIGGER set_tickets_updated_at
BEFORE UPDATE ON public.tickets_soporte
FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- ==============================================================================
-- 12. SUPABASE REALTIME REPLICATION
-- Habilita suscripciones en vivo para chat, seguimiento de orden y notificaciones
-- ==============================================================================

ALTER PUBLICATION supabase_realtime ADD TABLE public.mensajes_chat;
ALTER PUBLICATION supabase_realtime ADD TABLE public.historial_estados;
ALTER PUBLICATION supabase_realtime ADD TABLE public.servicios;
ALTER PUBLICATION supabase_realtime ADD TABLE public.notificaciones;

-- ==============================================================================
-- 13. POLÍTICAS ROW LEVEL SECURITY (RLS) BÁSICAS
-- ==============================================================================

ALTER TABLE public.admin_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.usuarios ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.direcciones ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.talleres ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.suscripciones_taller ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.anuncios_taller ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tecnicos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.solicitudes_vinculacion_taller ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.refacciones_taller ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.solicitudes_refacciones ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tipos_equipo ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.equipos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.citas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.servicios ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.historial_estados ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mensajes_chat ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.resenas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tickets_soporte ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notificaciones ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.configuracion_plataforma ENABLE ROW LEVEL SECURITY;

-- Políticas de lectura pública necesarias (Verificación QR, anuncios y talleres)
CREATE POLICY "Lectura pública de talleres activos" 
ON public.talleres FOR SELECT USING (true);

CREATE POLICY "Lectura pública de tipos de equipo" 
ON public.tipos_equipo FOR SELECT USING (true);

CREATE POLICY "Lectura pública de anuncios activos" 
ON public.anuncios_taller FOR SELECT USING (activo = true);

CREATE POLICY "Lectura pública para verificación de equipos por QR" 
ON public.equipos FOR SELECT USING (true);

CREATE POLICY "Lectura pública para verificación de órdenes por QR" 
ON public.servicios FOR SELECT USING (true);

CREATE POLICY "Lectura pública de historial para trazabilidad" 
ON public.historial_estados FOR SELECT USING (true);

CREATE POLICY "Lectura pública de configuración de plataforma" 
ON public.configuracion_plataforma FOR SELECT USING (true);

-- Acceso total para Service Role (servidor / Next.js backend)
CREATE POLICY "Acceso total service_role usuarios" ON public.usuarios FOR ALL TO service_role USING (true);
CREATE POLICY "Acceso total service_role talleres" ON public.talleres FOR ALL TO service_role USING (true);
CREATE POLICY "Acceso total service_role tecnicos" ON public.tecnicos FOR ALL TO service_role USING (true);
CREATE POLICY "Acceso total service_role servicios" ON public.servicios FOR ALL TO service_role USING (true);
CREATE POLICY "Acceso total service_role mensajes" ON public.mensajes_chat FOR ALL TO service_role USING (true);
CREATE POLICY "Acceso total service_role citas" ON public.citas FOR ALL TO service_role USING (true);
CREATE POLICY "Acceso total service_role refacciones" ON public.refacciones_taller FOR ALL TO service_role USING (true);
CREATE POLICY "Acceso total service_role notificaciones" ON public.notificaciones FOR ALL TO service_role USING (true);
CREATE POLICY "Acceso total service_role tickets" ON public.tickets_soporte FOR ALL TO service_role USING (true);


-- ==============================================================================
-- 14. PERMISOS POSTGREST API (ANON, AUTHENTICATED, SERVICE_ROLE)
-- ==============================================================================

GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT ALL ON ALL TABLES IN SCHEMA public TO anon, authenticated, service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated, service_role;
GRANT ALL ON ALL ROUTINES IN SCHEMA public TO anon, authenticated, service_role;

ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON ROUTINES TO anon, authenticated, service_role;
