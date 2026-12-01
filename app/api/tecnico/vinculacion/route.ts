import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { getFullTalleres, getNextId, mockStore } from "@/lib/mock-data";
import { getServiceSupabase } from "@/lib/supabase";
import { invalidateSyncCache, syncStoreWithSupabase } from "@/lib/supabase-sync";

export const dynamic = "force-dynamic";

export async function GET() {
  await syncStoreWithSupabase();
  const talleres = getFullTalleres();
  const session = await getServerSession(authOptions);
  const user = session?.user as { id?: string; role?: string } | undefined;
  if (!user?.id || user.role !== "TECNICO") {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const techId = parseInt(user.id, 10);
  const tecnico = mockStore.tecnicos.find((t) => t.id_tecnico === techId);
  if (!tecnico) {
    return NextResponse.json({ error: "Técnico no encontrado" }, { status: 404 });
  }

  const tallerActual = tecnico.id_taller
    ? talleres.find((t) => t.id_taller === tecnico.id_taller) || null
    : null;

  const misSolicitudes = (mockStore.solicitudes_tecnicos || [])
    .filter((s) => s.id_tecnico === techId)
    .sort((a, b) => b.creada_en.getTime() - a.creada_en.getTime())
    .map((s) => {
      const t = mockStore.talleres.find((x) => x.id_taller === s.id_taller);
      return {
        ...s,
        creada_en: s.creada_en.toISOString(),
        respondida_en: s.respondida_en ? s.respondida_en.toISOString() : null,
        motivo_respuesta: s.motivo_respuesta || null,
        tallerNombre: t?.razon_social || "Taller LinkFix",
      };
    });

  return NextResponse.json(
    {
      tecnicoNombre: `${tecnico.nom_1} ${tecnico.apellido_1}`,
      tallerActual: tallerActual
        ? {
            id_taller: tallerActual.id_taller,
            razon_social: tallerActual.razon_social,
            direccion: tallerActual.direcciones?.calle_numero || "Villahermosa",
            horario: tallerActual.horario || "Lun–Sáb 09:00 – 19:00",
            telefono: tallerActual.telefono || null,
            rating: tallerActual.rating_promedio_calculado,
            plan: tallerActual.plan_suscripcion,
          }
        : null,
      talleresDisponibles: talleres.map((t) => ({
        id_taller: t.id_taller,
        razon_social: t.razon_social,
        direccion: t.direcciones?.calle_numero || "Villahermosa",
        horario: t.horario || "Lun–Sáb 09:00 – 19:00",
        telefono: t.telefono || null,
        servicioDomicilio: Boolean(t.servicio_domicilio),
        especialidades: t.especialidades || [],
        rating: t.rating_promedio_calculado,
        tecnicosCount: t._count.tecnicos,
        visibilidadActiva: t.visibilidad_activa,
        plan: t.plan_suscripcion,
      })),
      misSolicitudes,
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
    if (!tecnico) {
      return NextResponse.json({ error: "Técnico no encontrado" }, { status: 404 });
    }

    const body = await request.json();

    // Vía B: Vinculación instantánea por código de invitación del taller
    if (body.action === "UNIRSE_POR_CODIGO") {
      const code = String(body.codigo || "").trim().toUpperCase();
      if (!code) {
        return NextResponse.json({ error: "Ingresa un código de invitación." }, { status: 400 });
      }
      const taller = mockStore.talleres.find(
        (t) => t.codigo_invitacion?.toUpperCase() === code
      );
      if (!taller) {
        return NextResponse.json(
          { error: "Código no reconocido. Solicita el código vigente al dueño del taller." },
          { status: 404 }
        );
      }

      tecnico.id_taller = taller.id_taller;
      // Cerrar solicitudes pendientes previas porque ya ingresó con código directo
      for (const sol of mockStore.solicitudes_tecnicos || []) {
        if (sol.id_tecnico === techId && sol.estado === "PENDIENTE") {
          sol.estado = sol.id_taller === taller.id_taller ? "APROBADA" : "RECHAZADA";
          sol.respondida_en = new Date();
          sol.motivo_respuesta =
            sol.id_taller === taller.id_taller
              ? "Vinculado mediante código de invitación directa."
              : "Vinculado a otra sucursal por código directo.";
        }
      }

      try {
        const sb = getServiceSupabase();
        await sb.from("tecnicos").update({ id_taller: taller.id_taller }).eq("id_tecnico", techId);
      } catch (err) {
        console.warn("Aviso vinculando técnico por código en Supabase:", err);
      }
      invalidateSyncCache();

      return NextResponse.json({
        success: true,
        id_taller: taller.id_taller,
        tallerNombre: taller.razon_social,
        message: `¡Vinculado! Ahora formas parte del equipo de ${taller.razon_social}.`,
      });
    }

    // Vía A: Solicitud formal para que el dueño del taller apruebe
    if (body.action === "SOLICITAR_TALLER") {
      const idTaller = parseInt(String(body.id_taller || ""), 10);
      const mensaje =
        String(body.mensaje || "").trim() ||
        "Hola, solicito incorporarme como especialista técnico en su taller.";

      const taller = mockStore.talleres.find((t) => t.id_taller === idTaller);
      if (!taller) {
        return NextResponse.json({ error: "Taller no encontrado." }, { status: 404 });
      }
      if (tecnico.id_taller === idTaller) {
        return NextResponse.json(
          { error: "Ya perteneces a este taller." },
          { status: 400 }
        );
      }

      if (!Array.isArray(mockStore.solicitudes_tecnicos)) {
        mockStore.solicitudes_tecnicos = [];
      }

      const yaPendiente = mockStore.solicitudes_tecnicos.find(
        (s) => s.id_tecnico === techId && s.id_taller === idTaller && s.estado === "PENDIENTE"
      );
      if (yaPendiente) {
        return NextResponse.json(
          { error: "Ya tienes una solicitud pendiente en este taller." },
          { status: 400 }
        );
      }

      const nueva = {
        id_solicitud: getNextId(mockStore.solicitudes_tecnicos, (s) => s.id_solicitud),
        id_tecnico: techId,
        id_taller: idTaller,
        mensaje: mensaje.slice(0, 300),
        estado: "PENDIENTE" as const,
        creada_en: new Date(),
        respondida_en: null,
        motivo_respuesta: null,
      };
      mockStore.solicitudes_tecnicos.push(nueva);

      try {
        const sb = getServiceSupabase();
        const { data: dbSol } = await sb
          .from("solicitudes_vinculacion_taller")
          .insert({
            id_tecnico: techId,
            id_taller: idTaller,
            mensaje: nueva.mensaje,
            estado: "PENDIENTE",
          })
          .select("id_solicitud")
          .single();
        if (dbSol?.id_solicitud) {
          nueva.id_solicitud = dbSol.id_solicitud;
        }
      } catch (err) {
        console.warn("Aviso creando solicitud de vinculación en Supabase:", err);
      }
      invalidateSyncCache();

      return NextResponse.json(
        {
          success: true,
          solicitud: nueva,
          message: `Solicitud enviada a ${taller.razon_social}. Cuando el dueño la apruebe se desbloqueará tu panel operativo.`,
        },
        { status: 201 }
      );
    }

    // Retirar solicitud pendiente antes de que el dueño responda
    if (body.action === "CANCELAR_SOLICITUD") {
      const idSolicitud = parseInt(String(body.id_solicitud || ""), 10);
      const idx = (mockStore.solicitudes_tecnicos || []).findIndex(
        (s) => s.id_solicitud === idSolicitud && s.id_tecnico === techId && s.estado === "PENDIENTE"
      );
      if (idx === -1) {
        return NextResponse.json(
          { error: "Solicitud pendiente no encontrada." },
          { status: 404 }
        );
      }
      mockStore.solicitudes_tecnicos!.splice(idx, 1);
      try {
        const sb = getServiceSupabase();
        await sb.from("solicitudes_vinculacion_taller").delete().eq("id_solicitud", idSolicitud);
      } catch (err) {
        console.warn("Aviso cancelando solicitud en Supabase:", err);
      }
      invalidateSyncCache();
      return NextResponse.json({
        success: true,
        message: "Solicitud retirada correctamente. Puedes elegir otra sucursal cuando gustes.",
      });
    }

    if (body.action === "DESVINCULARSE") {
      tecnico.id_taller = null;
      try {
        const sb = getServiceSupabase();
        await sb.from("tecnicos").update({ id_taller: null }).eq("id_tecnico", techId);
      } catch (err) {
        console.warn("Aviso desvinculando técnico en Supabase:", err);
      }
      invalidateSyncCache();
      return NextResponse.json({
        success: true,
        message: "Te has desvinculado de tu taller anterior. Elige una nueva sucursal para operar.",
      });
    }

    return NextResponse.json({ error: "Acción inválida" }, { status: 400 });
  } catch (error) {
    console.error("Error en vinculación técnico-taller:", error);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}
