# Auditoría Integral UI/UX, Producto, Accesibilidad y QA — Portal Técnico (`TECNICO · SUITE`)

**Proyecto:** LinkFix (`servicio-tecnico-app`)  
**Alcance:** Portal Técnico completo (`TECNICO · SUITE`) — Shell global, `/tecnico`, `/tecnico/mensajes`, `/tecnico/historial`, `/perfil` y overlays (`CommandPalette`, `NotificationHub`, modales y drawers).  
**Metodología:** Auditoría multidisciplinaria (Lead UI/UX Designer, Product Designer & UX Writer, Senior Frontend & Accessibility Architect, QA Visual & Funcional) en **modo solo auditoría** combinando análisis estático del código fuente e inspección real en navegador en **Desktop (`1440×900`)** y **Móvil (`390×844`)**, autenticado como `Luis Hernández Cruz` (`tecnico@linkfix.com`).

---

## Sección 1 — Diagnóstico Ejecutivo y Sistema de Diseño Global

### 1.1 Resumen de Salud del Portal Técnico

| Dimensión | Evaluación | Diagnóstico sintético |
| :--- | :---: | :--- |
| **Estabilidad Técnica (Consola / Red)** | 🟢 Alta | `0` errores de consola, `0` peticiones fallidas (`>= 400`) y `0px` de `overflow-x` a nivel página en las 4 rutas (Desktop y Móvil). |
| **Paridad de Producto (Cliente ↔ Técnico)** | 🔴 Crítica | El portal Cliente evolucionó a un flujo completo (modalidad, cita, fotos de daño, checklist, garantía `$0`, desglose de cotización, comparador Antes/Después), pero el Portal Técnico quedó anclado en una versión mínima y **no lee ni alimenta** esos datos. |
| **Seguridad y Persistencia Operativa** | 🔴 Crítica | La Server Action `actualizarEstado` no valida sesión/propiedad (IDOR), la verificación de PIN es estado efímero de React (se pierde al recargar), no hay confirmación antes de cerrar una orden y faltan `force-dynamic`. |
| **Arquitectura de Navegación y Flujos** | 🟠 Media-Baja | No existe `/tecnico/servicio/[id]` (enlaces desde chat y notificaciones caen genéricamente a `/tecnico`); `/tecnico/historial` y `/perfil` son pantallas estáticas de solo lectura; la ruta `/perfil` vive fuera de `/tecnico/*`. |
| **Accesibilidad (WCAG 2.1 AA) y Ergonomía Móvil** | 🟠 Media-Baja | 2 botones móviles sin nombre accesible (`button ""`), 1 anidación HTML inválida (`<a><button>`), salto de encabezados (`h1 → h3 → h2`) en `/tecnico` y casi todos los controles móviles de campo/chat por debajo de `44×44px`. |
| **UX Writing y Coherencia de Rol** | 🟠 Media | Múltiples textos visibles al técnico están redactados en perspectiva del cliente (`"Autorizaste el presupuesto..."`, `"Buscar #orden, equipo o especialista..."`, `"Por aprobar"`, empty state de chat) + errores de pluralización (`"1 entregas"`, `"1 Reseñas"`). |

### 1.2 Fortalezas Reales Verificadas
1. **Base visual sólida y consistente en Dark/Light Mode:** El uso de tokens semánticos (`bg-card`, `border-border`, `text-foreground`, `bg-primary`) mantiene contraste limpio al alternar tema en `/tecnico` sin parpadeos ni rupturas visuales.
2. **Estabilidad de red y responsividad macro sin desbordamientos:** Las 4 rutas devolvieron HTTP `200`, `0` errores en consola y `scrollWidth === innerWidth` tanto en `1440×900` como en `390×844`.
3. **Drawer móvil y modales con cierre por teclado (`Escape`):** El drawer de navegación móvil (`DashboardShell.tsx`), el modal de validación PIN (`TecnicoDashboardClient.tsx`), el drawer de `Ficha Técnica` (`MessagingWorkspaceClient.tsx`), `CommandPalette` y `NotificationHub` respetan `role="dialog"` y cierran correctamente con `Escape`.
4. **Feedback dual en PIN incorrecto:** Al ingresar `0000` en el modal de PIN de la Orden `#101`, se muestra error inline y alerta toast simultáneos.

### 1.3 Debilidades Estructurales y Deuda Técnica/Visual Global
1. **Asimetría severa respecto al Portal Cliente:** Mientras el cliente sube fotos de daño (`evidencias_cliente`), marca accesorios recibidos (`checklist_recepcion`), elige modalidad (`TALLER` / `DOMICILIO` / `ENVIO`), agenda cita (`cita_fecha`/`cita_hora`), solicita garantía `$0` (`es_garantia`) y visualiza un desglose de presupuesto (`cotizacion_desglose`) junto a un slider comparador 21st.dev `BeforeAfterCard`, **el técnico no ve ninguno de los datos de entrada ni tiene controles para subir fotos de diagnóstico/entrega ni desglosar refacciones vs. mano de obra**.
2. **Sistema de diseño con microtipografía y targets subdimensionados para trabajo en campo:**
   - Persisten tamaños sub-legibles (`text-[9px]`, `text-[9.5px]`, `text-[10px]`) en `MessagingWorkspaceClient.tsx` (líneas `278, 343, 367, 557, 673, 683, 736`), `ChatServicio.tsx:446` y `app/(dashboard)/perfil/page.tsx`.
   - Un técnico opera principalmente en móvil con una mano en taller o ruta; sin embargo, la mayoría de controles críticos en `390×844` miden entre `16px` y `40px` de alto (incumpliendo WCAG 2.5.5 / Apple HIG `44×44px`).
3. **Duplicación de UI y deuda React 19:**
   - `app/(dashboard)/perfil/page.tsx` (~250 líneas) duplica casi íntegramente el scorecard de `/cliente/tecnico/[id]` y `/admin/tecnicos/[id]` sin un componente compartido `TechnicianScorecard`.
   - `MessagingWorkspaceClient.tsx:143-145` invoca setters (`setTabFilter`, `setSelectedId`, `setMobileView`) sincrónicamente dentro de `useEffect`, violando las reglas de React 19 ESLint.
