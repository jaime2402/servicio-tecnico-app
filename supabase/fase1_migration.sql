-- ==============================================================================
-- LINKFIX - FASE 1: ARQUITECTURA DE BASE DE DATOS (SUPABASE), SEGURIDAD Y RBAC
-- Tablas adicionales, Vistas de compatibilidad, Índices y Políticas RLS
-- ==============================================================================

-- 1. TABLA: GARANTÍAS (Vigencias, Códigos y Reclamaciones)
CREATE TABLE IF NOT EXISTS public.garantias (
    id_garantia SERIAL PRIMARY KEY,
    id_servicio INT REFERENCES public.servicios(id_service) ON DELETE CASCADE,
    id_cliente INT REFERENCES public.usuarios(id_usuario) ON DELETE CASCADE,
    id_taller INT REFERENCES public.talleres(id_taller) ON DELETE CASCADE,
    id_tecnico INT REFERENCES public.tecnicos(id_tecnico) ON DELETE SET NULL,
    id_equipo INT REFERENCES public.equipos(id_equipo) ON DELETE CASCADE,
    codigo_garantia VARCHAR(100) UNIQUE NOT NULL,
    dias_vigencia INT DEFAULT 90,
    fecha_inicio TIMESTAMPTZ DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
    fecha_vencimiento TIMESTAMPTZ NOT NULL,
    estado VARCHAR(30) DEFAULT 'ACTIVA' CHECK (estado IN ('ACTIVA', 'VENCIDA', 'EN_RECLAMACION', 'CUMPLIDA', 'ANULADA')),
    terminos TEXT,
    created_at TIMESTAMPTZ DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- 2. TABLA: MÉTODOS DE PAGO (Tarjetas para Clientes y Talleres)
CREATE TABLE IF NOT EXISTS public.metodos_pago (
    id_metodo SERIAL PRIMARY KEY,
    id_usuario INT REFERENCES public.usuarios(id_usuario) ON DELETE CASCADE,
    id_taller INT REFERENCES public.talleres(id_taller) ON DELETE CASCADE,
    tipo VARCHAR(30) DEFAULT 'TARJETA',
    marca VARCHAR(30) DEFAULT 'Visa',
    ultimos4 VARCHAR(4) NOT NULL,
    titular VARCHAR(150) NOT NULL,
    expiracion VARCHAR(10) NOT NULL,
    predeterminado BOOLEAN DEFAULT FALSE,
    token_pasarela VARCHAR(255),
    created_at TIMESTAMPTZ DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- 3. TABLA: TRANSACCIONES DE TALLER (Historial de Pagos de Suscripción y Gastos)
CREATE TABLE IF NOT EXISTS public.transacciones_taller (
    id_transaccion SERIAL PRIMARY KEY,
    id_taller INT REFERENCES public.talleres(id_taller) ON DELETE CASCADE,
    tipo VARCHAR(40) CHECK (tipo IN ('SUSCRIPCION', 'COMPRA_REFACCIONES', 'COMISION', 'PUBLICIDAD', 'OTRO')),
    monto NUMERIC(10, 2) NOT NULL,
    moneda VARCHAR(10) DEFAULT 'MXN',
    estado VARCHAR(20) DEFAULT 'COMPLETADA' CHECK (estado IN ('COMPLETADA', 'PENDIENTE', 'FALLIDA', 'REEMBOLSADA')),
    metodo_pago VARCHAR(50) DEFAULT 'Tarjeta',
    descripcion TEXT NOT NULL,
    folio_recibo VARCHAR(100),
    url_comprobante TEXT,
    fecha TIMESTAMPTZ DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- 4. VISTAS DE COMPATIBILIDAD (Para resolver sinónimos usados en la aplicación)
CREATE OR REPLACE VIEW public.ordenes AS SELECT * FROM public.servicios;
CREATE OR REPLACE VIEW public.anuncios AS SELECT * FROM public.anuncios_taller;
CREATE OR REPLACE VIEW public.suscripciones AS SELECT * FROM public.suscripciones_taller;
CREATE OR REPLACE VIEW public.solicitudes_vinculacion AS SELECT * FROM public.solicitudes_vinculacion_taller;
CREATE OR REPLACE VIEW public.entradas_soporte AS SELECT * FROM public.tickets_soporte;
CREATE OR REPLACE VIEW public.mensajes AS SELECT * FROM public.mensajes_chat;

-- 5. ÍNDICES DE RENDIMIENTO Y CLAVES FORÁNEAS
CREATE INDEX IF NOT EXISTS idx_garantias_servicio ON public.garantias(id_servicio);
CREATE INDEX IF NOT EXISTS idx_garantias_cliente ON public.garantias(id_cliente);
CREATE INDEX IF NOT EXISTS idx_garantias_taller ON public.garantias(id_taller);
CREATE INDEX IF NOT EXISTS idx_garantias_tecnico ON public.garantias(id_tecnico);
CREATE INDEX IF NOT EXISTS idx_garantias_codigo ON public.garantias(codigo_garantia);

CREATE INDEX IF NOT EXISTS idx_metodos_pago_usuario ON public.metodos_pago(id_usuario);
CREATE INDEX IF NOT EXISTS idx_metodos_pago_taller ON public.metodos_pago(id_taller);

CREATE INDEX IF NOT EXISTS idx_transacciones_taller ON public.transacciones_taller(id_taller);
CREATE INDEX IF NOT EXISTS idx_transacciones_fecha ON public.transacciones_taller(fecha);

-- 6. HABILITAR ROW LEVEL SECURITY (RLS)
ALTER TABLE public.garantias ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.metodos_pago ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transacciones_taller ENABLE ROW LEVEL SECURITY;

-- 7. POLÍTICAS DE ACCESO SERVICE ROLE (Backend Server Actions / Next.js API)
CREATE POLICY "service_role total garantias" ON public.garantias FOR ALL TO service_role USING (true);
CREATE POLICY "service_role total metodos_pago" ON public.metodos_pago FOR ALL TO service_role USING (true);
CREATE POLICY "service_role total transacciones_taller" ON public.transacciones_taller FOR ALL TO service_role USING (true);

-- 8. POLÍTICAS DE LECTURA PÚBLICA (Verificación de garantías por código / QR)
CREATE POLICY "Lectura pública de garantías activas por código" 
ON public.garantias FOR SELECT USING (true);

-- 9. PERMISOS COMPLETOS DE SCHEMA PARA POSTGREST
GRANT ALL ON TABLE public.garantias TO anon, authenticated, service_role;
GRANT ALL ON TABLE public.metodos_pago TO anon, authenticated, service_role;
GRANT ALL ON TABLE public.transacciones_taller TO anon, authenticated, service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated, service_role;

GRANT SELECT ON public.ordenes TO anon, authenticated, service_role;
GRANT SELECT ON public.anuncios TO anon, authenticated, service_role;
GRANT SELECT ON public.suscripciones TO anon, authenticated, service_role;
GRANT SELECT ON public.solicitudes_vinculacion TO anon, authenticated, service_role;
GRANT SELECT ON public.entradas_soporte TO anon, authenticated, service_role;
GRANT SELECT ON public.mensajes TO anon, authenticated, service_role;
