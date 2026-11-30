-- ==============================================================================
-- LINKFIX - DATOS SEMILLA (SEED DATA) PARA SUPABASE
-- Carga inicial de usuarios, talleres, técnicos, tipos, inventario y órdenes
-- ==============================================================================

-- 1. TIPOS DE EQUIPO
INSERT INTO public.tipos_equipo (id_tipo, nombre_tipo) VALUES
(1, 'Laptop'),
(2, 'Smartphone'),
(3, 'Desktop'),
(4, 'Impresora'),
(5, 'Tablet'),
(6, 'Consola')
ON CONFLICT (id_tipo) DO NOTHING;

-- 2. ADMINISTRADORES
INSERT INTO public.admin_users (id_admin, nombre, email, password_hash, nivel_privilegio) VALUES
(1, 'Admin Central LinkFix', 'admin@linkfix.com', '123456', 'SUPERADMIN')
ON CONFLICT (id_admin) DO NOTHING;

-- 3. CLIENTES / USUARIOS
INSERT INTO public.usuarios (id_usuario, nom_1, nom_2, apellido_1, apellido_2, email, password_hash, telefono, role, datos_fiscales, metodos_pago) VALUES
(1, 'Carlos', 'Eduardo', 'Méndez', 'López', 'cliente@linkfix.com', '123456', '9931234567', 'CLIENTE', 
 '{"rfc": "MELC890412H01", "cp_fiscal": "86000", "uso_cfdi": "G03", "razon_social": "Carlos Eduardo Méndez López", "regimen_fiscal": "605"}'::jsonb,
 '[{"marca": "Visa", "titular": "CARLOS E MENDEZ", "ultimos4": "4242", "id_metodo": "pm_mock_1", "expiracion": "12/28", "predeterminado": true}]'::jsonb),
(2, 'Ana', NULL, 'García', 'Ruiz', 'ana@linkfix.com', '123456', '9937654321', 'CLIENTE', NULL, '[]'::jsonb),
(3, 'Diego', NULL, 'Ramírez', 'Vega', 'diego@linkfix.com', '123456', '9934509988', 'CLIENTE', NULL, '[]'::jsonb)
ON CONFLICT (id_usuario) DO NOTHING;

-- 4. DIRECCIONES
INSERT INTO public.direcciones (id_direccion, id_usuario, calle_numero, colonia, coordenadas_gps, etiqueta, principal) VALUES
(1, NULL, 'Av. Paseo Tabasco 1204', 'Jesús García', '17.9895,-92.9475', 'Taller', true),
(2, NULL, 'Av. Universidad 310', 'Magisterial', '17.9985,-92.9265', 'Taller', true),
(3, 1, 'Calle Reforma 450', 'Frente al parque central', '17.9869,-92.9303', 'Casa', true),
(4, 2, 'Blvd. Adolfo Ruiz Cortines 820', 'Portón blanco', '17.9921,-92.9390', 'Oficina', true),
(5, NULL, 'Prol. Paseo Usumacinta 104', 'Tabasco 2000', '18.0012,-92.9448', 'Taller', true)
ON CONFLICT (id_direccion) DO NOTHING;

-- 5. TALLERES
INSERT INTO public.talleres (id_taller, razon_social, rfc, documentos_validos, id_direccion, rating_promedio_calculado, horario, telefono, tiempo_espera, especialidades, servicio_domicilio, abierto, descripcion, email_dueno, password_dueno, nombre_dueno, codigo_invitacion) VALUES
(1, 'TechFix Villahermosa', 'TFV260309ABC', true, 1, 4.90, 'Lun–Sáb 09:00 – 19:30', '993 210 4480', '15 min', ARRAY['Laptops', 'Microsoldadura', 'Apple'], true, true, 'Centro maestro de reparación electrónica con laboratorio antiestático.', 'taller@linkfix.com', '123456', 'Ing. Roberto Garza', 'TECHFIX-2026'),
(2, 'Electrónica y Más Tabasco', 'EMT260309XYZ', true, 2, 4.70, 'Lun–Vie 10:00 – 18:00', '993 400 1234', '30 min', ARRAY['Smartphones', 'Audio', 'Consolas'], false, true, 'Especialistas en telefonía móvil multimarca y consolas de última generación.', 'taller2@linkfix.com', '123456', 'Lic. Patricia Solís', 'ELECTRO-2026')
ON CONFLICT (id_taller) DO NOTHING;