4. **Deuda de datos de demostración que oculta pruebas reales de flujo:**
   - En `lib/mock-data.ts`, las 3 órdenes asignadas al técnico (`#101`, `#104`, `#102`) comparten idéntica dirección `"Calle Reforma 450, Villahermosa, Frente al parque central"` y ninguna inicia en estado `REALIZANDO COTIZACIÓN`, dificultando validar el flujo de cotización y rutas GPS distintas.

### 1.4 Matriz de Verificación en Navegador (Desktop `1440×900` vs. Móvil `390×844`)

| Ruta | HTTP | Consola / Red | Overflow-X (D / M) | Anidación Inválida | Jerarquía Headings | Targets Móvil `<44px` (fuera de topbar) |
| :--- | :---: | :---: | :---: | :---: | :--- | :--- |
| `/tecnico` | 200 | 0 / 0 | 0px / 0px | 0 | ⚠️ `h1 → h3 → h2` | Tabs (`40px`), QR (`34px`), GPS/Llamar/PIN (`36px`), Chat (`40px`) |
| `/tecnico/mensajes` | 200 | 0 / 0 | 0px / 0px* | 🔴 `1` (`a > button`) | ✅ `h1 → h2` | Search (`36px`), Tabs (`28px`), Back (`28px`), Ficha sin label (`36×32px`), Chips (`23-26px`), Foto/Input/Enviar (`36px`) |
| `/tecnico/historial` | 200 | 0 / 0 | 0px / 0px | 0 | ✅ `h1` (+ `h2` móvil) | 0 controles en `<main>` (solo lectura) |
| `/perfil` | 200 | 0 / 0 | 0px / 0px | 0 | ✅ `h1 → h2 → h3` | `"Volver al tablero operativo"` (`176×16px`) |

*\*En `/tecnico/mensajes` móvil no hay overflow de página, pero la tira interna de chips `"Sugerencias"` desborda hasta `x+w=1089px` dentro de un contenedor con scrollbar visible.*

---

## Sección 2 — Auditoría Apartado por Apartado (7 Dimensiones)

### 2.1 Shell Global, Sidebar, `CommandPalette` y `NotificationHub` (Rol Técnico)
**Archivos:** `app/(dashboard)/layout.tsx`, `components/dashboard/DashboardShell.tsx`, `components/ui/command-palette.tsx`, `components/ui/NotificationHub.tsx`, `app/api/notificaciones/route.ts`.

1. **UX y Arquitectura de Información:**
   - **Sin badges en tiempo real para Técnico:** `app/(dashboard)/layout.tsx:22-47` calcula `pendingOrdersCount` para `ADMIN` y ambos (`pendingOrdersCount` + `unreadMessagesCount`) para `CLIENTE`, pero **omite por completo al `TECNICO`**. En `DashboardShell.tsx:87-99` tampoco se asigna `badge` a `Ruta de Servicios` ni a `Centro de Mensajes`, aunque el hilo `#101` tiene 5 mensajes y `NotificationHub` marca 2 alertas sin leer.
   - **Destinos rotos en `NotificationHub`:** `app/api/notificaciones/route.ts:50-51, 87` envía todas las notificaciones de órdenes genéricamente a `/tecnico` y redirige `"Reseña registrada (5★)"` a `/tecnico/historial`, una página que **no muestra reseñas ni calificaciones** (debería abrir `/perfil` / `/tecnico/perfil` o el expediente de la orden `#102`).
   - **Inconsistencia de ruta del perfil:** El ítem `Mi Perfil y Rating` apunta a `/perfil` (`DashboardShell.tsx:95`) en vez de `/tecnico/perfil`, rompiendo el árbol bajo `app/(dashboard)/tecnico/layout.tsx`.
2. **UI y Sistema de Diseño:**
   - El rótulo del sidebar y breadcrumb (`DashboardShell.tsx:239, 450`) imprime el enum crudo `TECNICO · SUITE` y `TECNICO` sin acento ortográfico (`TÉCNICO`), contrastando con el tono cuidado de `"Portal Cliente"`.
   - El indicador `"Sistema en línea"` del pie del sidebar (`DashboardShell.tsx:336-342`) es meramente decorativo; para un técnico sería infinitamente más valioso mostrar su **estado real de turno** (`Disponible / En ruta / Fuera de turno`).
3. **Estados de Interfaz y Edge Cases:**
   - `CommandPalette` para `TECNICO` solo expone 6 acciones estáticas de navegación/tema. No permite saltar a una orden específica por `#folio` ni ejecutar acciones rápidas (validar PIN, cambiar disponibilidad).
4. **Formularios y Microinteracciones:**
   - El botón `Salir` (`DashboardShell.tsx:503-510`) cierra sesión en 1 clic sin confirmación; en móvil, al quedar solo como icono de `36×36px` pegado a notificaciones, eleva el riesgo de cierre accidental en campo.
5. **Responsividad (Áreas Táctiles):**
   - En `390×844`, los 5 botones del topbar (`Abrir navegación`, `Buscar`, `Cambiar a modo oscuro`, `Notificaciones`, `Salir`) miden **`36×36px`** (`h-9`). Dentro del drawer móvil, el logo mide `137×33px`, `Cerrar menú` `40×40px` y el icono del globo `"Ir a la página pública de LinkFix"` (`DashboardShell.tsx:343-350`) mide apenas **`22×22px`**.
6. **Accesibilidad (WCAG 2.1 AA) y UX Writing:**
   - **Fallo WCAG 4.1.2 (Nivel A) verificado en vivo:** En `DashboardShell.tsx:503-510`, el botón `Salir` esconde el texto `<span className="hidden sm:inline">Salir</span>` en móvil y marca `<LogOut aria-hidden="true" />` **sin definir `aria-label="Cerrar sesión"`**, resultando en un botón con nombre accesible vacío (`button ""`).
   - **Perspectiva incorrecta en `NotificationHub`:** La alerta `"Orden #101 · COTIZACIÓN ACEPTADA"` muestra `"Autorizaste el presupuesto de $1,450.00 MXN. Luis Hernández iniciará la reparación."` al propio técnico Luis Hernández, en lugar de `"Carlos Méndez autorizó tu presupuesto de $1,450.00 MXN. Ya puedes iniciar la reparación."`.
