import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import {
  getFullServicios,
  getFullTalleres,
  getNextId,
  getRefaccionesByTaller,
  getSolicitudesRefaccionesByTaller,
  mockStore,
} from "@/lib/mock-data";
import { getServiceSupabase } from "@/lib/supabase";
import { invalidateSyncCache, syncStoreWithSupabase } from "@/lib/supabase-sync";

export const dynamic = "force-dynamic";

export async function GET() {
  await syncStoreWithSupabase();
  getFullTalleres();
  const session = await getServerSession(authOptions);
  const user = session?.user as { id?: string; role?: string } | undefined;
  if (!user?.id || user.role !== "TECNICO") {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const techId = parseInt(user.id, 10);
  const tecnico = mockStore.tecnicos.find((t) => t.id_tecnico === techId);
  if (!tecnico?.id_taller) {
    return NextResponse.json(
      { error: "Debes estar vinculado a una sucursal para consultar inventario." },
      { status: 403 }
    );
  }

  const taller = mockStore.talleres.find((t) => t.id_taller === tecnico.id_taller);
  const refacciones = getRefaccionesByTaller(tecnico.id_taller);
  const solicitudes = getSolicitudesRefaccionesByTaller(tecnico.id_taller);
  const misOrdenesActivas = getFullServicios()
    .filter((s) => {
      if (s.id_tecnico !== techId) return false;
      const st = (s.historial_estados[0]?.estado || "").toUpperCase();
      return st !== "FINALIZADO" && st !== "COMPLETADO" && st !== "CANCELADO";
    })
    .map((s) => ({
      id_service: s.id_service,
      equipo: `${s.equipos.marca} ${s.equipos.modelo}`,
      cliente: `${s.usuarios.nom_1} ${s.usuarios.apellido_1}`,
      estado: s.historial_estados[0]?.estado || "TÉCNICO ASIGNADO",
    }));

  return NextResponse.json(
    {
      tallerNombre: taller?.razon_social || "Sucursal LinkFix",
      refacciones,
      solicitudes,
      misOrdenesActivas,
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}

export async function POST(request: Request) {
  try {
    await syncStoreWithSupabase();
    getFullTalleres();
    const session = await getServerSession(authOptions);
    const user = session?.user as { id?: string; role?: string } | undefined;
    if (!user?.id || user.role !== "TECNICO") {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }

    const techId = parseInt(user.id, 10);
    const tecnico = mockStore.tecnicos.find((t) => t.id_tecnico === techId);
    if (!tecnico?.id_taller) {
      return NextResponse.json(
        { error: "Necesitas una sucursal aprobada para gestionar refacciones." },
        { status: 403 }
      );
    }

    const body = await request.json();

    if (body.action === "RESERVAR_PIEZA") {
      const idRef = parseInt(String(body.id_refaccion || ""), 10);
      const idServicio = parseInt(String(body.id_servicio || ""), 10);
      const cantidad = Math.max(1, Math.min(10, parseInt(String(body.cantidad || "1"), 10) || 1));

      let ref = (mockStore.refacciones_taller || []).find(
        (r) => r.id_refaccion === idRef && r.id_taller === tecnico.id_taller
      );
      if (!ref) {
        await syncStoreWithSupabase(true);
        ref = (mockStore.refacciones_taller || []).find(
          (r) => r.id_refaccion === idRef && r.id_taller === tecnico.id_taller
        );
      }
      if (!ref) {
        return NextResponse.json({ error: "Refacción no encontrada en tu sucursal." }, { status: 404 });
      }
      if (ref.stock < cantidad) {
        return NextResponse.json(
          { error: `Stock insuficiente (disponible: ${ref.stock}). Solicita reposición al taller.` },
          { status: 400 }
        );
      }

      let srv = mockStore.servicios.find(
        (s) => s.id_service === idServicio && s.id_tecnico === techId
      );
      if (!srv) {
        await syncStoreWithSupabase(true);
        srv = mockStore.servicios.find(
          (s) => s.id_service === idServicio && s.id_tecnico === techId
        );
      }
      if (!srv) {
        return NextResponse.json(
          { error: "Selecciona una orden activa asignada a ti." },
          { status: 400 }
        );
      }

      ref.stock = Math.max(0, ref.stock - cantidad);

      // Anexar línea de refacción a la orden + nota en bitácora del chat
      const desglose = srv.cotizacion_desglose ? [...srv.cotizacion_desglose] : [];
      desglose.push({
        concepto: `${ref.nombre} (${ref.sku}) ×${cantidad}`,
        tipo: "REFACCION",
        costo: Number((ref.precio_sugerido * cantidad).toFixed(2)),
      });
      srv.cotizacion_desglose = desglose;

      const notaMsg = `[REFACCIÓN RESERVADA] ${tecnico.nom_1} ${tecnico.apellido_1} reservó ${cantidad}× ${ref.nombre} (${ref.sku}) desde almacén local (${ref.ubicacion_estante}).`;

      mockStore.mensajes_chat.push({
        id_mensaje: getNextId(mockStore.mensajes_chat, (m) => m.id_mensaje),
        id_servicio: srv.id_service,
        remitente_tipo: "SISTEMA",
        mensaje: notaMsg,
        fecha_envio: new Date(),
      });

      // Persistir stock y desglose en Supabase
      try {
        const sb = getServiceSupabase();
        await Promise.all([
          sb.from("refacciones_taller").update({ stock: ref.stock }).eq("id_refaccion", ref.id_refaccion),
          sb.from("servicios").update({ cotizacion_desglose: desglose as any }).eq("id_service", srv.id_service),
          sb.from("mensajes_chat").insert({
            id_servicio: srv.id_service,
            remitente_tipo: "SISTEMA",
            mensaje: notaMsg,
          }),
        ]);
      } catch (dbErr) {
        console.warn("Aviso actualizando stock en Supabase:", dbErr);
      }

      invalidateSyncCache();
      return NextResponse.json({
        success: true,
        stockRestante: ref.stock,
        message: `${cantidad}× ${ref.nombre} reservada para Orden #${srv.id_service}.`,
      });
    }

    if (body.action === "SOLICITAR_REPOSICION") {
      const idRefRaw = body.id_refaccion ? parseInt(String(body.id_refaccion), 10) : null;
      const ref = idRefRaw
        ? (mockStore.refacciones_taller || []).find(
            (r) => r.id_refaccion === idRefRaw && r.id_taller === tecnico.id_taller
          )
        : null;

      const nombrePieza = ref ? ref.nombre : String(body.nombre_pieza || "").trim();
      const cantidad = Math.max(1, Math.min(50, parseInt(String(body.cantidad || "2"), 10) || 2));
      const idServicio = body.id_servicio ? parseInt(String(body.id_servicio), 10) : null;
      const nota = String(body.nota || "").trim().slice(0, 260);

      if (nombrePieza.length < 3) {
        return NextResponse.json(
          { error: "Especifica el nombre o modelo de la pieza requerida." },
          { status: 400 }
        );
      }

      if (!Array.isArray(mockStore.solicitudes_refacciones)) {
        mockStore.solicitudes_refacciones = [];
      }

      const nueva = {
        id_solicitud_ref: getNextId(
          mockStore.solicitudes_refacciones,
          (x) => x.id_solicitud_ref
        ),
        id_taller: tecnico.id_taller,
        id_tecnico: techId,
        id_refaccion: ref?.id_refaccion ?? null,
        nombre_pieza: nombrePieza,
        cantidad,
        id_servicio: idServicio && !isNaN(idServicio) ? idServicio : null,
        nota: nota || "Reposición solicitada para banco técnico.",
        estado: "PENDIENTE" as const,
        creada_en: new Date(),
      };
      mockStore.solicitudes_refacciones.push(nueva);

      // Persistir solicitud de refacción especial en Supabase
      try {
        const sb = getServiceSupabase();
        const { data: dbSol } = await sb
          .from("solicitudes_refacciones")
          .insert({
            id_taller: nueva.id_taller,
            id_tecnico: nueva.id_tecnico,
            id_refaccion: nueva.id_refaccion,
            nombre_pieza: nueva.nombre_pieza,
            cantidad: nueva.cantidad,
            id_servicio: nueva.id_servicio,
            nota: nueva.nota,
            estado: "PENDIENTE",
          })
          .select("id_solicitud_ref")
          .maybeSingle();

        if (dbSol?.id_solicitud_ref) {
          nueva.id_solicitud_ref = dbSol.id_solicitud_ref;
        }
      } catch (dbErr) {
        console.warn("Aviso guardando solicitud de refacción en Supabase:", dbErr);
      }

      invalidateSyncCache();
      return NextResponse.json(
        {
          success: true,
          solicitud: nueva,
          message: `Pedido de reposición enviado al dueño del taller (${cantidad}× ${nombrePieza}).`,
        },
        { status: 201 }
      );
    }

    return NextResponse.json({ error: "Acción inválida" }, { status: 400 });
  } catch (error) {
    console.error("Error en POST /api/tecnico/refacciones:", error);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}