-- 6. SUSCRIPCIONES DE TALLERES
INSERT INTO public.suscripciones_taller (id_suscripcion, id_taller, plan, estado, precio_mensual, periodo, renovacion_auto) VALUES
(1, 1, 'PARTNER', 'ACTIVA', 1499.00, 'MENSUAL', true),
(2, 2, 'PRO', 'ACTIVA', 799.00, 'MENSUAL', true)
ON CONFLICT (id_suscripcion) DO NOTHING;

-- 7. TÉCNICOS
INSERT INTO public.tecnicos (id_tecnico, id_taller, nom_1, nom_2, apellido_1, apellido_2, email, password_hash, telefono, disponible, rating_promedio, servicios_completados, anios_experiencia, especialidades) VALUES
(1, 1, 'Luis', 'Alberto', 'Hernández', 'Cruz', 'tecnico@linkfix.com', '123456', '9939876543', true, 4.95, 142, 6, ARRAY['Laptops', 'Microsoldadura', 'Apple']),
(2, 1, 'Mariana', NULL, 'Pérez', 'Gómez', 'tecnico2@linkfix.com', '123456', '9931122334', true, 4.88, 98, 4, ARRAY['Smartphones', 'Pantallas']),
(3, 2, 'Jorge', 'David', 'López', 'Ramos', 'jorge@linkfix.com', '123456', '9935566778', true, 4.75, 64, 3, ARRAY['Consolas', 'Mantenimiento'])
ON CONFLICT (id_tecnico) DO NOTHING;

-- 8. REFACCIONES EN INVENTARIO (TALLER 1)
INSERT INTO public.refacciones_taller (id_refaccion, id_taller, sku, nombre, categoria, compatibilidad, stock, stock_minimo, costo_unitario, precio_sugerido, ubicacion_estante) VALUES
(1, 1, 'DSP-IPH13-OLED', 'Display OLED iPhone 13 Original Grade', 'Pantallas', 'iPhone 13 / 13 Pro', 5, 2, 1250.00, 1850.00, 'Estante A-12'),
(2, 1, 'BAT-MAC-A1708', 'Batería MacBook Pro 13 A1708 (2016-2017)', 'Baterías', 'MacBook Pro 13 A1708', 3, 2, 780.00, 1350.00, 'Estante B-04'),
(3, 1, 'THM-MX6-4G', 'Pasta Térmica Arctic MX-6 4g Compuesto Micropartículas', 'Térmico', 'Universal CPU/GPU', 14, 4, 120.00, 260.00, 'Cajón T-01'),
(4, 1, 'IC-PWR-USB-C', 'Circuito Integrado Power Delivery CD3217B12', 'Microsoldadura', 'MacBook Pro M1 / M2', 1, 3, 310.00, 750.00, 'Laboratorio SMD-2')
ON CONFLICT (id_refaccion) DO NOTHING;

-- 9. EQUIPOS DE CLIENTES
INSERT INTO public.equipos (id_equipo, id_usuario, id_tipo, marca, modelo, numero_serie, serie_interna, codigo_qr, descripcion) VALUES
(1, 1, 1, 'Apple', 'MacBook Pro 14 M1 Pro', 'C02G80XYZ99', 'AP-MAC-1001', 'LFX-EQ-0001-APPMACB-A89F', 'Laptop gris espacial con detalles de sobrecalentamiento intermitente.'),
(2, 1, 2, 'Samsung', 'Galaxy S23 Ultra', 'R5CT409988Z', 'SA-GAL-1002', 'LFX-EQ-0002-SAMGALA-F41C', 'Color verde, pantalla con fisura en esquina superior derecha.'),
(3, 2, 1, 'Dell', 'XPS 13 9310', '8XYZ123', 'DE-XPS-1003', 'LFX-EQ-0003-DELXPS1-3E2A', 'No detecta cargador original por puerto Type-C primario.')
ON CONFLICT (id_equipo) DO NOTHING;