7. **Oportunidades de Nivel Profesional:**
   - Incorporar en el header/sidebar del técnico un **switch interactivo de disponibilidad de turno** sincronizado con `tecnico.disponible`, badges numéricos vivos en `Ruta de Servicios` y `Centro de Mensajes`, y búsqueda directa por `#orden`/cliente dentro del `CommandPalette`.

---

### 2.2 Ruta de Servicios Asignados (`/tecnico`)
**Archivos:** `app/(dashboard)/tecnico/page.tsx`, `components/dashboard/TecnicoDashboardClient.tsx`.

1. **UX y Arquitectura de Información:**
   - **Desconexión crítica con la información que captura el Cliente:** `app/(dashboard)/tecnico/page.tsx:27-68` y `TecnicoDashboardClient.tsx:271-494` omiten por completo:
     - **Modalidad de servicio (`TALLER` / `DOMICILIO` / `ENVIO`):** Muestra `"Abrir ruta GPS"` y el paso `"Marcar en camino"` indiscriminadamente sin informar si el cliente lleva el equipo al taller o espera visita a domicilio.
     - **Cita agendada (`cita_fecha` / `cita_hora`):** El técnico no ve ventana horaria ni prioridad SLA.
     - **Fotos de daño del cliente (`evidencias_cliente`) y checklist de recepción (`checklist_recepcion`):** El técnico llega a diagnóstico a ciegas sin ver evidencia previa ni accesorios entregados (cargador, funda, caja).
     - **Reingreso por Garantía (`es_garantia`):** Si una orden entra por reclamo de garantía (`$0 MXN`), el técnico no recibe alerta visual ni sabe qué reparación previa falló.
   - **Cotizador incompleto frente al cliente:** En `REALIZANDO COTIZACIÓN` (`TecnicoDashboardClient.tsx:439-494`), el formulario solo pide un `<textarea>` de texto libre y un `<input type="number">` de costo único. No permite desglosar **Refacciones vs. Mano de obra**, definir **tiempo estimado (ETA)** ni adjuntar **fotografías de diagnóstico**. El backend termina inventando un split fijo `65%/35%` en `lib/mock-data.ts`.
   - **Sin captura de evidencia de entrega QA:** Al pulsar `"Finalizar servicio"` (`line 521-529`), el técnico no puede subir fotos del equipo reparado (`evidencias_entrega`), dejando inutilizado el slider comparador `BeforeAfterCard` del portal Cliente para órdenes nuevas.
   - **Sin búsqueda ni ordenamiento ni detalle dedicado:** Si el técnico acumula 15+ servicios, carece de buscador por folio/cliente/equipo y no existe vista `/tecnico/servicio/[id]` para consultar el expediente completo sin saturar la lista.
   - **Flujo rígido sin excepciones de campo:** No existe opción para reportar `Cliente ausente`, `Reagendar cita`, `Esperando refacción` ni `Equipo irreparable / Cancelar`, ni tampoco editar una cotización enviada si hubo error de captura en `ESPERANDO COTIZACIÓN`.
2. **UI y Sistema de Diseño:**
   - **Sin stepper visual de etapa:** Cada tarjeta solo muestra un badge estático sin indicar visualmente en qué paso de la cadena (`Asignado → En camino → Diagnóstico → Cotizado → Aprobado → Reparando → Finalizado`) se encuentra la orden.
   - **Icono de equipo hardcodeado:** `TecnicoDashboardClient.tsx:286` usa siempre `<Laptop />` incluso para `"Nintendo Switch OLED"` y `"Apple iPhone 14 Pro"`, en lugar de mapear por `tipo_equipo` como sí hace `MessagingWorkspaceClient.tsx`.
   - **KPIs básicos:** Solo cuenta totales (`Activas`, `Esperando autorización`, `Cerradas`); no muestra ingresos generados del mes, rating promedio ni alertas de órdenes listas para iniciar tras aprobación.
3. **Estados de Interfaz y Edge Cases:**
   - **Sin polling / sincronización en vivo:** A diferencia de `OrderLiveDetailClient` del cliente (polling cada 3.5s), `/tecnico` nunca refresca automáticamente; si el cliente aprueba la cotización, el técnico sigue viendo `"Esperando autorización del cliente..."` hasta recargar manualmente.
   - **Falta `export const dynamic = "force-dynamic";`** en `app/(dashboard)/tecnico/page.tsx`, exponiendo riesgo de render cacheado tras mutaciones.
   - **Persistencia rota del PIN (`TecnicoDashboardClient.tsx:126`):** `verifiedOrderIds` vive únicamente en `useState<number[]>([])`. Al recargar la página, el badge `"PIN verificado"` desaparece por completo aunque ya se haya validado.
   - **Empty state correcto:** La pestaña `Esperando cliente (0)` muestra un estado vacío limpio (`"Zona despejada"`), aunque sería útil incluir botón `"Ver todas las órdenes"`.
4. **Formularios y Microinteracciones (y Seguridad QA):**
   - **Vulnerabilidad IDOR en Server Action (`app/(dashboard)/tecnico/page.tsx:27-68`):** `actualizarEstado` recibe `id_servicio` desde `FormData` y muta directamente `mockStore.servicios` **sin revalidar la sesión ni comprobar que `servicio.id_tecnico === tecnicoActual.id_tecnico`** ni validar transiciones válidas de la máquina de estados.
   - **Sin feedback ni manejo de errores en transiciones (`TecnicoDashboardClient.tsx:409-541`):** El `<form action={actualizarEstado}>` no usa `useActionState` ni muestra toast de confirmación o error al avanzar estado.
   - **Acción irreversible en 1 clic (`Finalizar servicio`, líneas `521-529`):** Finaliza permanentemente una orden sin `ConfirmDialog` y sin validar si se verificó el PIN del cliente o se adjuntó evidencia QA de entrega.
   - **Colisión menor de toast:** En desktop, el toast inferior derecho (`PIN incorrecto`) se solapa parcialmente con el badge dev `N` de Next.js.
