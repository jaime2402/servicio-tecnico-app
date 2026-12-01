import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import {
  getFullServicios,
  getFullTalleres,
  getNextId,
  getTicketsSoporte,
  mockStore,
  type EstadoTicket,
  type PrioridadTicket,
  type RolCreadorTicket,
  type TicketSoporte,
} from "@/lib/mock-data";
import { getServiceSupabase } from "@/lib/supabase";
import { invalidateSyncCache, syncStoreWithSupabase } from "@/lib/supabase-sync";

export const dynamic = "force-dynamic";

function toDbTicketEstado(estado: EstadoTicket): "ABIERTO" | "EN_PROCESO" | "RESUELTO" {
  if (estado === "ABIERTO" || estado === "RESUELTO") return estado;
  return "EN_PROCESO";
}

function serializeMessagesForDb(mensajes: TicketSoporte["mensajes"]) {
  return mensajes.map((m) => ({
    id_mensaje: m.id_mensaje,
    remitente_role: m.remitente_role,
    remitente_nombre: m.remitente_nombre,
    mensaje: m.mensaje,
    nota_interna: Boolean(m.nota_interna),
    fecha_envio: new Date(m.fecha_envio).toISOString(),
  }));
}

type SessionUser = { id?: string; role?: string; name?: string; email?: string };

const VALID_PRIORITIES: PrioridadTicket[] = ["BAJA", "MEDIA", "ALTA", "URGENTE"];
const VALID_STATUSES: EstadoTicket[] = [
  "ABIERTO",
  "EN_REVISION",
  "ESPERANDO_USUARIO",
  "RESUELTO",
];

function serializeTicket(t: TicketSoporte, isAdmin: boolean) {
  return {
    id_ticket: t.id_ticket,
    folio: t.folio,
    creador_role: t.creador_role,
    creador_id: t.creador_id,
    creador_nombre: t.creador_nombre,
    creador_email: t.creador_email,
    sucursal_nombre: t.sucursal_nombre || null,
    id_servicio: t.id_servicio ?? null,
    categoria: t.categoria,
    prioridad: t.prioridad,
    estado: t.estado,
    asunto: t.asunto,
    creado_en: new Date(t.creado_en).toISOString(),
    actualizado_en: new Date(t.actualizado_en).toISOString(),
    mensajes: t.mensajes
      .filter((m) => isAdmin || !m.nota_interna)
      .map((m) => ({
        id_mensaje: m.id_mensaje,
        remitente_role: m.remitente_role,
        remitente_nombre: m.remitente_nombre,
        mensaje: m.mensaje,
        nota_interna: Boolean(m.nota_interna),
        fecha_envio: new Date(m.fecha_envio).toISOString(),
      })),
  };
}

function resolveUserProfile(user: SessionUser) {
  const uid = parseInt(user.id || "0", 10);
  const role = user.role || "CLIENTE";

  if (role === "CLIENTE") {
    const u = mockStore.usuarios.find((x) => x.id_usuario === uid);
    return {
      nombre: u
        ? [u.nom_1, u.nom_2, u.apellido_1, u.apellido_2].filter(Boolean).join(" ")
        : user.name || "Cliente",
      email: u?.email || user.email || "",
      sucursal: null as string | null,
    };
  }
  if (role === "TECNICO") {
    const t = mockStore.tecnicos.find((x) => x.id_tecnico === uid);
    const tal = t?.id_taller
      ? mockStore.talleres.find((x) => x.id_taller === t.id_taller)
      : null;
    return {
      nombre: t
        ? [t.nom_1, t.nom_2, t.apellido_1, t.apellido_2].filter(Boolean).join(" ")
        : user.name || "Especialista",
      email: t?.email || user.email || "",
      sucursal: tal?.razon_social || "En espera de vinculación",
    };
  }
  if (role === "TALLER") {
    const tal = mockStore.talleres.find((x) => x.id_taller === uid);
    return {
      nombre: tal?.razon_social || user.name || "Taller",
      email: tal?.email_dueno || user.email || "",
      sucursal: tal?.razon_social || null,
    };
  }
  const adm = mockStore.admins.find(
    (a) => a.email.toLowerCase() === (user.email || "").toLowerCase()
  );
  return {
    nombre: adm?.nombre || user.name || "Soporte LinkFix HQ",
    email: adm?.email || user.email || "",
    sucursal: "LinkFix HQ",
  };
}