-- 10. ÓRDENES DE SERVICIO
INSERT INTO public.servicios (
    id_service, id_cliente, id_taller, id_tecnico, id_direccion, id_equipo,
    problema_reportado, diagnostico_tecnico, costo_total, pagado, metodo_pago,
    modalidad, pin_seguridad, pin_verificado, codigo_qr, codigo_qr_recibo,
    garantia_dias, eta_estimada, checklist_recepcion, cotizacion_desglose, evidencias
) VALUES
(
    101, 1, 1, 1, 3, 1,
    'Sobrecalentamiento y apagados repentinos bajo carga de compilación',
    'Curva térmica degradada, pasta original seca y flex de ventilador secundario con resistencia anómala.',
    1450.00, true, 'Tarjeta', 'DOMICILIO', '4821', true,
    'LFX-ORD-0101-EQ0001-7F2B', 'LFX-REC-0101-49A1', 90, 'Hoy 18:30 hrs',
    '{"estado_fisico": "Buen estado general, rayón leve en tapa inferior", "incluye_funda": true, "acepto_terminos": true, "incluye_cargador": true, "respaldo_confirmado": true}'::jsonb,
    '[{"costo": 260.00, "tipo": "REFACCION", "concepto": "Pasta Térmica Arctic MX-6 Pro"}, {"costo": 1190.00, "tipo": "MANO_OBRA", "concepto": "Mantenimiento térmico profundo y reemplazo de pad disipador"}]'::jsonb,
    '[{"url": "https://images.unsplash.com/photo-1588508065123-287b28e013da?auto=format&fit=crop&w=800&q=80", "etapa": "CLIENTE", "caption": "Detalle previo de ventilas obstruidas"}, {"url": "https://images.unsplash.com/photo-1591799264318-7e6ef8ddb7ea?auto=format&fit=crop&w=800&q=80", "etapa": "DESPUES", "caption": "Prueba de estrés completada a 62°C estables"}]'::jsonb
),
(
    102, 1, 1, 1, 3, 2,
    'Cristal estrellado por caída. Touch responde intermitente.',
    'Requiere reemplazo de panel OLED completo con sensor digitalizador original.',
    2850.00, true, 'Tarjeta', 'TALLER', '1094', true,
    'LFX-ORD-0102-EQ0002-39E0', 'LFX-REC-0102-77D2', 90, 'Entregado y validado',
    '{"estado_fisico": "Golpe visible en bisel metálico lateral", "incluye_funda": false, "acepto_terminos": true, "incluye_cargador": false, "respaldo_confirmado": true}'::jsonb,
    '[{"costo": 2200.00, "tipo": "REFACCION", "concepto": "Módulo de pantalla Dynamic AMOLED 2X"}, {"costo": 650.00, "tipo": "MANO_OBRA", "concepto": "Instalación hermética con sello IP68"}]'::jsonb,
    '[]'::jsonb
)
ON CONFLICT (id_service) DO NOTHING;

-- 11. HISTORIAL DE ESTADOS
INSERT INTO public.historial_estados (id_servicio, estado, fecha_hora, ubicacion_gps_tecnico, nota) VALUES
(101, 'RECIBIDO', NOW() - INTERVAL '1 day', '17.9869,-92.9303', 'Equipo ingresado con checklist firmado por el cliente.'),
(101, 'DIAGNÓSTICO EN PROCESO', NOW() - INTERVAL '18 hours', '17.9895,-92.9475', 'Desensamble y verificación de lecturas térmicas en placa.'),
(101, 'COTIZACIÓN APROBADA', NOW() - INTERVAL '8 hours', '17.9895,-92.9475', 'El cliente autorizó el presupuesto de $1,450 MXN.'),
(101, 'REPARACIÓN EN PROCESO', NOW() - INTERVAL '3 hours', '17.9895,-92.9475', 'Aplicación de pasta MX-6 y limpieza ultrasónica.'),
(102, 'COMPLETADO', NOW() - INTERVAL '2 days', '17.9895,-92.9475', 'Reparación de pantalla entregada con PIN verificado y garantía activa.')
ON CONFLICT DO NOTHING;