5. **Responsividad (Áreas Táctiles medidas en `390×844`):**
   - Todos los controles secundarios de las tarjetas quedan bajo `44px`:
     - Pestañas filtro: `40px` (`h-10`)
     - Enlace folio QR (`LFX-EQ-...`): `34px` (`min-h-[34px]`)
     - `Abrir ruta GPS`: `36px` (`min-h-[36px]`)
     - `Llamar (...)`: `36px` (`min-h-[36px]`)
     - `Validar PIN cliente`: `36px` (`min-h-[36px]`)
     - `Abrir chat` (`ChatDrawerToggle.tsx`): `40px` (`h-10`)
6. **Accesibilidad (WCAG 2.1 AA) y UX Writing:**
   - **Salto de jerarquía de encabezados verificado en DOM:** `h1` `"Ruta de Servicios Asignados"` → `h3` (`KpiMetricCard` para `"Órdenes activas"`, `"Esperando autorización"`, `"Servicios cerrados"`) → `h2` (marca/modelo de cada equipo). Se salta `h2` en la sección de métricas (WCAG 1.3.1 / 2.4.6).
   - **ARIA incompleto en `tablist` (`TecnicoDashboardClient.tsx:233-258`):** Los botones `role="tab"` carecen de `aria-controls` apuntando a un contenedor `role="tabpanel"`.
7. **Oportunidades de Nivel Profesional:**
   - Crear expediente dedicado `/tecnico/servicio/[id]` con tabs (`Resumen y Evidencia Cliente`, `Cotizador Desglosado`, `Checklist y Entrega QA`, `Chat`).
   - Añadir **plantillas rápidas de diagnóstico/refacciones** y carga drag-and-drop (`FileDropzone`) para fotos Antes/Después en el cotizador y en el cierre QA.
   - Añadir **stepper interactivo**, buscador instantáneo, filtro por modalidad (`Taller`/`Domicilio`) y sincronización automática.

---

### 2.3 Centro de Mensajes (`/tecnico/mensajes`)
**Archivos:** `app/(dashboard)/tecnico/mensajes/page.tsx`, `components/dashboard/MessagingWorkspaceClient.tsx`, `components/ChatServicio.tsx`, `app/api/chat/hilos/route.ts`.

1. **UX y Arquitectura de Información:**
   - **Callejón sin salida en enlaces de orden:** En `MessagingWorkspaceClient.tsx:242-243`, `orderDetailHref` para `TECNICO` apunta siempre a `"/tecnico"`. Por tanto, tanto el botón `"Orden #101"` (`line 753`) como `"Abrir vista completa de la orden"` (`line 457`) expulsan al técnico al listado general sin abrir ni resaltar la orden `#101`.
   - **Filtros de bandeja incompletos y mal nombrados para Técnico:** `MessagingWorkspaceClient.tsx:523-527` ofrece `Todas`, `Activas` y `Por aprobar`. Falta filtro `Sin leer` (aunque `#101` muestra contador `5`) y `Cerradas`; además `"Por aprobar"` refleja la tarea del cliente, no del técnico (debería ser `"Cotizadas"`).
   - **Badge de estado truncado en móvil:** En la cabecera móvil del inbox, el texto `"en curso"` se oculta y solo renderiza un críptico `● 2`.
2. **UI y Sistema de Diseño:**
   - **Recorte vertical en el compositor de mensajes (`ChatServicio.tsx:746-765`):** Con `rows={1}` y `min-h-[36px]`, el placeholder `"Escribe un mensaje o adjunta una foto..."` se parte en 2 líneas y queda recortado verticalmente (`"una foto..."`) con mini-flechas de scroll del `<textarea>` visibles en móvil.
   - **Barra de `"Sugerencias"` con scrollbar feo (`ChatServicio.tsx:657-685`):** El contenedor `overflow-x-auto` sin `hide-scrollbar` muestra flechas `< >` y barra de desplazamiento tanto en desktop como en móvil, cortando los chips a mitad del texto.
   - **Hint redundante en desktop (`ChatServicio.tsx:768-771`):** El texto `"↵ Enviar"` al lado del botón primario `"Enviar"` genera ruido visual innecesario.
   - **Truncamientos agresivos y microtipografía:** En desktop, el subtítulo de cabecera trunca el modelo (`"Titular del equipo · TechFix Villahermosa · Del..."`) y el placeholder de búsqueda se corta en `"especialista.."`. Se usan `text-[9px]` y `text-[9.5px]` en 7 elementos del workspace.
3. **Estados de Interfaz y Edge Cases:**
   - **Empty state con copia equivocada de rol (`MessagingWorkspaceClient.tsx:826`):** Cuando no hay hilo seleccionado, muestra al técnico: `"Revisa mensajes del especialista, aprueba presupuestos y consulta el QR único del equipo en un solo lugar."` (texto de cliente).
   - **Deuda React 19 (`MessagingWorkspaceClient.tsx:143-145`):** Llamadas síncronas a `setTabFilter`, `setSelectedId` y `setMobileView` dentro de `useEffect` al cambiar `initialOrderId`.
   - **Conteo ambiguo (`mensajesCount` vs. no leídos):** El badge numérico `5` en el hilo `#101` representa el total histórico de mensajes del hilo (`thread.mensajesCount`, línea `689`), no mensajes no leídos reales, induciendo a pensar que hay 5 mensajes pendientes.
4. **Formularios y Microinteracciones:**
   - Las sugerencias rápidas (`ChatServicio.tsx:678`) disparan envío inmediato en 1 clic (`handleEnviar(undefined, sug)`) sin rellenar primero el input ni permitir edición; en móvil con chips de `26px` de alto, el toque accidental envía mensajes no deseados al cliente.
5. **Responsividad (Áreas Táctiles medidas en `390×844`):**
   - Prácticamente todo el flujo móvil incumple `44×44px`:
     - Buscador del inbox: `335×36px`
     - Tabs `Todas` / `Activas` / `Por aprobar`: **`106×28px`** (`h-7`)
     - Botón `"Volver a la lista de conversaciones"`: **`28×28px`** (`p-1.5`)
     - Botón móvil de Ficha Técnica (sin texto ni `aria-label`): **`36×32px`** (`h-8`)
     - Botón `"Sugerencias"` y chips de respuesta rápida: **`23–26px`** de alto
     - Botón adjuntar foto (`36×36px`), `textarea` (`204×36px`), botón enviar (`46×36px`)
     - Botón cerrar drawer de Ficha (`36×36px`, `size-9`) y `"Abrir vista completa"` (`317×40px`)
