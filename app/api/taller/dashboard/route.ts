import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import {
  getFullServicios,
  getFullTalleres,
  getFullTecnicos,
  getNextId,
  isTallerSuscripcionActiva,
  mockStore,
  registrarCambioEstadoServicio,
} from "@/lib/mock-data";
import { getServiceSupabase } from "@/lib/supabase";
import { invalidateSyncCache, syncStoreWithSupabase } from "@/lib/supabase-sync";

export const dynamic = "force-dynamic";

export async function GET() {
  await syncStoreWithSupabase();
  getFullTalleres();
  const session = await getServerSession(authOptions);
  const user = session?.user as { id?: string; role?: string } | undefined;
  if (!user?.id || user.role !== "TALLER") {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const tallerId = parseInt(user.id, 10);
  const taller = getFullTalleres().find((t) => t.id_taller === tallerId);
  if (!taller) {
    return NextResponse.json({ error: "Taller no encontrado" }, { status: 404 });
  }

  const servicios = getFullServicios().filter((s) => s.id_taller === tallerId);
  const tecnicos = getFullTecnicos().filter((t) => t.id_taller === tallerId);
  const solicitudes = (mockStore.solicitudes_tecnicos || [])
    .filter((sol) => sol.id_taller === tallerId)
    .map((sol) => {
      const tec = mockStore.tecnicos.find((t) => t.id_tecnico === sol.id_tecnico);
      return {
        ...sol,
        creada_en: sol.creada_en.toISOString(),
        tecnicoNombre: tec ? `${tec.nom_1} ${tec.apellido_1}` : "Técnico",
        tecnicoEmail: tec?.email || "",
        tecnicoTelefono: tec?.telefono || "",
        tecnicoBio: tec?.bio || "",
      };
    });

  return NextResponse.json(
    {
      taller,
      visibilidadActiva: isTallerSuscripcionActiva(
        mockStore.talleres.find((t) => t.id_taller === tallerId)
      ),
      serviciosCount: servicios.length,
      tecnicosCount: tecnicos.length,
      solicitudesPendientesCount: solicitudes.filter((s) => s.estado === "PENDIENTE").length,
      solicitudes,
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}

export async function PATCH(request: Request) {
  try {
    await syncStoreWithSupabase();
    getFullTalleres();
    const session = await getServerSession(authOptions);
    const user = session?.user as { id?: string; role?: string } | undefined;
    if (!user?.id || user.role !== "TALLER") {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }

    const tallerId = parseInt(user.id, 10);
    const taller = mockStore.talleres.find((t) => t.id_taller === tallerId);
    if (!taller) {
      return NextResponse.json({ error: "Taller no encontrado" }, { status: 404 });
    }

    const body = await request.json();

    if (body.action === "ACEPTAR_ORDEN" || body.action === "RECHAZAR_ORDEN") {
      const idServicio = parseInt(String(body.id_servicio || ""), 10);
      const srv = mockStore.servicios.find((s) => s.id_service === idServicio);
      if (!srv || srv.id_taller !== tallerId) {
        return NextResponse.json(
          { error: "Esta orden no pertenece a tu taller." },
          { status: 403 }
        );
      }

      const isAccept = body.action === "ACEPTAR_ORDEN";
      const nuevoEstado = isAccept ? "CITA ACEPTADA" : "CANCELADO";
      const nota = isAccept
        ? `Cita/orden aceptada por ${taller.razon_social}. Lista para asignar técnico.`
        : `Solicitud rechazada/cancelada por ${taller.razon_social}.`;

      registrarCambioEstadoServicio({
        idServicio,
        nuevoEstado,
        actor: "ADMIN",
        notaPersonalizada: nota,
      });

      if (!isAccept && srv.codigo_cita) {
        const linkedCita = mockStore.citas.find((c) => c.codigo === srv.codigo_cita);
        if (linkedCita) linkedCita.estado = "CANCELADA";
      }

      try {
        const sb = getServiceSupabase();
        await sb.from("historial_estados").insert({
          id_servicio: idServicio,
          estado: nuevoEstado,
          nota,
        });
        if (!isAccept && srv.codigo_cita) {
          await sb.from("citas").update({ estado: "CANCELADA" }).eq("codigo", srv.codigo_cita);
        }
      } catch (err) {
        console.warn("Aviso actualizando aceptación de orden en Supabase:", err);
      }

      invalidateSyncCache();
      return NextResponse.json({
        success: true,
        estado: nuevoEstado,
        message: isAccept
          ? `Orden #${idServicio} aceptada. Ahora puedes asignarle un técnico.`
          : `Orden #${idServicio} cancelada.`,
      });
    }

    if (body.action === "ASIGNAR_TECNICO") {
      const idServicio = parseInt(String(body.id_servicio || ""), 10);
      const idTecnico = parseInt(String(body.id_tecnico || ""), 10);
      const srv = mockStore.servicios.find((s) => s.id_service === idServicio);
      const tec = mockStore.tecnicos.find((t) => t.id_tecnico === idTecnico);

      if (!srv || srv.id_taller !== tallerId) {
        return NextResponse.json(
          { error: "Esta orden no pertenece a tu taller." },
          { status: 403 }
        );
      }
      if (!tec || tec.id_taller !== tallerId) {
        return NextResponse.json(
          { error: "Solo puedes asignar técnicos vinculados a tu taller." },
          { status: 400 }
        );
      }

      const notaAsignacion = `${tec.nom_1} ${tec.apellido_1} fue asignado desde ${taller.razon_social}.`;
      registrarCambioEstadoServicio({
        idServicio,
        nuevoEstado: "TÉCNICO ASIGNADO",
        actor: "ADMIN",
        idTecnico,
        notaPersonalizada: notaAsignacion,
      });

      // Persistir asignación en Supabase
      try {
        const sb = getServiceSupabase();
        await Promise.all([
          sb.from("servicios").update({
            id_tecnico: idTecnico,
            updated_at: new Date().toISOString(),
          }).eq("id_service", idServicio),
          sb.from("historial_estados").insert({
            id_servicio: idServicio,
            estado: "TÉCNICO ASIGNADO",
            nota: notaAsignacion,
          }),
        ]);
      } catch (err) {
        console.warn("Aviso guardando asignación técnica en Supabase:", err);
      }

      return NextResponse.json({
        success: true,
        message: `Orden #${idServicio} asignada a ${tec.nom_1} ${tec.apellido_1}.`,
      });
    }

    if (body.action === "RESPONDER_SOLICITUD") {
      const idSolicitud = parseInt(String(body.id_solicitud || ""), 10);
      const decision = String(body.decision || "").toUpperCase();
      const motivoRespuesta = String(body.motivo_respuesta || "").trim().slice(0, 220);
      const sol = (mockStore.solicitudes_tecnicos || []).find(
        (s) => s.id_solicitud === idSolicitud && s.id_taller === tallerId
      );
      if (!sol) {
        return NextResponse.json({ error: "Solicitud no encontrada." }, { status: 404 });
      }
      const tec = mockStore.tecnicos.find((t) => t.id_tecnico === sol.id_tecnico);
      if (!tec) {
        return NextResponse.json({ error: "Técnico no encontrado." }, { status: 404 });
      }

      if (decision === "APROBAR") {
        sol.estado = "APROBADA";
        sol.respondida_en = new Date();
        sol.motivo_respuesta = motivoRespuesta || `Bienvenido al equipo de ${taller.razon_social}.`;
        tec.id_taller = tallerId;

        // Persistir aprobación en Supabase
        try {
          const sb = getServiceSupabase();
          await Promise.all([
            sb.from("tecnicos").update({ id_taller: tallerId }).eq("id_tecnico", tec.id_tecnico),
            sb.from("solicitudes_vinculacion_taller").update({
              estado: "APROBADA",
              respondida_en: new Date().toISOString(),
              motivo_respuesta: sol.motivo_respuesta,
            }).eq("id_solicitud", idSolicitud),
          ]);
        } catch (err) {
          console.warn("Aviso aprobando vinculación en Supabase:", err);
        }

        // Cerrar cualquier otra solicitud pendiente del mismo técnico en otras sucursales
        for (const other of mockStore.solicitudes_tecnicos || []) {
          if (
            other.id_tecnico === tec.id_tecnico &&
            other.id_solicitud !== sol.id_solicitud &&
            other.estado === "PENDIENTE"
          ) {
            other.estado = "RECHAZADA";
            other.respondida_en = new Date();
            other.motivo_respuesta = `El especialista fue aceptado en ${taller.razon_social}.`;
          }
        }
        invalidateSyncCache();
        return NextResponse.json({
          success: true,
          message: `${tec.nom_1} ${tec.apellido_1} fue incorporado oficialmente a ${taller.razon_social}.`,
        });
      }
      if (decision === "RECHAZAR") {
        sol.estado = "RECHAZADA";
        sol.respondida_en = new Date();
        sol.motivo_respuesta =
          motivoRespuesta || "Por el momento no contamos con vacantes disponibles en esta sucursal.";

        // Persistir rechazo en Supabase
        try {
          const sb = getServiceSupabase();
          await sb.from("solicitudes_vinculacion_taller").update({
            estado: "RECHAZADA",
            respondida_en: new Date().toISOString(),
            motivo_respuesta: sol.motivo_respuesta,
          }).eq("id_solicitud", idSolicitud);
        } catch (err) {
          console.warn("Aviso rechazando vinculación en Supabase:", err);
        }

        invalidateSyncCache();
        return NextResponse.json({
          success: true,
          message: `Solicitud de ${tec.nom_1} ${tec.apellido_1} rechazada.`,
        });
      }
      return NextResponse.json({ error: "Decisión inválida" }, { status: 400 });
    }

    if (body.action === "RESOLVER_REFACCION") {
      const idSolRef = parseInt(String(body.id_solicitud_ref || ""), 10);
      const nuevoEstado = String(body.estado || "").toUpperCase();
      const solRef = (mockStore.solicitudes_refacciones || []).find(
        (r) => r.id_solicitud_ref === idSolRef && r.id_taller === tallerId
      );
      if (!solRef) {
        return NextResponse.json({ error: "Solicitud de refacción no encontrada." }, { status: 404 });
      }
      if (nuevoEstado !== "EN_CAMINO" && nuevoEstado !== "RECIBIDA") {
        return NextResponse.json({ error: "Estado inválido." }, { status: 400 });
      }
      const prevEstado = solRef.estado;
      solRef.estado = nuevoEstado;
      if (nuevoEstado === "RECIBIDA" && prevEstado !== "RECIBIDA" && solRef.id_refaccion) {
        const ref = (mockStore.refacciones_taller || []).find(
          (item) => item.id_refaccion === solRef.id_refaccion && item.id_taller === tallerId
        );
        if (ref) {
          ref.stock += solRef.cantidad;
        }
      }

      // Persistir resolución en Supabase
      try {
        const sb = getServiceSupabase();
        await sb
          .from("solicitudes_refacciones")
          .update({ estado: nuevoEstado })
          .eq("id_solicitud_ref", idSolRef);
        if (nuevoEstado === "RECIBIDA" && prevEstado !== "RECIBIDA" && solRef.id_refaccion) {
          const ref = (mockStore.refacciones_taller || []).find(
            (item) => item.id_refaccion === solRef.id_refaccion && item.id_taller === tallerId
          );
          if (ref) {
            await sb
              .from("refacciones_taller")
              .update({ stock: ref.stock })
              .eq("id_refaccion", solRef.id_refaccion);
          }
        }
      } catch (err) {
        console.warn("Aviso actualizando solicitud refacción en Supabase:", err);
      }

      return NextResponse.json({
        success: true,
        message:
          nuevoEstado === "RECIBIDA"
            ? `Stock actualizado (+${solRef.cantidad}× ${solRef.nombre_pieza}).`
            : `Pedido de ${solRef.nombre_pieza} marcado en camino.`,
      });
    }

    if (body.action === "ALTA_TECNICO") {
      const nom1 = String(body.nom_1 || "").trim();
      const ap1 = String(body.apellido_1 || "").trim();
      const email = String(body.email || "").trim().toLowerCase();
      const password = String(body.password || "123456").trim();
      const telefono = String(body.telefono || "").trim();

      if (nom1.length < 2 || ap1.length < 2 || !email.includes("@")) {
        return NextResponse.json(
          { error: "Completa nombre, apellido y correo válido del técnico." },
          { status: 400 }
        );
      }

      const dup =
        mockStore.tecnicos.some((t) => t.email.toLowerCase() === email) ||
        mockStore.usuarios.some((u) => u.email.toLowerCase() === email) ||
        mockStore.talleres.some((t) => t.email_dueno?.toLowerCase() === email);
      if (dup) {
        return NextResponse.json({ error: "Ese correo ya está registrado." }, { status: 400 });
      }

      const validEspIds = new Set(mockStore.especialidades.map((e) => e.id_especialidad));
      const espIds = Array.isArray(body.especialidadIds)
        ? body.especialidadIds
            .map((x: unknown) => parseInt(String(x), 10))
            .filter((x: number) => validEspIds.has(x))
        : [1];

      const nuevoTec = {
        id_tecnico: getNextId(mockStore.tecnicos, (t) => t.id_tecnico),
        id_taller: tallerId,
        nom_1: nom1,
        nom_2: null,
        apellido_1: ap1,
        apellido_2: null,
        email,
        password: password.length >= 6 ? password : "123456",
        telefono: telefono || null,
        bio: `Especialista de ${taller.razon_social}.`,
        disponible: true,
        especialidadIds: espIds.length > 0 ? espIds : [1],
      };
      mockStore.tecnicos.push(nuevoTec);

      // Persistir técnico en Supabase
      try {
        const sb = getServiceSupabase();
        const { data: dbTec } = await sb
          .from("tecnicos")
          .insert({
            id_taller: tallerId,
            nom_1: nom1,
            apellido_1: ap1,
            email,
            password_hash: nuevoTec.password,
            telefono: telefono || null,
            disponible: true,
          })
          .select()
          .single();
        if (dbTec?.id_tecnico) {
          nuevoTec.id_tecnico = dbTec.id_tecnico;
        }
      } catch (err) {
        console.warn("Aviso registrando técnico en Supabase:", err);
      }

      return NextResponse.json(
        {
          success: true,
          tecnico: { ...nuevoTec, password: undefined },
          message: `${nom1} ${ap1} agregado a tu plantilla técnica.`,
        },
        { status: 201 }
      );
    }

    if (body.action === "DESVINCULAR_TECNICO") {
      const idTecnico = parseInt(String(body.id_tecnico || ""), 10);
      const tec = mockStore.tecnicos.find(
        (t) => t.id_tecnico === idTecnico && t.id_taller === tallerId
      );
      if (!tec) {
        return NextResponse.json({ error: "Técnico no pertenece a tu taller." }, { status: 404 });
      }
      tec.id_taller = null;

      try {
        const sb = getServiceSupabase();
        await sb.from("tecnicos").update({ id_taller: null }).eq("id_tecnico", idTecnico);
      } catch (err) {
        console.warn("Aviso desvinculando técnico en Supabase:", err);
      }

      return NextResponse.json({
        success: true,
        message: `${tec.nom_1} ${tec.apellido_1} fue desvinculado de tu taller.`,
      });
    }

    if (body.action === "REGENERAR_CODIGO") {
      const prefix =
        taller.razon_social
          .replace(/[^a-zA-Z0-9]/g, "")
          .toUpperCase()
          .slice(0, 6) || "TALLER";
      const suffix = String(Math.floor(1000 + Math.random() * 9000));
      taller.codigo_invitacion = `LFX-${prefix}-${suffix}`;

      try {
        const sb = getServiceSupabase();
        await sb.from("talleres").update({ codigo_invitacion: taller.codigo_invitacion }).eq("id_taller", tallerId);
      } catch (err) {
        console.warn("Aviso actualizando código invitación en Supabase:", err);
      }

      return NextResponse.json({
        success: true,
        codigo_invitacion: taller.codigo_invitacion,
      });
    }

    if (body.action === "ACTUALIZAR_LOCAL") {
      const razon = String(body.razon_social || "").trim();
      if (razon.length < 3) {
        return NextResponse.json({ error: "Nombre comercial inválido." }, { status: 400 });
      }
      taller.razon_social = razon;
      taller.telefono = String(body.telefono || "").trim() || taller.telefono;
      taller.horario = String(body.horario || "").trim() || taller.horario;
      taller.tiempo_espera = String(body.tiempo_espera || "").trim() || taller.tiempo_espera;
      taller.descripcion = String(body.descripcion || "").trim().slice(0, 320);
      taller.servicio_domicilio = Boolean(body.servicio_domicilio);
      taller.abierto = Boolean(body.abierto);

      if (Array.isArray(body.especialidades)) {
        const cleanEsp = body.especialidades
          .map((e: unknown) => String(e).trim())
          .filter(Boolean);
        if (cleanEsp.length > 0) taller.especialidades = cleanEsp;
      }

      if (typeof body.direccion === "string" && body.direccion.trim().length >= 5 && taller.id_direccion) {
        const dir = mockStore.direcciones.find((d) => d.id_direccion === taller.id_direccion);
        if (dir) dir.calle_numero = body.direccion.trim();
      }

      try {
        const sb = getServiceSupabase();
        await sb.from("talleres").update({
          razon_social: taller.razon_social,
          telefono: taller.telefono,
          horario: taller.horario,
          tiempo_espera: taller.tiempo_espera,
          descripcion: taller.descripcion,
          servicio_domicilio: taller.servicio_domicilio,
          abierto: taller.abierto,
          especialidades: taller.especialidades,
        }).eq("id_taller", tallerId);
      } catch (err) {
        console.warn("Aviso actualizando taller en Supabase:", err);
      }

      return NextResponse.json({
        success: true,
        message: "Datos de tu local actualizados correctamente.",
      });
    }

    return NextResponse.json({ error: "Acción no reconocida" }, { status: 400 });
  } catch (error) {
    console.error("Error en API dashboard taller:", error);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}
