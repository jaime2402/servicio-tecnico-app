import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { getConfigPlataforma, mockStore } from "@/lib/mock-data";
import { getServiceSupabase } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getServerSession(authOptions);
  const user = session?.user as { id?: string; role?: string } | undefined;
  if (!user?.id || user.role !== "ADMIN") {
    return NextResponse.json({ error: "No autorizado" }, { status: 403 });
  }

  return NextResponse.json(
    { config: getConfigPlataforma() },
    { headers: { "Cache-Control": "no-store" } }
  );
}

export async function PATCH(request: Request) {
  try {
    const session = await getServerSession(authOptions);
    const user = session?.user as { id?: string; role?: string } | undefined;
    if (!user?.id || user.role !== "ADMIN") {
      return NextResponse.json({ error: "No autorizado" }, { status: 403 });
    }

    const body = await request.json();

    // Moderación de reseñas desde /admin/auditoria
    if (body.action === "RESPONDER_RESENA") {
      const idResena = parseInt(String(body.id_resena || ""), 10);
      const respuesta = String(body.respuesta || "").trim();
      const target = mockStore.resenas.find((r) => r.id_rese_a === idResena);
      if (!target) {
        return NextResponse.json({ error: "Reseña no encontrada" }, { status: 404 });
      }
      if (respuesta.length < 3) {
        return NextResponse.json(
          { error: "Escribe una nota oficial de al menos 3 caracteres." },
          { status: 400 }
        );
      }
      target.respuesta_tecnico = `[Calidad LinkFix HQ] ${respuesta.slice(0, 280)}`;
      target.fecha_respuesta = new Date();

      try {
        const sb = getServiceSupabase();
        await sb
          .from("resenas")
          .update({
            respuesta_tecnico: target.respuesta_tecnico,
            fecha_respuesta: target.fecha_respuesta.toISOString(),
          })
          .eq("id_rese_a", idResena);
      } catch (err) {
        console.warn("Aviso actualizando reseña en Supabase:", err);
      }

      return NextResponse.json({
        success: true,
        message: "Nota oficial de calidad publicada en la reseña.",
      });
    }

    if (body.action === "ELIMINAR_RESENA") {
      const idResena = parseInt(String(body.id_resena || ""), 10);
      const idx = mockStore.resenas.findIndex((r) => r.id_rese_a === idResena);
      if (idx === -1) {
        return NextResponse.json({ error: "Reseña no encontrada" }, { status: 404 });
      }
      mockStore.resenas.splice(idx, 1);

      try {
        const sb = getServiceSupabase();
        await sb.from("resenas").delete().eq("id_rese_a", idResena);
      } catch (err) {
        console.warn("Aviso eliminando reseña en Supabase:", err);
      }

      return NextResponse.json({
        success: true,
        message: "Reseña retirada por moderación de políticas.",
      });
    }

    const cfg = getConfigPlataforma();

    if (typeof body.garantia_estandar_dias !== "undefined") {
      const val = parseInt(String(body.garantia_estandar_dias), 10);
      if (!isNaN(val) && val >= 15 && val <= 365) {
        cfg.garantia_estandar_dias = val;
      }
    }
    if (typeof body.sla_horas !== "undefined") {
      const val = parseInt(String(body.sla_horas), 10);
      if (!isNaN(val) && val >= 2 && val <= 168) {
        cfg.sla_horas = val;
      }
    }
    if (typeof body.comision_base_pct !== "undefined") {
      const val = parseInt(String(body.comision_base_pct), 10);
      if (!isNaN(val) && val >= 10 && val <= 70) {
        cfg.comision_base_pct = val;
      }
    }
    if (typeof body.comision_bono_pct !== "undefined") {
      const val = parseInt(String(body.comision_bono_pct), 10);
      if (!isNaN(val) && val >= cfg.comision_base_pct && val <= 80) {
        cfg.comision_bono_pct = val;
      }
    }
    if (typeof body.registro_talleres_abierto === "boolean") {
      cfg.registro_talleres_abierto = body.registro_talleres_abierto;
    }
    if (typeof body.kyb_requerido === "boolean") {
      cfg.kyb_requerido = body.kyb_requerido;
    }
    if (typeof body.soporte_email === "string" && body.soporte_email.includes("@")) {
      cfg.soporte_email = body.soporte_email.trim();
    }
    if (typeof body.aviso_global === "string") {
      cfg.aviso_global = body.aviso_global.trim().slice(0, 180);
    }

    return NextResponse.json({
      success: true,
      config: cfg,
      message: "Parámetros globales de gobernanza actualizados.",
    });
  } catch (error) {
    console.error("Error actualizando configuración Admin:", error);
    return NextResponse.json({ error: "Error interno del servidor" }, { status: 500 });
  }
}