6. **Accesibilidad (WCAG 2.1 AA) y UX Writing:**
   - **HTML inválido / Fallo WCAG 4.1.2 verificado en DOM (`nestedCount = 1`):** `MessagingWorkspaceClient.tsx:753-763` anida `<Button type="button">` dentro de `<Link href={orderDetailHref}>`. Debe usarse `<Button asChild><Link ...>` o estilizar el `<Link>` directamente.
   - **Botón sin nombre accesible en Móvil (WCAG 4.1.2 Nivel A):** `MessagingWorkspaceClient.tsx:765-774` oculta `<span className="hidden sm:inline">Ficha</span>` en móvil sin poner `aria-label="Abrir ficha técnica"` en el `<Button>` (a diferencia del botón desktop de línea `782` que sí tiene `aria-label`).
   - **Tabs sin semántica ARIA (`MessagingWorkspaceClient.tsx:521-567`):** El selector segmentado usa botones planos sin `role="tablist"`, `role="tab"` ni `aria-selected`.
   - **Copy con perspectiva invertida:** Placeholder `"Buscar #orden, equipo o especialista..."` (línea `515`), tab `"Por aprobar"` (línea `526`), empty state (línea `826`) y burbujas de sistema (`"Autorizaste el presupuesto..."` en vez de mensaje contextual por rol).
7. **Oportunidades de Nivel Profesional:**
   - Permitir acciones técnicas directamente desde el panel lateral `Ficha Técnica` del chat (ej. validar PIN, avanzar estado o abrir cotizador) y que al pulsar una respuesta rápida se inserte en el compositor (o muestre confirmación) en lugar de enviarse instantáneamente.

---

### 2.4 Mis Reparaciones Completadas (`/tecnico/historial`)
**Archivo:** `app/(dashboard)/tecnico/historial/page.tsx`.

1. **UX y Arquitectura de Información:**
   - **Pantalla 100% estática y sin valor analítico (`0` elementos interactivos en `<main>`):** No existe buscador, filtros por fecha/marca/estado, ordenamiento ni acciones por registro (ni abrir expediente, ni revisar chat histórico, ni descargar comprobante/certificado, ni abrir QR del activo).
   - **Sin métricas financieras ni de calidad:** Un técnico necesita consultar cuánto facturó/generó, cuál fue su calificación por servicio y sus tiempos de resolución. Hoy no muestra **costo total**, **comisión/ingreso** ni **rating recibido**.
   - **Falla mostrada errónea:** La columna titulada `"Falla resuelta"` (`historial/page.tsx:104, 134, 179`) imprime `s.problema_reportado` (el síntoma que reportó el cliente al inicio) en lugar de `s.diagnostico_tecnico` (la solución técnica ejecutada).
   - **Órdenes canceladas invisibles:** `historial/page.tsx:31-35` filtra estrictamente `FINALIZADO` y `COMPLETADO`, ocultando órdenes `CANCELADO` sin ofrecer pestaña o filtro para auditarlas.
2. **UI y Sistema de Diseño:**
   - Solo presenta un header simple con un badge de conteo y una tabla básica; desentona visualmente frente al nivel de detalle de `Pagos y Facturas` y `Equipos y Garantías` del portal Cliente.
   - Usa `text-[10px]` en etiquetas de tabla y tarjetas móviles (`lines 99-108, 177`).
3. **Estados de Interfaz y Edge Cases:**
   - Falta `export const dynamic = "force-dynamic";`.
   - No hay paginación ni filtro temporal: con 80+ reparaciones completadas, la tabla crecerá indefinidamente sin capacidad de filtrado ni exportación CSV.
   - El estado vacío (`lines 69-87`) está presente y bien resuelto visualmente, pero carece de CTA para volver a `"Ruta de Servicios"`.
4. **Formularios y Microinteracciones:**
   - Cero interacciones en toda la vista (ni hover con acción, ni drawer de detalle, ni exportación).
5. **Responsividad:**
   - La conversión de tabla (`hidden md:block`) a tarjetas móviles (`md:hidden`) funciona limpiamente con `0px` de overflow en `390×844`.
6. **Accesibilidad (WCAG 2.1 AA) y UX Writing:**
   - **Bug de concordancia gramatical verificado en vivo:** `historial/page.tsx:63` imprime `"{historial.length} entregas"` → `"1 entregas"` cuando hay 1 registro.
   - Iconos decorativos (`CheckCircle2`, `Laptop`, `Calendar`) sin `aria-hidden="true"` en varios bloques (`lines 62, 129, 138, 168`).
   - En desktop, la tabla tiene `<th>` sin atributo `scope="col"` ni `<caption>` (`sr-only`).
7. **Oportunidades de Nivel Profesional:**
   - Convertir en un **Historial Operativo y Liquidaciones** con: 3 KPIs (`Servicios cerrados`, `Facturación gestionada`, `Calificación promedio`), buscador + filtros (mes, estado `Finalizados`/`Cancelados`), columnas de `Diagnóstico aplicado`, `Monto` y `Rating del cliente` (resolviendo además el enlace desde `NotificationHub`), botón `Ver expediente / QR` por fila y botón `Exportar CSV`.

---

### 2.5 Mi Perfil y Rating (`/perfil`)
**Archivo:** `app/(dashboard)/perfil/page.tsx`.

1. **UX y Arquitectura de Información:**
   - **Ruta huérfana fuera de `/tecnico/*`:** Vive en `/perfil` en lugar de `/tecnico/perfil`, rompiendo el layout protegido `app/(dashboard)/tecnico/layout.tsx` y la coherencia de URLs frente a `/cliente/perfil`.
   - **Sin control de disponibilidad operativa (`tecnico.disponible`):** Aunque el modelo de datos y el panel Admin dependen de `disponible`, el técnico no tiene ningún interruptor para ponerse `"Disponible / En ruta"` o `"No disponible / En laboratorio"`.
   - **Perfil 100% de solo lectura (`1` único enlace en todo `<main>`):** A diferencia de `Mi Cuenta` en el portal Cliente, el técnico no puede actualizar teléfono, especialidades, foto/bio, ni cambiar contraseña.
   - **Reseñas pasivas:** Las barras de distribución `5★..1★` son estáticas (no filtran las reseñas al hacer clic) y el técnico no puede publicar una respuesta de agradecimiento o aclaración a los clientes.
