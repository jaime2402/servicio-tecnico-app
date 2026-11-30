import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { getFullServicios, getTicketsSoporte, mockStore } from "@/lib/mock-data";

export const dynamic = "force-dynamic";

function formatRelativeEs(date: Date): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));
  if (diffSec < 45) return "Hace unos segundos";
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `Hace ${mins} min`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `Hace ${hours} ${hours === 1 ? "hora" : "horas"}`;
  const days = Math.floor(hours / 24);
  return `Hace ${days} ${days === 1 ? "día" : "días"}`;
}

function adaptNotificationCopyForRole(text: string, role: string): string {
  if (role === "CLIENTE") return text;
  return text
    .replace(/^Autorizaste el presupuesto/i, "El cliente autorizó el presupuesto")
    .replace(/pendiente de tu autorización/gi, "pendiente de autorización del cliente")
    .replace(/diagnosticar tu equipo/gi, "diagnosticar el equipo")
    .replace(/en camino a tu ubicación/gi, "en camino a la ubicación del cliente");
}

export async function GET() {
  const session = await getServerSession(authOptions);
  const user = session?.user as { id?: string; role?: string } | undefined;
  if (!user?.id || !user?.role) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
  const role = user.role;
  const userId = parseInt(user.id, 10);

  const allServicios = getFullServicios();
  const scopedServicios =
    role === "ADMIN"
      ? allServicios
      : role === "TECNICO"
        ? allServicios.filter((s) => s.id_tecnico === userId)
        : role === "TALLER"
          ? allServicios.filter((s) => s.id_taller === userId)
          : allServicios.filter((s) => s.id_cliente === userId);

  const items: {
    id: string;
    title: string;
    description: string;
    time: string;
    timestamp: number;
    type: "new_order" | "tech_assigned" | "opinion" | "completed";
    href: string;
  }[] = [];

  // Alertas operativas propias de Taller y Admin
  if (role === "TALLER" || role === "ADMIN") {
    for (const sol of (mockStore.solicitudes_tecnicos || []).filter(
      (x) => x.estado === "PENDIENTE" && (role === "ADMIN" || x.id_taller === userId)
    )) {
      const tec = mockStore.tecnicos.find((t) => t.id_tecnico === sol.id_tecnico);
      items.push({
        id: `join-${sol.id_solicitud}`,
        title: "Solicitud de ingreso de técnico",
        description: `${tec ? `${tec.nom_1} ${tec.apellido_1}` : "Un especialista"} espera aprobación para unirse a la sucursal.`,
        time: formatRelativeEs(sol.creada_en),
        timestamp: sol.creada_en.getTime(),
        type: "tech_assigned",
        href: role === "ADMIN" ? "/admin/tecnicos" : "/taller/tecnicos",
      });
    }
  }
  if (role === "TALLER") {
    for (const sr of (mockStore.solicitudes_refacciones || []).filter(
      (x) => x.id_taller === userId && x.estado === "PENDIENTE"
    )) {
      items.push({
        id: `part-${sr.id_solicitud_ref}`,
        title: `Pedido de refacción · ${sr.cantidad} pz`,
        description: `${sr.nombre_pieza}${sr.id_servicio ? ` para Orden #${sr.id_servicio}` : ""}.`,
        time: formatRelativeEs(sr.creada_en),
        timestamp: sr.creada_en.getTime(),
        type: "new_order",
        href: "/taller/inventario",
      });
    }
  }

  // Tickets de Mesa de Ayuda / Soporte HQ
  const allTickets = getTicketsSoporte();
  const scopedTickets =
    role === "ADMIN"
      ? allTickets.filter((t) => t.estado !== "RESUELTO")
      : allTickets.filter(
          (t) =>
            t.creador_role === role &&
            t.creador_id === userId &&
            t.estado !== "RESUELTO"
        );

  for (const tk of scopedTickets.slice(0, 3)) {
    const lastPublic = [...tk.mensajes]
      .reverse()
      .find((m) => !m.nota_interna && m.remitente_role !== "SISTEMA");
    items.push({
      id: `sup-${tk.id_ticket}-${tk.mensajes.length}`,
      title: `Soporte ${tk.folio} · ${tk.estado.replace(/_/g, " ")}`,
      description:
        role === "ADMIN"
          ? `[${tk.creador_role}] ${tk.creador_nombre}: ${tk.asunto}`
          : lastPublic?.remitente_role === "ADMIN"
            ? `Soporte HQ respondió: "${lastPublic.mensaje}"`
            : tk.asunto,
      time: formatRelativeEs(new Date(tk.actualizado_en)),
      timestamp: new Date(tk.actualizado_en).getTime(),
      type: tk.prioridad === "URGENTE" ? "new_order" : "opinion",
      href:
        role === "ADMIN"
          ? "/admin/mensajes"
          : role === "TALLER"
            ? "/taller/soporte"
            : role === "TECNICO"
              ? "/tecnico/soporte"
              : "/cliente/soporte",
    });
  }

  for (const s of scopedServicios) {
    const href =
      role === "ADMIN"
        ? "/admin"
        : role === "TALLER"
          ? "/taller"
          : role === "TECNICO"
            ? `/tecnico/servicio/${s.id_service}`
            : `/cliente/servicio/${s.id_service}`;

    for (const h of s.historial_estados.slice(0, 2)) {
      const st = h.estado.toUpperCase();
      const type =
        st === "FINALIZADO" || st === "COMPLETADO"
          ? "completed"
          : st === "TÉCNICO ASIGNADO" || st === "EN CAMINO" || st === "REPARANDO"
            ? "tech_assigned"
            : "new_order";

      items.push({
        id: `hist-${h.id_historial}`,
        title: `Orden #${s.id_service} · ${h.estado}`,
        description: adaptNotificationCopyForRole(
          h.detalle || `${s.equipos.marca} ${s.equipos.modelo} actualizó su estado.`,
          role
        ),
        time: formatRelativeEs(h.fecha_hora),
        timestamp: h.fecha_hora.getTime(),
        type,
        href,
      });
    }
  }

  for (const r of mockStore.resenas.slice(-3)) {
    const srv = scopedServicios.find((s) => s.id_service === r.id_servicio);
    if (srv) {
      items.push({
        id: `rev-${r.id_rese_a}`,
        title: `Reseña registrada (${r.estrellas}★)`,
        description: `Orden #${srv.id_service} (${srv.equipos.marca} ${srv.equipos.modelo}): "${r.comentario}"`,
        time: formatRelativeEs(r.fecha_publicacion),
        timestamp: r.fecha_publicacion.getTime(),
        type: "opinion",
        href:
          role === "CLIENTE"
            ? `/cliente/servicio/${srv.id_service}`
            : role === "TECNICO"
              ? "/tecnico/perfil"
              : role === "TALLER"
                ? "/taller/clientes"
                : "/admin/auditoria",
      });
    }
  }

  items.sort((a, b) => b.timestamp - a.timestamp);

  return NextResponse.json(
    { notifications: items.slice(0, 8) },
    { headers: { "Cache-Control": "no-store" } }
  );
}
