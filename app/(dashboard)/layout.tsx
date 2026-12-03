import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import {
  getConfigPlataforma,
  getFullServicios,
  getFullTalleres,
  getPublicAnunciosForClientes,
  getRefaccionesByTaller,
  getTicketsSoporte,
  mockStore,
} from "@/lib/mock-data";
import { syncStoreWithSupabase } from "@/lib/supabase-sync";
import DashboardShell from "@/components/dashboard/DashboardShell";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Sincronizar estado en tiempo real con Supabase
  await syncStoreWithSupabase();

  const session = await getServerSession(authOptions);

  if (!session) {
    redirect("/login");
  }

  const sessionUser = session.user as { id?: string; role?: string; name?: string; email?: string };
  const userRole = sessionUser?.role || "CLIENTE";
  const userEmail = sessionUser?.email || "";
  const userId = sessionUser?.id ? parseInt(sessionUser.id, 10) : 0;

  let userName = sessionUser?.name || "Usuario";
  if (userRole === "CLIENTE" && userId > 0) {
    const u = mockStore.usuarios.find((x) => x.id_usuario === userId);
    if (u) {
      userName = [u.nom_1, u.nom_2, u.apellido_1, u.apellido_2].filter(Boolean).join(" ");
    }
  } else if (userRole === "TECNICO" && userId > 0) {
    getFullTalleres();
    const t = mockStore.tecnicos.find((x) => x.id_tecnico === userId);
    if (t) {
      userName = [t.nom_1, t.nom_2, t.apellido_1, t.apellido_2].filter(Boolean).join(" ");
    }
  } else if (userRole === "TALLER" && userId > 0) {
    getFullTalleres();
    const tal = mockStore.talleres.find((x) => x.id_taller === userId);
    if (tal) userName = tal.razon_social;
  }

  let pendingOrdersCount: number | undefined;
  let unreadMessagesCount: number | undefined;
  let activeAdsCount: number | undefined;
  let pendingTechRequestsCount: number | undefined;
  let techWorkshopName: string | null = null;
  let techIsLinked = true;
  let techAgendaCount: number | undefined;
  let techLowStockCount: number | undefined;
  let tallerPlanLabel: string | null = null;
  let tallerVisibilidadActiva = false;
  let openSupportCount: number | undefined;

  const allSupportTickets = getTicketsSoporte();
  if (userRole === "ADMIN") {
    const abiertas = allSupportTickets.filter((t) => t.estado !== "RESUELTO").length;
    openSupportCount = abiertas > 0 ? abiertas : undefined;
  } else if (userId > 0) {
    const pendientesUsuario = allSupportTickets.filter(
      (t) =>
        t.creador_role === userRole &&
        t.creador_id === userId &&
        t.estado !== "RESUELTO"
    ).length;
    openSupportCount = pendientesUsuario > 0 ? pendientesUsuario : undefined;
  }

  if (userRole === "ADMIN") {
    getFullTalleres();
    pendingOrdersCount =
      getFullServicios().filter((s) => {
        if (s.id_tecnico) return false;
        const st = (s.historial_estados[0]?.estado || "RECIBIDO").toUpperCase();
        return st !== "FINALIZADO" && st !== "COMPLETADO" && st !== "CANCELADO";
      }).length || undefined;
    const globalSolicitudesPendientes = (mockStore.solicitudes_tecnicos || []).filter(
      (s) => s.estado === "PENDIENTE"
    ).length;
    pendingTechRequestsCount =
      globalSolicitudesPendientes > 0 ? globalSolicitudesPendientes : undefined;
    const adsLive = getPublicAnunciosForClientes().length;
    activeAdsCount = adsLive > 0 ? adsLive : undefined;
    const stockAlerts = (mockStore.refacciones_taller || []).filter(
      (r) => r.stock <= r.stock_minimo
    ).length;
    const warranties = mockStore.servicios.filter((s) => s.es_garantia).length;
    const auditAlerts = stockAlerts + warranties;
    techLowStockCount = auditAlerts > 0 ? auditAlerts : undefined;
    const allServiceIds = new Set(mockStore.servicios.map((s) => s.id_service));
    const hilosPendientesAdmin = Array.from(allServiceIds).filter((sid) => {
      const msgs = mockStore.mensajes_chat
        .filter((m) => m.id_servicio === sid && m.remitente_tipo !== "SISTEMA")
        .sort((a, b) => b.fecha_envio.getTime() - a.fecha_envio.getTime());
      return msgs[0]?.remitente_tipo === "CLIENTE";
    }).length;
    unreadMessagesCount = hilosPendientesAdmin > 0 ? hilosPendientesAdmin : undefined;
  } else if (userRole === "TALLER" && userId > 0) {
    const tallerInfo = getFullTalleres().find((t) => t.id_taller === userId);
    tallerPlanLabel = tallerInfo?.plan_suscripcion || "FREE";
    tallerVisibilidadActiva = Boolean(tallerInfo?.visibilidad_activa);
    activeAdsCount =
      tallerInfo && tallerInfo.anuncios_activos_count > 0
        ? tallerInfo.anuncios_activos_count
        : undefined;

    const serviciosTaller = getFullServicios().filter((s) => s.id_taller === userId);
    const activasTaller = serviciosTaller.filter((s) => {
      const st = (s.historial_estados[0]?.estado || "RECIBIDO").toUpperCase();
      return st !== "CANCELADO" && st !== "FINALIZADO" && st !== "COMPLETADO";
    });
    const ordenesSinTecnico = activasTaller.filter((s) => !s.id_tecnico).length;
    pendingOrdersCount = ordenesSinTecnico > 0 ? ordenesSinTecnico : undefined;

    const linkedCitaCodesTaller = new Set(
      serviciosTaller.map((s) => s.codigo_cita).filter(Boolean) as string[]
    );
    const citasTaller = mockStore.citas.filter(
      (c) =>
        c.id_taller === userId &&
        c.estado === "CONFIRMADA" &&
        !linkedCitaCodesTaller.has(c.codigo)
    ).length;
    const agendaTallerTotal = activasTaller.length + citasTaller;
    techAgendaCount = agendaTallerTotal > 0 ? agendaTallerTotal : undefined;

    const lowStockTaller = getRefaccionesByTaller(userId).filter(
      (r) => r.stock <= r.stock_minimo
    ).length;
    const partReqsTaller = (mockStore.solicitudes_refacciones || []).filter(
      (sr) => sr.id_taller === userId && sr.estado !== "RECIBIDA"
    ).length;
    const invAlerts = lowStockTaller + partReqsTaller;
    techLowStockCount = invAlerts > 0 ? invAlerts : undefined;

    const solicitudesPendientes = (mockStore.solicitudes_tecnicos || []).filter(
      (s) => s.id_taller === userId && s.estado === "PENDIENTE"
    ).length;
    pendingTechRequestsCount = solicitudesPendientes > 0 ? solicitudesPendientes : undefined;
  } else if (userRole === "CLIENTE" && userId > 0) {
    const misServicios = getFullServicios().filter((s) => s.id_cliente === userId);
    const accionesPendientes = misServicios.filter((s) => {
      const st = (s.historial_estados[0]?.estado || "RECIBIDO").toUpperCase();
      return (
        st === "ESPERANDO COTIZACIÓN" ||
        (Number(s.costo_total || 0) > 0 && !s.pagado && st !== "CANCELADO")
      );
    }).length;
    pendingOrdersCount = accionesPendientes > 0 ? accionesPendientes : undefined;

    const myServiceIds = new Set(misServicios.map((s) => s.id_service));
    const hilosConRespuestaTecnica = Array.from(myServiceIds).filter((sid) => {
      const msgs = mockStore.mensajes_chat
        .filter((m) => m.id_servicio === sid && m.remitente_tipo !== "SISTEMA")
        .sort((a, b) => b.fecha_envio.getTime() - a.fecha_envio.getTime());
      return msgs[0]?.remitente_tipo === "TECNICO";
    }).length;
    unreadMessagesCount = hilosConRespuestaTecnica > 0 ? hilosConRespuestaTecnica : undefined;

    const publicAds = getPublicAnunciosForClientes().length;
    activeAdsCount = publicAds > 0 ? publicAds : undefined;
  } else if (userRole === "TECNICO" && userId > 0) {
    getFullTalleres();
    const tec = mockStore.tecnicos.find((t) => t.id_tecnico === userId);
    const taller = tec?.id_taller
      ? mockStore.talleres.find((tal) => tal.id_taller === tec.id_taller) || null
      : null;

    techIsLinked = Boolean(taller);
    techWorkshopName = taller?.razon_social ?? null;

    const misSolicitudesPendientes = (mockStore.solicitudes_tecnicos || []).filter(
      (s) => s.id_tecnico === userId && s.estado === "PENDIENTE"
    ).length;
    pendingTechRequestsCount =
      misSolicitudesPendientes > 0 ? misSolicitudesPendientes : undefined;

    if (taller) {
      const allFull = getFullServicios();
      const misServicios = allFull.filter((s) => s.id_tecnico === userId);
      const ordenesActivas = misServicios.filter((s) => {
        const st = (s.historial_estados[0]?.estado || "TÉCNICO ASIGNADO").toUpperCase();
        return st !== "FINALIZADO" && st !== "COMPLETADO" && st !== "CANCELADO";
      });
      pendingOrdersCount =
        ordenesActivas.length > 0 ? ordenesActivas.length : undefined;

      const linkedCitaCodesTec = new Set(
        allFull
          .filter((s) => s.id_taller === taller.id_taller && s.codigo_cita)
          .map((s) => s.codigo_cita as string)
      );
      const citasSucursal = mockStore.citas.filter(
        (c) =>
          c.id_taller === taller.id_taller &&
          c.estado === "CONFIRMADA" &&
          !linkedCitaCodesTec.has(c.codigo)
      ).length;
      const agendaTotal = ordenesActivas.length + citasSucursal;
      techAgendaCount = agendaTotal > 0 ? agendaTotal : undefined;

      const lowStock = getRefaccionesByTaller(taller.id_taller).filter(
        (r) => r.stock <= r.stock_minimo
      ).length;
      techLowStockCount = lowStock > 0 ? lowStock : undefined;

      const myServiceIds = new Set(misServicios.map((s) => s.id_service));
      const hilosConMensajeCliente = Array.from(myServiceIds).filter((sid) => {
        const msgs = mockStore.mensajes_chat
          .filter((m) => m.id_servicio === sid && m.remitente_tipo !== "SISTEMA")
          .sort((a, b) => b.fecha_envio.getTime() - a.fecha_envio.getTime());
        return msgs[0]?.remitente_tipo === "CLIENTE" || msgs[0]?.remitente_tipo === "ADMIN";
      }).length;
      unreadMessagesCount = hilosConMensajeCliente > 0 ? hilosConMensajeCliente : undefined;
    }
  }

  let tallerKybBanner: { estado: "PENDIENTE" | "RECHAZADO"; motivo?: string | null } | null = null;
  if (userRole === "TALLER" && userId > 0) {
    const tRaw = mockStore.talleres.find((t) => t.id_taller === userId);
    if (tRaw && !tRaw.documentos_validos) {
      tallerKybBanner = {
        estado: tRaw.kyb_expediente?.estado === "RECHAZADO" ? "RECHAZADO" : "PENDIENTE",
        motivo: tRaw.kyb_expediente?.motivo_rechazo || null,
      };
    }
  }

  return (
    <DashboardShell
      userRole={userRole}
      userName={userName}
      userEmail={userEmail}
      pendingOrdersCount={pendingOrdersCount}
      unreadMessagesCount={unreadMessagesCount}
      activeAdsCount={activeAdsCount}
      pendingTechRequestsCount={pendingTechRequestsCount}
      techWorkshopName={techWorkshopName}
      techIsLinked={techIsLinked}
      techAgendaCount={techAgendaCount}
      techLowStockCount={techLowStockCount}
      tallerPlanLabel={tallerPlanLabel}
      tallerVisibilidadActiva={tallerVisibilidadActiva}
      openSupportCount={openSupportCount}
      globalNotice={getConfigPlataforma().aviso_global || null}
    >
      {tallerKybBanner && (
        <div
          className={
            tallerKybBanner.estado === "RECHAZADO"
              ? "mb-5 rounded-2xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-xs text-destructive"
              : "mb-5 rounded-2xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-xs text-amber-800 dark:text-amber-300"
          }
        >
          <p className="font-bold">
            {tallerKybBanner.estado === "RECHAZADO"
              ? "Solicitud KYB denegada por LinkFix HQ"
              : "Verificación KYB en revisión por LinkFix HQ"}
          </p>
          <p className="mt-0.5 opacity-90">
            {tallerKybBanner.estado === "RECHAZADO"
              ? `Motivo: ${tallerKybBanner.motivo || "Documentación rechazada."} Contáctanos en Soporte HQ para reenviar tus documentos.`
              : "Tu sucursal aún no aparece en el mapa de clientes ni recibe órdenes hasta que un administrador valide tu constancia del SAT, INE, domicilio y fachada."}
          </p>
        </div>
      )}
      {children}
    </DashboardShell>
  );
}