2. **UI y Sistema de Diseño:**
   - **Navegación duplicada:** El enlace superior `"Volver al tablero operativo"` (`perfil/page.tsx:87-93`) duplica el sidebar persistente y el breadcrumb del topbar.
   - **Duplicación de código:** Replica ~240 líneas de scorecard de `/cliente/tecnico/[id]` y `/admin/tecnicos/[id]`, aumentando el riesgo de divergencia visual.
   - Microtipografía `text-[10px]` y barras de progreso delgadas (`h-1.5`).
3. **Estados de Interfaz y Edge Cases:**
   - Falta `export const dynamic = "force-dynamic";`.
   - Si el técnico tuviera 20+ reseñas, no existe búsqueda, ordenamiento ni filtro por calificación.
4. **Formularios y Microinteracciones:**
   - Inexistentes: no hay formularios de edición de perfil, seguridad/contraseña, preferencias de turno ni respuesta a reseñas.
5. **Responsividad:**
   - `0px` de overflow en `390×844` y buen apilamiento vertical, pero el enlace `"Volver al tablero operativo"` mide **`176.1×16px`** (altura táctil muy inferior a `44px`).
6. **Accesibilidad (WCAG 2.1 AA) y UX Writing:**
   - **Bug de concordancia gramatical verificado en vivo:** `perfil/page.tsx:161` imprime `"{totalResenas} Reseñas"` → `"1 Reseñas"` cuando hay una sola reseña.
   - Iconos decorativos (`ArrowLeft`, `Mail`, `Store`, `Laptop`, `Award`, `Star`, `Calendar`, `ShieldCheck`) carecen de `aria-hidden="true"`.
   - Las barras de distribución por estrellas (`lines 166-190`) carecen de texto alternativo accesible o `role="meter"` / `aria-label` describiendo el porcentaje.
7. **Oportunidades de Nivel Profesional:**
   - Migrar a `/tecnico/perfil` (con redirect desde `/perfil`), incorporar **Toggle de Disponibilidad en Tiempo Real**, tabs estructurados (`Resumen y Rating`, `Datos y Especialidades`, `Seguridad`), filtro interactivo por estrellas, capacidad de responder reseñas y componente compartido `TechnicianScorecard`.

---

## Sección 3 — Matriz Priorizada con IDs Únicos