-- 12. MENSAJES DE CHAT
INSERT INTO public.mensajes_chat (id_servicio, remitente_id, remitente_tipo, mensaje, tipo_mensaje) VALUES
(101, 1, 'CLIENTE', 'Hola Luis, ¿pudiste revisar si el ventilador requería cambio completo o solo mantenimiento?', 'TEXTO'),
(101, 1, 'TECNICO', '¡Hola Carlos! Afortunadamente el motor del ventilador está intacto; solo era fricción por polvo y pasta térmica seca. Quedará como nuevo hoy mismo.', 'TEXTO')
ON CONFLICT DO NOTHING;

-- 13. CAMPAÑAS Y ANUNCIOS DE TALLERES
INSERT INTO public.anuncios_taller (id_anuncio, id_taller, titulo, descripcion, etiqueta_promo, categoria, imagen_url, vigencia_hasta, activo, vistas, clics, solicitudes) VALUES
(1, 1, 'Mantenimiento Preventivo Gamer & Pro', 'Limpieza profunda, cambio de pasta térmica de alto rendimiento Arctic MX-6 y diagnóstico de temperaturas.', '25% OFF', 'Mantenimiento', 'https://images.unsplash.com/photo-1591799264318-7e6ef8ddb7ea?auto=format&fit=crop&w=900&q=80', NOW() + INTERVAL '30 days', true, 342, 68, 14),
(2, 1, 'Reemplazo de Baterías MacBook en 45 Minutos', 'Baterías certificadas Grado A con 6 meses de garantía directa en sucursal.', 'Garantía 180 Días', 'Baterías', 'https://images.unsplash.com/photo-1517336714731-489689fd1ca8?auto=format&fit=crop&w=900&q=80', NOW() + INTERVAL '15 days', true, 189, 41, 9)
ON CONFLICT (id_anuncio) DO NOTHING;

-- 14. CITAS CONFIRMADAS
INSERT INTO public.citas (id_cita, id_usuario, id_taller, modalidad, dispositivo, falla, fecha, hora, estimado_min, estimado_max, estado, codigo) VALUES
(1, 1, 1, 'DOMICILIO', 'MacBook Pro 14 M1', 'Sobrecalentamiento y apagados', CURRENT_DATE, '16:00', 1200.00, 1800.00, 'CONFIRMADA', 'CIT-LFX-101')
ON CONFLICT (id_cita) DO NOTHING;

-- Sincronizar secuencias
SELECT setval('public.admin_users_id_admin_seq', (SELECT MAX(id_admin) FROM public.admin_users));
SELECT setval('public.usuarios_id_usuario_seq', (SELECT MAX(id_usuario) FROM public.usuarios));
SELECT setval('public.direcciones_id_direccion_seq', (SELECT MAX(id_direccion) FROM public.direcciones));
SELECT setval('public.talleres_id_taller_seq', (SELECT MAX(id_taller) FROM public.talleres));
SELECT setval('public.tecnicos_id_tecnico_seq', (SELECT MAX(id_tecnico) FROM public.tecnicos));
SELECT setval('public.equipos_id_equipo_seq', (SELECT MAX(id_equipo) FROM public.equipos));
SELECT setval('public.servicios_id_service_seq', (SELECT MAX(id_service) FROM public.servicios));
SELECT setval('public.anuncios_taller_id_anuncio_seq', (SELECT MAX(id_anuncio) FROM public.anuncios_taller));
SELECT setval('public.refacciones_taller_id_refaccion_seq', (SELECT MAX(id_refaccion) FROM public.refacciones_taller));
SELECT setval('public.citas_id_cita_seq', (SELECT MAX(id_cita) FROM public.citas));
