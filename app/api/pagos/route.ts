import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import {
  getConfigPlataforma,
  mockStore,
  registrarCambioEstadoServicio,
} from "@/lib/mock-data";
import { getServiceSupabase } from "@/lib/supabase";
import { invalidateSyncCache, syncStoreWithSupabase } from "@/lib/supabase-sync";

export async function POST(request: Request) {
  try {
    await syncStoreWithSupabase();
    const session = await getServerSession(authOptions);
    const user = session?.user as { id?: string; role?: string } | undefined;
    if (!user?.id || !user.role) {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }

    const { id_servicio, metodo_pago } = await request.json();
    const id = parseInt(String(id_servicio), 10);
    if (isNaN(id)) {
      return NextResponse.json({ error: "ID de servicio inválido" }, { status: 400 });
    }

    const servicio = mockStore.servicios.find((s) => s.id_service === id);
    if (!servicio) {
      return NextResponse.json({ error: "Orden no encontrada" }, { status: 404 });
    }

    const userId = parseInt(user.id, 10);
    const allowed =
      user.role === "ADMIN" ||
      (user.role === "CLIENTE" && servicio.id_cliente === userId) ||
      (user.role === "TALLER" && servicio.id_taller === userId);

    if (!allowed) {
      return NextResponse.json({ error: "Acceso denegado" }, { status: 403 });
    }

    servicio.pagado = true;
    servicio.metodo_pago =
      metodo_pago === "Transferencia" || metodo_pago === "Efectivo"
        ? metodo_pago
        : "Tarjeta";
    servicio.garantia_dias =
      servicio.garantia_dias || getConfigPlataforma().garantia_estandar_dias;

    const latest = mockStore.historial_estados
      .filter((h) => h.id_servicio === id)
      .sort((a, b) => b.fecha_hora.getTime() - a.fecha_hora.getTime())[0];

    const transitionNota = `Pago confirmado (${servicio.metodo_pago}) y presupuesto autorizado.`;
    if (latest?.estado === "ESPERANDO COTIZACIÓN") {
      registrarCambioEstadoServicio({
        idServicio: id,
        nuevoEstado: "COTIZACIÓN ACEPTADA",
        actor: user.role as "CLIENTE" | "TALLER" | "ADMIN",
        notaPersonalizada: transitionNota,
      });
    }

    try {
      const sb = getServiceSupabase();
      await sb
        .from("servicios")
        .update({
          pagado: true,
          metodo_pago: servicio.metodo_pago,
          garantia_dias: servicio.garantia_dias,
          updated_at: new Date().toISOString(),
        })
        .eq("id_service", id);

      if (latest?.estado === "ESPERANDO COTIZACIÓN") {
        await sb.from("historial_estados").insert({
          id_servicio: id,
          estado: "COTIZACIÓN ACEPTADA",
          nota: transitionNota,
        });
      }
    } catch (err) {
      console.warn("Aviso persistiendo pago en Supabase:", err);
    }
    invalidateSyncCache();

    return NextResponse.json({ ok: true, servicio });
  } catch (error) {
    console.error("Error procesando pago:", error);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}