| ID | Apartado | Hallazgo / Mejora | Rol (UI/UX/A11y/QA) | Severidad | Impacto vs. Esfuerzo |
| :--- | :--- | :--- | :--- | :---: | :--- |
| **TEC-QA-01** | `/tecnico` | Server Action `actualizarEstado` (`app/(dashboard)/tecnico/page.tsx:27-68`) no verifica sesión ni propiedad (`id_tecnico`) antes de mutar cualquier orden (IDOR) y carece de `force-dynamic`. | QA | 🔴 Crítica | Alto impacto / Bajo esfuerzo |
| **TEC-UX-01** | `/tecnico` | Asimetría crítica Cliente ↔ Técnico: tarjetas no muestran modalidad (`TALLER`/`DOMICILIO`/`ENVIO`), cita agendada, fotos de daño del cliente, checklist de recepción ni alerta de garantía `$0`. | UX | 🔴 Crítica | Alto impacto / Medio esfuerzo |
| **TEC-UX-02** | `/tecnico` | Cotizador (`TecnicoDashboardClient.tsx:439-494`) solo acepta texto + número único; no permite desglosar Refacciones vs. Mano de obra, definir ETA ni subir fotos de diagnóstico o entrega QA para alimentar `BeforeAfterCard`. | UX | 🔴 Crítica | Alto impacto / Medio-Alto esfuerzo |
| **TEC-QA-02** | `/tecnico` | Validación de PIN (`verifiedOrderIds` en `TecnicoDashboardClient.tsx:126`) es estado efímero de React: se pierde al recargar la página en vez de persistirse en `Servicio.pin_verificado`. | QA | 🔴 Crítica | Alto impacto / Bajo esfuerzo |
| **TEC-A11Y-01** | Shell Global | Botón `Salir` en topbar móvil (`DashboardShell.tsx:503-510`) oculta su texto y carece de `aria-label` → nombre accesible vacío (`button ""`, fallo WCAG 4.1.2 Nivel A). | A11y | 🔴 Crítica | Alto impacto / Muy bajo esfuerzo |
| **TEC-A11Y-02** | `/tecnico/mensajes` | Botón móvil de Ficha Técnica (`MessagingWorkspaceClient.tsx:765-774`) oculta `"Ficha"` y carece de `aria-label` → nombre accesible vacío (`button ""`, fallo WCAG 4.1.2 Nivel A). | A11y | 🔴 Crítica | Alto impacto / Muy bajo esfuerzo |
| **TEC-A11Y-03** | `/tecnico/mensajes` | Anidación HTML inválida verificada en DOM (`<a><button>Orden #101</button></a>` en `MessagingWorkspaceClient.tsx:753-763`). Reemplazar con `Button asChild`. | A11y / QA | 🔴 Crítica | Medio-Alto impacto / Muy bajo esfuerzo |
| **TEC-UX-03** | `/tecnico` & `/tecnico/mensajes` | No existe vista de detalle `/tecnico/servicio/[id]`: `"Orden #101"`, `"Abrir vista completa"` y notificaciones redirigen genéricamente a `/tecnico` sin enfocar la orden. | UX | 🟠 Alta | Alto impacto / Medio esfuerzo |
| **TEC-QA-03** | `/tecnico` | Transiciones de estado (`TecnicoDashboardClient.tsx:409-541`) carecen de `toast` de éxito/error, confirmación (`ConfirmDialog`) antes del cierre irreversible `Finalizar servicio` y manejo de excepciones (reagendar/ausente/cancelar). | QA / UX | 🟠 Alta | Alto impacto / Bajo-Medio esfuerzo |
| **TEC-UX-04** | `NotificationHub` & `/tecnico/mensajes` | Copy invertido con perspectiva de cliente visible al técnico (`"Autorizaste el presupuesto..."`, `"Buscar #orden, equipo o especialista..."`, `"Por aprobar"`, empty state de chat). | UX | 🟠 Alta | Alto impacto / Bajo esfuerzo |
| **TEC-QA-04** | `NotificationHub` & `/tecnico/historial` | Enlace `"Reseña registrada (5★)"` (`app/api/notificaciones/route.ts:87`) lleva a `/tecnico/historial`, donde no existe ninguna reseña ni calificación. | QA / UX | 🟠 Alta | Medio-Alto impacto / Muy bajo esfuerzo |
| **TEC-UX-05** | `/perfil` & Shell | Técnico no tiene toggle interactivo de disponibilidad (`tecnico.disponible`) ni edición de perfil/especialidades/contraseña; ruta `/perfil` vive fuera de `/tecnico/*`. | UX | 🟠 Alta | Alto impacto / Medio esfuerzo |
| **TEC-UX-06** | `/tecnico/historial` | Pantalla 100% estática (`0` controles): sin buscador, filtros, KPIs financieros, calificación del cliente, acciones por fila ni CSV; columna `"Falla resuelta"` muestra `problema_reportado` en vez de `diagnostico_tecnico`. | UX | 🟠 Alta | Alto impacto / Medio esfuerzo |
| **TEC-UX-07** | Shell Global | `app/(dashboard)/layout.tsx` y `DashboardShell.tsx` omiten badges numéricos vivos (órdenes activas / mensajes sin leer) en el sidebar del `TECNICO`. | UX / UI | 🟠 Alta | Medio-Alto impacto / Bajo esfuerzo |
| **TEC-UI-01** | `/tecnico/mensajes` | Compositor `ChatServicio.tsx:746-765` recorta verticalmente el placeholder en 2 líneas y la tira `"Sugerencias"` (`line 657-685`) muestra scrollbar/flechas `< >` + envío accidental en 1 toque. | UI / UX | 🟠 Alta | Alto impacto / Bajo esfuerzo |
| **TEC-A11Y-04** | Global Móvil (`390×844`) | Controles táctiles bajo `44×44px`: topbar (`36×36px`), globo drawer (`22×22px`), acciones de campo (`34–40px`), tabs/back/ficha/compositor de chat (`23–36px`) y `"Volver"` en `/perfil` (`16px`). | A11y / UI | 🟠 Alta | Alto impacto / Medio esfuerzo |
| **TEC-QA-05** | `/tecnico` | Sin polling automático en `/tecnico`: cuando el cliente aprueba una cotización en vivo, el técnico no ve el cambio hasta recargar manualmente el navegador. | QA / UX | 🟡 Media | Medio-Alto impacto / Bajo esfuerzo |
| **TEC-A11Y-05** | `/tecnico` | Salto de jerarquía de encabezados (`h1 → h3` en KPIs `→ h2` en tarjetas) y `tablist` (`TecnicoDashboardClient.tsx:233-258`) sin `aria-controls` / `role="tabpanel"`. | A11y | 🟡 Media | Medio impacto / Muy bajo esfuerzo |
| **TEC-UX-08** | `/tecnico` | Sin buscador de órdenes en `/tecnico`, sin stepper visual de progreso en tarjetas, sin edición de cotización en estado `ESPERANDO COTIZACIÓN`, e icono `<Laptop />` hardcodeado para teléfonos/consolas. | UX / UI | 🟡 Media | Medio-Alto impacto / Medio esfuerzo |
| **TEC-QA-06** | `/tecnico/mensajes` | `MessagingWorkspaceClient.tsx:143-145` invoca `setState` síncrono dentro de `useEffect` (violación React 19 ESLint) y el contador del hilo muestra total histórico (`mensajesCount`) en lugar de mensajes no leídos. | QA | 🟡 Media | Medio impacto / Bajo esfuerzo |
| **TEC-UI-02** | `/tecnico/mensajes` & `/perfil` | Microtipografía sub-legible `text-[9px]` / `text-[9.5px]` en 8 ubicaciones y truncamiento de cabecera de chat / badge móvil `● 2` sin etiqueta `"en curso"`. | UI | 🟡 Media | Medio impacto / Bajo esfuerzo |
| **TEC-UX-09** | `/tecnico/historial` & `/perfil` | Errores de pluralización verificados en vivo (`"1 entregas"`, `"1 Reseñas"`), falta tilde en `TECNICO · SUITE`, y enlace redundante `"Volver al tablero operativo"` en `/perfil`. | UX / UI | 🟢 Baja | Bajo-Medio impacto / Muy bajo esfuerzo |
| **TEC-QA-07** | `/perfil` & `lib/mock-data.ts` | Duplicación de ~240 líneas de scorecard en 3 vistas, iconos decorativos sin `aria-hidden="true"`, falta `force-dynamic` en historial/perfil, y direcciones repetidas + ausencia de orden en estado `REALIZANDO COTIZACIÓN` en datos demo. | QA / A11y | 🟢 Baja | Medio impacto / Bajo esfuerzo |
| **TEC-UX-10** | `CommandPalette` | Solo 6 comandos estáticos para Técnico; faltan búsqueda rápida por `#orden`/folio y comando directo para alternar disponibilidad de turno. | UX | 🟢 Baja | Medio impacto / Bajo esfuerzo |

---

## Sección 4 — Plan de Ejecución por Fases

