import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { getFullTalleres, mockStore } from "@/lib/mock-data";
import { getServiceSupabase } from "@/lib/supabase";
import { syncStoreWithSupabase } from "@/lib/supabase-sync";

export const dynamic = "force-dynamic";

export async function GET() {
  await syncStoreWithSupabase();
  getFullTalleres();
  const session = await getServerSession(authOptions);
  const user = session?.user as { id?: string; role?: string } | undefined;
  if (!user?.id || user.role !== "ADMIN") {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  return NextResponse.json({
    tecnicos: mockStore.tecnicos.map((t) => ({ ...t, password: undefined })),
    solicitudes: mockStore.solicitudes_tecnicos || [],
  }, { headers: { "Cache-Control": "no-store" } });
}

export async function PATCH(request: Request) {
  try {
    getFullTalleres();
    const session = await getServerSession(authOptions);
    const user = session?.user as { id?: string; role?: string } | undefined;
    if (!user?.id || user.role !== "ADMIN") {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }

    const body = await request.json();

    if (body.action === "RESPONDER_SOLICITUD") {
      const idSolicitud = parseInt(String(body.id_solicitud || ""), 10);
      const decision = String(body.decision || "").toUpperCase();
      const sol = (mockStore.solicitudes_tecnicos || []).find(
        (s) => s.id_solicitud === idSolicitud
      );
      if (!sol) {
        return NextResponse.json({ error: "Solicitud no encontrada." }, { status: 404 });
      }
      const tec = mockStore.tecnicos.find((t) => t.id_tecnico === sol.id_tecnico);
      const taller = mockStore.talleres.find((t) => t.id_taller === sol.id_taller);
      if (!tec || !taller) {
        return NextResponse.json({ error: "Datos de técnico o sucursal no válidos." }, { status: 404 });
      }

      if (decision === "APROBAR") {
        sol.estado = "APROBADA";
        sol.respondida_en = new Date();
        sol.motivo_respuesta = `Aprobado por Administración Central para ${taller.razon_social}.`;
        tec.id_taller = taller.id_taller;
        for (const other of mockStore.solicitudes_tecnicos || []) {
          if (
            other.id_tecnico === tec.id_tecnico &&
            other.id_solicitud !== sol.id_solicitud &&
            other.estado === "PENDIENTE"
          ) {
            other.estado = "RECHAZADA";
            other.respondida_en = new Date();
            other.motivo_respuesta = `Vinculado a ${taller.razon_social} por Administración Central.`;
          }
        }

        try {
          const sb = getServiceSupabase();
          await Promise.all([
            sb.from("tecnicos").update({ id_taller: taller.id_taller }).eq("id_tecnico", tec.id_tecnico),
            sb.from("solicitudes_vinculacion_taller").update({
              estado: "APROBADA",
              respondida_en: sol.respondida_en.toISOString(),
              motivo_respuesta: sol.motivo_respuesta,
            }).eq("id_solicitud", idSolicitud),
          ]);
        } catch (err) {
          console.warn("Aviso aprobando vinculación en Supabase:", err);
        }

        return NextResponse.json({
          success: true,
          message: `${tec.nom_1} ${tec.apellido_1} vinculado a ${taller.razon_social}.`,
        });
      }

      if (decision === "RECHAZAR") {
        sol.estado = "RECHAZADA";
        sol.respondida_en = new Date();
        sol.motivo_respuesta =
          String(body.motivo_respuesta || "").trim() ||
          "Solicitud declinada desde supervisión central.";

        try {
          const sb = getServiceSupabase();
          await sb.from("solicitudes_vinculacion_taller").update({
            estado: "RECHAZADA",
            respondida_en: sol.respondida_en.toISOString(),
            motivo_respuesta: sol.motivo_respuesta,
          }).eq("id_solicitud", idSolicitud);
        } catch (err) {
          console.warn("Aviso rechazando vinculación en Supabase:", err);
        }

        return NextResponse.json({
          success: true,
          message: `Solicitud de ${tec.nom_1} ${tec.apellido_1} rechazada.`,
        });
      }

      return NextResponse.json({ error: "Decisión inválida." }, { status: 400 });
    }

    if (body.action === "ASIGNAR_SUCURSAL") {
      const idTecnico = parseInt(String(body.id_tecnico || ""), 10);
      const idTallerRaw = body.id_taller;
      const tec = mockStore.tecnicos.find((t) => t.id_tecnico === idTecnico);
      if (!tec) {
        return NextResponse.json({ error: "Técnico no encontrado." }, { status: 404 });
      }

      if (idTallerRaw === null || idTallerRaw === "" || idTallerRaw === "NONE") {
        tec.id_taller = null;
        try {
          const sb = getServiceSupabase();
          await sb.from("tecnicos").update({ id_taller: null }).eq("id_tecnico", idTecnico);
        } catch (err) {
          console.warn("Aviso desvinculando técnico en Supabase:", err);
        }
        return NextResponse.json({
          success: true,
          message: `${tec.nom_1} ${tec.apellido_1} quedó sin sucursal asignada (en modo vinculación).`,
        });
      }

      const idTaller = parseInt(String(idTallerRaw), 10);
      const taller = mockStore.talleres.find((t) => t.id_taller === idTaller);
      if (!taller) {
        return NextResponse.json({ error: "Sucursal no encontrada." }, { status: 404 });
      }

      tec.id_taller = taller.id_taller;
      for (const sol of mockStore.solicitudes_tecnicos || []) {
        if (sol.id_tecnico === tec.id_tecnico && sol.estado === "PENDIENTE") {
          sol.estado = sol.id_taller === taller.id_taller ? "APROBADA" : "RECHAZADA";
          sol.respondida_en = new Date();
          sol.motivo_respuesta = `Asignación directa a ${taller.razon_social} por Administración.`;
        }
      }

      try {
        const sb = getServiceSupabase();
        await sb.from("tecnicos").update({ id_taller: taller.id_taller }).eq("id_tecnico", idTecnico);
      } catch (err) {
        console.warn("Aviso asignando sucursal a técnico en Supabase:", err);
      }

      return NextResponse.json({
        success: true,
        message: `${tec.nom_1} ${tec.apellido_1} asignado a ${taller.razon_social}.`,
      });
    }

    return NextResponse.json({ error: "Acción inválida" }, { status: 400 });
  } catch (error) {
    console.error("Error en PATCH /api/admin/tecnicos:", error);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}
