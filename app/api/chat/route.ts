import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { mockStore, getNextId } from "@/lib/mock-data";
import { getServiceSupabase } from "@/lib/supabase";
import { syncStoreWithSupabase } from "@/lib/supabase-sync";

export const dynamic = "force-dynamic";

type SessionUser = { id?: string; role?: string };

/** Verifica que el usuario autenticado tenga acceso al canal de la orden. */
function canAccessService(user: SessionUser, idServicio: number): boolean {
  const servicio = mockStore.servicios.find((s) => s.id_service === idServicio);
  if (!servicio || !user.id || !user.role) return false;
  const uid = parseInt(user.id, 10);
  switch (user.role) {
    case "ADMIN":
      return true;
    case "CLIENTE":
      return servicio.id_cliente === uid;
    case "TECNICO":
      return servicio.id_tecnico === uid;
    case "TALLER":
      return servicio.id_taller === uid;
    default:
      return false;
  }
}

export async function GET(request: Request) {
  try {
    const session = await getServerSession(authOptions);
    const user = session?.user as SessionUser | undefined;
    if (!user?.id) {
      return NextResponse.json({ success: false, error: "No autorizado" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const idServicio = parseInt(searchParams.get("id_servicio") || "", 10);
    if (isNaN(idServicio)) {
      return NextResponse.json({ success: false, error: "Falta id_servicio" }, { status: 400 });
    }
    await syncStoreWithSupabase();
    if (!canAccessService(user, idServicio)) {
      return NextResponse.json({ success: false, error: "Acceso denegado" }, { status: 403 });
    }

    // Intentar leer directo de Supabase para tiempo real garantizado
    try {
      const sb = getServiceSupabase();
      const { data: dbMsgs } = await sb
        .from("mensajes_chat")
        .select("*")
        .eq("id_servicio", idServicio)
        .order("fecha_envio", { ascending: true });

      if (dbMsgs && dbMsgs.length > 0) {
        const mensajes = dbMsgs.map((m: any) => ({
          id_mensaje: m.id_mensaje,
          id_servicio: m.id_servicio,
          remitente_tipo: m.remitente_tipo,
          mensaje: m.mensaje,
          imagen_url: m.adjunto_url || m.imagen_url || null,
          fecha_envio: m.fecha_envio,
        }));
        return NextResponse.json({ success: true, mensajes });
      }
    } catch {
      // fallback a memoria
    }

    const mensajes = mockStore.mensajes_chat
      .filter((m) => m.id_servicio === idServicio)
      .sort(
        (a, b) => new Date(a.fecha_envio).getTime() - new Date(b.fecha_envio).getTime()
      );

    return NextResponse.json({ success: true, mensajes });
  } catch (error) {
    console.error("Error al obtener mensajes en API:", error);
    return NextResponse.json({ success: false, error: "Error en el servidor" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const session = await getServerSession(authOptions);
    const user = session?.user as SessionUser | undefined;
    if (!user?.id || !user.role) {
      return NextResponse.json({ success: false, error: "No autorizado" }, { status: 401 });
    }

    const { id_servicio, remitente_tipo, mensaje, imagen_url } = await request.json();
    const idServicio = parseInt(String(id_servicio), 10);

    const cleanText = typeof mensaje === "string" ? mensaje.trim().slice(0, 2000) : "";
    const cleanImg =
      typeof imagen_url === "string" &&
      (imagen_url.startsWith("data:image/") ||
        imagen_url.startsWith("http://") ||
        imagen_url.startsWith("https://") ||
        imagen_url.startsWith("/images/")) &&
      imagen_url.length <= 2_800_000
        ? imagen_url
        : null;

    if (isNaN(idServicio) || (!cleanText && !cleanImg)) {
      return NextResponse.json({ success: false, error: "Datos incompletos" }, { status: 400 });
    }
    await syncStoreWithSupabase();
    if (!canAccessService(user, idServicio)) {
      return NextResponse.json({ success: false, error: "Acceso denegado" }, { status: 403 });
    }

    // Evitar suplantación: clientes y técnicos siempre firman con su propio rol
    const remitente =
      user.role === "CLIENTE" || user.role === "TECNICO"
        ? user.role
        : typeof remitente_tipo === "string" && remitente_tipo
          ? remitente_tipo
          : user.role;

    const nuevoMensaje = {
      id_mensaje: getNextId(mockStore.mensajes_chat, (m) => m.id_mensaje),
      id_servicio: idServicio,
      remitente_tipo: remitente,
      mensaje: cleanText || "📷 Evidencia fotográfica adjunta",
      imagen_url: cleanImg,
      fecha_envio: new Date(),
    };
    mockStore.mensajes_chat.push(nuevoMensaje);

    // Persistencia directa en tabla mensajes_chat de Supabase
    try {
      const sb = getServiceSupabase();
      await sb.from("mensajes_chat").insert({
        id_servicio: idServicio,
        remitente_id: parseInt(user.id, 10),
        remitente_tipo: remitente as any,
        mensaje: nuevoMensaje.mensaje,
        adjunto_url: cleanImg,
        tipo_mensaje: cleanImg ? "FOTO" : "TEXTO",
      });
    } catch (err) {
      console.warn("Aviso guardando mensaje en Supabase:", err);
    }

    return NextResponse.json({ success: true, mensaje: nuevoMensaje });
  } catch (error) {
    console.error("Error al enviar mensaje en API:", error);
    return NextResponse.json({ success: false, error: "Error en el servidor" }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const session = await getServerSession(authOptions);
    const user = session?.user as SessionUser | undefined;
    if (user?.role !== "ADMIN") {
      return NextResponse.json(
        { success: false, error: "Solo un administrador puede limpiar un canal." },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(request.url);
    const idServicio = parseInt(searchParams.get("id_servicio") || "", 10);
    if (isNaN(idServicio)) {
      return NextResponse.json({ success: false, error: "Falta id_servicio" }, { status: 400 });
    }

    mockStore.mensajes_chat = mockStore.mensajes_chat.filter(
      (m) => m.id_servicio !== idServicio
    );

    return NextResponse.json({ success: true, message: "Chat limpiado" });
  } catch (error) {
    console.error("Error al limpiar chat en API:", error);
    return NextResponse.json({ success: false, error: "Error en el servidor" }, { status: 500 });
  }
}