### Fase 1 — Críticos de Seguridad, Accesibilidad Nivel A, Persistencia y Copy (Quick Wins de Alto Impacto)
**Objetivo:** Cerrar brechas de seguridad/datos, eliminar fallos WCAG Nivel A, corregir rutas muertas y alinear el lenguaje al rol Técnico.  
**IDs incluidos:** `TEC-QA-01`, `TEC-QA-02`, `TEC-A11Y-01`, `TEC-A11Y-02`, `TEC-A11Y-03`, `TEC-QA-03`, `TEC-QA-04`, `TEC-UX-04`, `TEC-UX-07`, `TEC-A11Y-05`, `TEC-UX-09`.
1. Blindar `actualizarEstado` en `app/(dashboard)/tecnico/page.tsx` validando `getServerSession`, pertenencia `servicio.id_tecnico === tecnico.id_tecnico` y transiciones permitidas; agregar `export const dynamic = "force-dynamic";` en `/tecnico`, `/tecnico/historial` y `/perfil`.
2. Persistir `pin_verificado: boolean` en `Servicio` (`lib/mock-data.ts` + endpoint `POST /api/servicios/[id]/pin`) para que `"PIN verificado"` sobreviva recargas.
3. Añadir `aria-label="Cerrar sesión"` al botón `Salir` (`DashboardShell.tsx`), `aria-label="Abrir ficha técnica"` al botón móvil de Ficha (`MessagingWorkspaceClient.tsx`), y sustituir `<Link><Button>` por `<Button asChild><Link>` (`MessagingWorkspaceClient.tsx:753`).
4. Corregir saltos de headings (`h1 → h2` en `KpiMetricCard` o sección KPI con `h2` sr-only + `h3`), vincular `aria-controls`/`tabpanel` en filtros de `/tecnico` y añadir `role="tablist"` en `/tecnico/mensajes`.
5. Reemplazar el `<form>` sin feedback de `/tecnico` por mutación controlada con `toast` (éxito/error) y `ConfirmDialog` obligatorio antes de `Finalizar servicio` (con advertencia si el PIN no está validado).
6. Redactar mensajes de sistema y notificaciones por perspectiva de rol (Cliente vs. Técnico), corregir `"Buscar #orden, equipo o cliente..."`, `"Cotizadas"`, empty state de chat, `"TÉCNICO · SUITE"`, `"1 entrega"` / `"1 Reseña"`, redirigir notificación de reseña a `/tecnico/perfil` (o mostrar rating en historial), y activar badges en tiempo real en el sidebar del Técnico.

### Fase 2 — Paridad Operativa Total con el Portal Cliente y Flujos de Campo Pro
**Objetivo:** Transformar el Portal Técnico en una suite operativa real que consuma todo lo que envía el cliente y alimente las evidencias del cliente.  
**IDs incluidos:** `TEC-UX-01`, `TEC-UX-02`, `TEC-UX-03`, `TEC-UX-05`, `TEC-UX-06`, `TEC-QA-05`, `TEC-UX-08`.
1. **Crear ruta dedicada `/tecnico/servicio/[id]`:** Expediente técnico completo enlazado desde `/tecnico`, `/tecnico/mensajes` (`Orden #...` y `Abrir vista completa`) y `NotificationHub`.
2. **Visibilidad completa del contexto de entrada del cliente:** Mostrar en tarjetas y expediente: badge de modalidad (`TALLER` / `DOMICILIO` / `ENVIO` — ocultando GPS/En camino cuando sea entrega en taller), fecha/hora de cita, galería de `evidencias_cliente`, `checklist_recepcion` interactivo y banner prioritario si `es_garantia === true` (`$0 MXN`).
3. **Cotizador Desglosado + Evidencia Antes/Después:** Reemplazar el formulario simple por un cotizador con partidas (`Refacciones` + `Mano de obra` + cálculo automático + `ETA` + plantillas rápidas), subida de fotos de diagnóstico (`evidencias_diagnostico` con `FileDropzone`) y modal/paso de cierre QA con carga de `evidencias_entrega` que alimente automáticamente el `BeforeAfterCard` del cliente; habilitar edición de cotización mientras esté en `ESPERANDO COTIZACIÓN` y flujo de excepciones (`Reagendar` / `Cliente ausente` / `Irreparable`).
4. **Sincronización en vivo y productividad en `/tecnico`:** Añadir polling ligero (5s) para detectar aprobaciones de cotización al instante, buscador instantáneo, stepper de progreso e iconos dinámicos por `tipo_equipo`.
5. **Rediseñar `/tecnico/historial` (`Mis Reparaciones`):** Incorporar 3 KPIs (cierres, facturación gestionada, rating promedio), buscador + filtros (`Finalizados` / `Cancelados`), columna `Diagnóstico aplicado` (`diagnostico_tecnico`), `Monto`, `Calificación recibida`, acceso al expediente/QR y exportación CSV.
6. **Migrar y potenciar `/tecnico/perfil` (con redirect desde `/perfil`):** Añadir **Toggle de Disponibilidad de Turno** (`tecnico.disponible`) accesible también desde el sidebar/header, pestañas para editar datos/especialidades, cambio de contraseña, filtro interactivo por estrellas y respuesta a reseñas.

### Fase 3 — Ergonomía Táctil Móvil (`44×44px`), Pulido Visual y Refactor Arquitectónico
**Objetivo:** Elevar la comodidad de uso con una mano en campo, pulir la mensajería y eliminar deuda técnica/visual.  
**IDs incluidos:** `TEC-UI-01`, `TEC-A11Y-04`, `TEC-QA-06`, `TEC-UI-02`, `TEC-QA-07`, `TEC-UX-10`.
1. **Estandarizar áreas táctiles `≥ 44×44px` en móvil (`<640px`):** Botones de topbar (`size-11 sm:size-9`), enlace público del drawer, botones de campo (`GPS`, `Llamar`, `PIN`, `QR`, `Chat`), tabs y cabecera/compositor de `/tecnico/mensajes`.
2. **Pulir `ChatServicio.tsx` y `MessagingWorkspaceClient.tsx`:** Arreglar altura/line-height del `textarea` sin recorte de placeholder, aplicar `hide-scrollbar` a `"Sugerencias"` y cambiar el toque en chips para insertar texto en el input (evitando envíos accidentales), retirar el redundante `"↵ Enviar"`, restaurar etiqueta `"en curso"` en móvil, eliminar `setState` síncrono en `useEffect` y diferenciar `mensajesCount` vs. `unreadCount`.
3. **Limpieza tipográfica y arquitectura compartida:** Elevar `text-[9px]`/`text-[9.5px]` a un mínimo de `text-[11px]` (`11px`), extraer `TechnicianScorecard` compartido con `aria-hidden="true"` en iconos decorativos y `role="meter"` en barras de rating, enriquecer `CommandPalette` con búsqueda de órdenes/toggle de turno y diversificar el seed de órdenes técnico (incluyendo una orden en `REALIZANDO COTIZACIÓN` y direcciones distintas).