export async function GET() {
  await syncStoreWithSupabase();
  getFullTalleres();
  const session = await getServerSession(authOptions);
  const user = session?.user as SessionUser | undefined;
  if (!user?.id || !user.role) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const uid = parseInt(user.id, 10);
  const isAdmin = user.role === "ADMIN";
  const allTickets = getTicketsSoporte();

  const scoped = isAdmin
    ? allTickets
    : allTickets.filter(
        (t) => t.creador_role === user.role && t.creador_id === uid
      );

  const sorted = [...scoped]
    .sort(
      (a, b) =>
        new Date(b.actualizado_en).getTime() - new Date(a.actualizado_en).getTime()
    )
    .map((t) => serializeTicket(t, isAdmin));

  const allServices = getFullServicios();
  const ordenesDisponibles = isAdmin
    ? []
    : allServices
        .filter((s) => {
          if (user.role === "CLIENTE") return s.id_cliente === uid;
          if (user.role === "TECNICO") return s.id_tecnico === uid;
          if (user.role === "TALLER") return s.id_taller === uid;
          return false;
        })
        .slice(0, 15)
        .map((s) => ({
          id_service: s.id_service,
          label: `#${s.id_service} · ${s.equipos.marca} ${s.equipos.modelo} (${s.historial_estados[0]?.estado || "RECIBIDO"})`,
        }));

  return NextResponse.json(
    { tickets: sorted, ordenesDisponibles },
    { headers: { "Cache-Control": "no-store" } }
  );
}

export async function POST(request: Request) {
  try {
    await syncStoreWithSupabase();
    getFullTalleres();
    const session = await getServerSession(authOptions);
    const user = session?.user as SessionUser | undefined;
    if (!user?.id || !user.role) {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }

    if (!["CLIENTE", "TECNICO", "TALLER"].includes(user.role)) {
      return NextResponse.json(
        { error: "Los tickets se crean desde cuentas de Cliente, Técnico o Taller." },
        { status: 400 }
      );
    }

    const body = await request.json();
    const asunto = String(body.asunto || "").trim();
    const categoria = String(body.categoria || "Consulta general").trim();
    const mensaje = String(body.mensaje || "").trim();
    const prioridadRaw = String(body.prioridad || "MEDIA").toUpperCase();
    const prioridad: PrioridadTicket = VALID_PRIORITIES.includes(
      prioridadRaw as PrioridadTicket
    )
      ? (prioridadRaw as PrioridadTicket)
      : "MEDIA";
    const idServicio = body.id_servicio
      ? parseInt(String(body.id_servicio), 10)
      : null;

    if (asunto.length < 5 || mensaje.length < 10) {
      return NextResponse.json(
        {
          error:
            "Describe un asunto claro (mín. 5 caracteres) y el detalle de tu caso (mín. 10 caracteres).",
        },
        { status: 400 }
      );
    }

    const tickets = getTicketsSoporte();
    const nextId = getNextId(tickets, (t) => t.id_ticket);
    const folio = `SUP-${1000 + nextId}`;
    const uid = parseInt(user.id, 10);
    const profile = resolveUserProfile(user);
    const now = new Date();

    let sucursalNombre = profile.sucursal;
    if (!sucursalNombre && idServicio && !isNaN(idServicio)) {
      const srv = mockStore.servicios.find((s) => s.id_service === idServicio);
      if (srv?.id_taller) {
        sucursalNombre =
          mockStore.talleres.find((t) => t.id_taller === srv.id_taller)
            ?.razon_social || null;
      }
    }

    const nuevoTicket: TicketSoporte = {
      id_ticket: nextId,
      folio,
      creador_role: user.role as RolCreadorTicket,
      creador_id: uid,
      creador_nombre: profile.nombre,
      creador_email: profile.email,
      sucursal_nombre: sucursalNombre,
      id_servicio: idServicio && !isNaN(idServicio) ? idServicio : null,
      categoria: categoria.slice(0, 60),
      prioridad,
      estado: "ABIERTO",
      asunto: asunto.slice(0, 140),
      creado_en: now,
      actualizado_en: now,
      mensajes: [
        {
          id_mensaje: 1,
          remitente_role: user.role as RolCreadorTicket,
          remitente_nombre: profile.nombre,
          mensaje: mensaje.slice(0, 2000),
          fecha_envio: now,
        },
        {
          id_mensaje: 2,
          remitente_role: "SISTEMA",
          remitente_nombre: "Mesa de Ayuda LinkFix",
          mensaje: `Ticket ${folio} creado (${prioridad}). Un agente de LinkFix HQ revisará tu solicitud en breve.`,
          fecha_envio: new Date(now.getTime() + 500),
        },
      ],
    };

    tickets.push(nuevoTicket);

    // Persistencia directa en tickets_soporte de Supabase
    try {
      const sb = getServiceSupabase();
      const { data: dbTicket, error: insErr } = await sb
        .from("tickets_soporte")
        .insert({
          creador_id: uid,
          creador_role: user.role as unknown as never,
          asunto: nuevoTicket.asunto,
          categoria: (nuevoTicket.categoria.toUpperCase().includes("FACTURA")
            ? "FACTURACION"
            : "SOPORTE_TECNICO") as unknown as never,
          estado: "ABIERTO",
          prioridad: nuevoTicket.prioridad as unknown as never,
          id_servicio: nuevoTicket.id_servicio,
          mensajes: serializeMessagesForDb(nuevoTicket.mensajes) as unknown as never,
        })
        .select("id_ticket")
        .single();

      if (insErr) {
        console.error("Error insertando ticket en Supabase:", insErr);
      } else if (dbTicket?.id_ticket) {
        const realId = Number(dbTicket.id_ticket);
        if (realId !== nuevoTicket.id_ticket) {
          nuevoTicket.id_ticket = realId;
          nuevoTicket.folio = `SUP-${1000 + realId}`;
          if (nuevoTicket.mensajes[1]) {
            nuevoTicket.mensajes[1].mensaje = `Ticket ${nuevoTicket.folio} creado (${prioridad}). Un agente de LinkFix HQ revisará tu solicitud en breve.`;
            await sb
              .from("tickets_soporte")
              .update({
                mensajes: serializeMessagesForDb(nuevoTicket.mensajes) as unknown as never,
              })
              .eq("id_ticket", realId);
          }
        }
      }
      invalidateSyncCache();
    } catch (dbErr) {
      console.warn("Aviso guardando ticket en Supabase:", dbErr);
    }

    return NextResponse.json(
      {
        success: true,
        message: `Ticket ${folio} creado y enviado a Soporte LinkFix HQ.`,
        ticket: serializeTicket(nuevoTicket, false),
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Error creando ticket de soporte:", error);
    return NextResponse.json({ error: "Error interno del servidor" }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    await syncStoreWithSupabase();
    getFullTalleres();
    const session = await getServerSession(authOptions);
    const user = session?.user as SessionUser | undefined;
    if (!user?.id || !user.role) {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }

    const body = await request.json();
    const idTicket = parseInt(String(body.id_ticket || ""), 10);
    const tickets = getTicketsSoporte();
    const ticket = tickets.find((t) => t.id_ticket === idTicket);
    if (!ticket) {
      return NextResponse.json({ error: "Ticket no encontrado" }, { status: 404 });
    }

    const uid = parseInt(user.id, 10);
    const isAdmin = user.role === "ADMIN";
    const isOwner = ticket.creador_role === user.role && ticket.creador_id === uid;

    if (!isAdmin && !isOwner) {
      return NextResponse.json({ error: "Acceso denegado" }, { status: 403 });
    }

    const now = new Date();
    const profile = resolveUserProfile(user);

    if (body.action === "RESPONDER") {
      const texto = String(body.mensaje || "").trim();
      const notaInterna = isAdmin && Boolean(body.nota_interna);
      if (texto.length < 2) {
        return NextResponse.json(
          { error: "Escribe un mensaje antes de enviar." },
          { status: 400 }
        );
      }

      const nextMsgId = getNextId(ticket.mensajes, (m) => m.id_mensaje);
      ticket.mensajes.push({
        id_mensaje: nextMsgId,
        remitente_role: user.role as "CLIENTE" | "TECNICO" | "TALLER" | "ADMIN",
        remitente_nombre: profile.nombre,
        mensaje: texto.slice(0, 2000),
        nota_interna: notaInterna,
        fecha_envio: now,
      });
      ticket.actualizado_en = now;

      if (!notaInterna) {
        if (isAdmin && ticket.estado === "ABIERTO") {
          ticket.estado = "ESPERANDO_USUARIO";
        } else if (!isAdmin && ticket.estado !== "ABIERTO") {
          ticket.estado = "ABIERTO";
        }
      }

      try {
        const sb = getServiceSupabase();
        const { error: upErr } = await sb
          .from("tickets_soporte")
          .update({
            mensajes: serializeMessagesForDb(ticket.mensajes) as unknown as never,
            estado: toDbTicketEstado(ticket.estado) as unknown as never,
          })
          .eq("id_ticket", ticket.id_ticket);
        if (upErr) {
          console.error("Error actualizando mensajes de ticket en Supabase:", upErr);
        }
        invalidateSyncCache();
      } catch (dbErr) {
        console.warn("Aviso actualizando ticket en Supabase:", dbErr);
      }

      return NextResponse.json({
        success: true,
        ticket: serializeTicket(ticket, isAdmin),
      });
    }

    if (body.action === "CAMBIAR_ESTADO") {
      const nextEstadoRaw = String(body.estado || "").toUpperCase();
      if (!VALID_STATUSES.includes(nextEstadoRaw as EstadoTicket)) {
        return NextResponse.json({ error: "Estado inválido" }, { status: 400 });
      }
      const nextEstado = nextEstadoRaw as EstadoTicket;
      // El solicitante solo puede cerrar como resuelto o reabrir su propio caso
      if (!isAdmin && nextEstado !== "RESUELTO" && nextEstado !== "ABIERTO") {
        return NextResponse.json(
          { error: "Solo Soporte HQ puede asignar estados internos." },
          { status: 403 }
        );
      }

      ticket.estado = nextEstado;
      ticket.actualizado_en = now;
      ticket.mensajes.push({
        id_mensaje: getNextId(ticket.mensajes, (m) => m.id_mensaje),
        remitente_role: "SISTEMA",
        remitente_nombre: "Mesa de Ayuda LinkFix",
        mensaje: `${profile.nombre} cambió el estado del ticket a ${nextEstado.replace(/_/g, " ")}.`,
        fecha_envio: now,
      });

      try {
        const sb = getServiceSupabase();
        const { error: upErr } = await sb
          .from("tickets_soporte")
          .update({
            mensajes: serializeMessagesForDb(ticket.mensajes) as unknown as never,
            estado: toDbTicketEstado(ticket.estado) as unknown as never,
          })
          .eq("id_ticket", ticket.id_ticket);
        if (upErr) {
          console.error("Error actualizando estado de ticket en Supabase:", upErr);
        }
        invalidateSyncCache();
      } catch (dbErr) {
        console.warn("Aviso actualizando estado de ticket en Supabase:", dbErr);
      }

      return NextResponse.json({
        success: true,
        message: `Ticket ${ticket.folio} marcado como ${nextEstado.replace(/_/g, " ")}.`,
        ticket: serializeTicket(ticket, isAdmin),
      });
    }

    if (body.action === "CAMBIAR_PRIORIDAD") {
      if (!isAdmin) {
        return NextResponse.json(
          { error: "Solo Soporte HQ puede modificar la prioridad." },
          { status: 403 }
        );
      }
      const nextPrioRaw = String(body.prioridad || "").toUpperCase();
      if (!VALID_PRIORITIES.includes(nextPrioRaw as PrioridadTicket)) {
        return NextResponse.json({ error: "Prioridad inválida" }, { status: 400 });
      }
      ticket.prioridad = nextPrioRaw as PrioridadTicket;
      ticket.actualizado_en = now;

      try {
        const sb = getServiceSupabase();
        const { error: upErr } = await sb
          .from("tickets_soporte")
          .update({
            prioridad: ticket.prioridad as unknown as never,
          })
          .eq("id_ticket", ticket.id_ticket);
        if (upErr) {
          console.error("Error actualizando prioridad de ticket en Supabase:", upErr);
        }
        invalidateSyncCache();
      } catch (dbErr) {
        console.warn("Aviso actualizando prioridad de ticket en Supabase:", dbErr);
      }

      return NextResponse.json({
        success: true,
        message: `Prioridad de ${ticket.folio} actualizada a ${ticket.prioridad}.`,
        ticket: serializeTicket(ticket, isAdmin),
      });
    }

    return NextResponse.json({ error: "Acción no reconocida" }, { status: 400 });
  } catch (error) {
    console.error("Error actualizando ticket de soporte:", error);
    return NextResponse.json({ error: "Error interno del servidor" }, { status: 500 });
  }
}
