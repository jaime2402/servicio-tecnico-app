import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { mockStore, type MetodoPagoGuardado } from "@/lib/mock-data";
import { getServiceSupabase } from "@/lib/supabase";
import { invalidateSyncCache, syncStoreWithSupabase } from "@/lib/supabase-sync";

export const dynamic = "force-dynamic";

function detectCardBrand(digits: string): "Visa" | "Mastercard" | "Amex" {
  if (digits.startsWith("34") || digits.startsWith("37")) return "Amex";
  if (/^5[1-5]/.test(digits) || /^2[2-7]/.test(digits)) return "Mastercard";
  return "Visa";
}

export async function GET() {
  await syncStoreWithSupabase();
  const session = await getServerSession(authOptions);
  const user = session?.user as { id?: string; role?: string } | undefined;
  if (!user?.id) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
  if (user.role !== "CLIENTE" && user.role !== "TALLER") {
    return NextResponse.json({ error: "Acceso denegado" }, { status: 403 });
  }
  const entityId = parseInt(user.id, 10);

  if (user.role === "TALLER") {
    try {
      const sb = getServiceSupabase();
      const { data: dbMetodos } = await sb
        .from("metodos_pago")
        .select("*")
        .eq("id_taller", entityId)
        .order("predeterminado", { ascending: false });
      const metodos: MetodoPagoGuardado[] = (dbMetodos || []).map((m: {
        id_metodo: string | number;
        marca: "Visa" | "Mastercard" | "Amex";
        ultimos4: string;
        titular: string;
        expiracion: string;
        predeterminado?: boolean;
      }) => ({
        id_metodo: String(m.id_metodo),
        marca: m.marca,
        ultimos4: m.ultimos4,
        titular: m.titular,
        expiracion: m.expiracion,
        predeterminado: Boolean(m.predeterminado),
      }));
      return NextResponse.json({ metodos });
    } catch {
      return NextResponse.json({ metodos: [] });
    }
  }

  const userId = entityId;
  const usuario = mockStore.usuarios.find((u) => u.id_usuario === userId);

  let metodos = usuario?.metodos_pago || [];

  // Si está vacío en memoria, consultar directamente en Supabase
  if (metodos.length === 0) {
    try {
      const sb = getServiceSupabase();
      const { data: dbMetodos } = await sb
        .from("metodos_pago")
        .select("*")
        .eq("id_usuario", userId)
        .order("predeterminado", { ascending: false });

      if (dbMetodos && dbMetodos.length > 0) {
        metodos = dbMetodos.map((m: {
          id_metodo: string | number;
          marca: "Visa" | "Mastercard" | "Amex";
          ultimos4: string;
          titular: string;
          expiracion: string;
          predeterminado?: boolean;
        }) => ({
          id_metodo: String(m.id_metodo),
          marca: m.marca,
          ultimos4: m.ultimos4,
          titular: m.titular,
          expiracion: m.expiracion,
          predeterminado: Boolean(m.predeterminado),
        }));
        if (usuario) usuario.metodos_pago = metodos;
      }
    } catch {
      // fallback
    }
  }

  return NextResponse.json({ metodos });
}

export async function POST(request: Request) {
  try {
    await syncStoreWithSupabase();
    const session = await getServerSession(authOptions);
    const user = session?.user as { id?: string; role?: string } | undefined;
    if (!user?.id) {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }
    if (user.role !== "CLIENTE" && user.role !== "TALLER") {
      return NextResponse.json({ error: "Acceso denegado" }, { status: 403 });
    }
    const entityId = parseInt(user.id!, 10);
    const usuario =
      user.role === "CLIENTE"
        ? mockStore.usuarios.find((u) => u.id_usuario === entityId)
        : null;
    if (user.role === "CLIENTE" && !usuario) {
      return NextResponse.json({ error: "Usuario no encontrado" }, { status: 404 });
    }

    const body = await request.json();
    const digits = String(body.numero || "").replace(/\D/g, "");
    const titular = String(body.titular || "").trim().toUpperCase();
    const expiracion = String(body.expiracion || "").trim();

    if (digits.length < 15 || digits.length > 16) {
      return NextResponse.json(
        { error: "Ingresa un número de tarjeta válido de 15 o 16 dígitos." },
        { status: 400 }
      );
    }
    if (titular.length < 3) {
      return NextResponse.json(
        { error: "Ingresa el nombre del titular." },
        { status: 400 }
      );
    }
    if (!/^(0[1-9]|1[0-2])\/\d{2}$/.test(expiracion)) {
      return NextResponse.json(
        { error: "Formato de vigencia inválido (usa MM/AA)." },
        { status: 400 }
      );
    }

    if (user.role === "TALLER") {
      const sb = getServiceSupabase();
      const { data: existingRows } = await sb
        .from("metodos_pago")
        .select("id_metodo")
        .eq("id_taller", entityId);
      const makeDefault = Boolean(body.predeterminado) || !existingRows || existingRows.length === 0;
      if (makeDefault) {
        await sb.from("metodos_pago").update({ predeterminado: false }).eq("id_taller", entityId);
      }
      const { data: inserted, error: insErr } = await sb
        .from("metodos_pago")
        .insert({
          id_taller: entityId,
          marca: detectCardBrand(digits),
          ultimos4: digits.slice(-4),
          titular,
          expiracion,
          predeterminado: makeDefault,
        })
        .select("*")
        .single();
      if (insErr) {
        return NextResponse.json({ error: "No se pudo guardar la tarjeta." }, { status: 500 });
      }
      const { data: allRows } = await sb
        .from("metodos_pago")
        .select("*")
        .eq("id_taller", entityId)
        .order("predeterminado", { ascending: false });
      const metodos: MetodoPagoGuardado[] = (allRows || []).map((m: {
        id_metodo: string | number;
        marca: "Visa" | "Mastercard" | "Amex";
        ultimos4: string;
        titular: string;
        expiracion: string;
        predeterminado?: boolean;
      }) => ({
        id_metodo: String(m.id_metodo),
        marca: m.marca,
        ultimos4: m.ultimos4,
        titular: m.titular,
        expiracion: m.expiracion,
        predeterminado: Boolean(m.predeterminado),
      }));
      const nueva: MetodoPagoGuardado = {
        id_metodo: String(inserted.id_metodo),
        marca: inserted.marca,
        ultimos4: inserted.ultimos4,
        titular: inserted.titular,
        expiracion: inserted.expiracion,
        predeterminado: Boolean(inserted.predeterminado),
      };
      return NextResponse.json({ ok: true, metodo: nueva, metodos }, { status: 201 });
    }

    if (!usuario!.metodos_pago) usuario!.metodos_pago = [];
    const makeDefault = Boolean(body.predeterminado) || usuario!.metodos_pago.length === 0;
    if (makeDefault) {
      usuario!.metodos_pago.forEach((m) => {
        m.predeterminado = false;
      });
    }

    const nueva: MetodoPagoGuardado = {
      id_metodo: `card-${Date.now()}`,
      marca: detectCardBrand(digits),
      ultimos4: digits.slice(-4),
      titular,
      expiracion,
      predeterminado: makeDefault,
    };

    usuario!.metodos_pago.unshift(nueva);

    // Persistir en Supabase
    try {
      const sb = getServiceSupabase();
      await Promise.all([
        sb
          .from("usuarios")
          .update({ metodos_pago: usuario!.metodos_pago as unknown as Record<string, unknown>[] })
          .eq("id_usuario", usuario!.id_usuario),
        sb.from("metodos_pago").insert({
          id_usuario: usuario!.id_usuario,
          marca: nueva.marca,
          ultimos4: nueva.ultimos4,
          titular: nueva.titular,
          expiracion: nueva.expiracion,
          predeterminado: nueva.predeterminado,
        }),
      ]);
    } catch (err) {
      console.warn("Aviso actualizando métodos de pago en Supabase:", err);
    }
    invalidateSyncCache();

    return NextResponse.json({ ok: true, metodo: nueva, metodos: usuario!.metodos_pago }, { status: 201 });
  } catch (error) {
    console.error("Error agregando tarjeta:", error);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    await syncStoreWithSupabase();
    const session = await getServerSession(authOptions);
    const user = session?.user as { id?: string; role?: string } | undefined;
    if (!user?.id) {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }
    if (user.role !== "CLIENTE" && user.role !== "TALLER") {
      return NextResponse.json({ error: "Acceso denegado" }, { status: 403 });
    }
    const { id_metodo } = await request.json();

    if (user.role === "TALLER") {
      const entityId = parseInt(user.id!, 10);
      const sb = getServiceSupabase();
      await sb.from("metodos_pago").update({ predeterminado: false }).eq("id_taller", entityId);
      await sb
        .from("metodos_pago")
        .update({ predeterminado: true })
        .eq("id_taller", entityId)
        .eq("id_metodo", id_metodo);
      const { data: allRows } = await sb
        .from("metodos_pago")
        .select("*")
        .eq("id_taller", entityId)
        .order("predeterminado", { ascending: false });
      const metodos: MetodoPagoGuardado[] = (allRows || []).map((m: {
        id_metodo: string | number;
        marca: "Visa" | "Mastercard" | "Amex";
        ultimos4: string;
        titular: string;
        expiracion: string;
        predeterminado?: boolean;
      }) => ({
        id_metodo: String(m.id_metodo),
        marca: m.marca,
        ultimos4: m.ultimos4,
        titular: m.titular,
        expiracion: m.expiracion,
        predeterminado: Boolean(m.predeterminado),
      }));
      return NextResponse.json({ ok: true, metodos });
    }

    const usuario = mockStore.usuarios.find(
      (u) => u.id_usuario === parseInt(user.id!, 10)
    );
    if (!usuario?.metodos_pago) {
      return NextResponse.json({ error: "Sin métodos guardados" }, { status: 404 });
    }

    const exists = usuario.metodos_pago.some((m) => m.id_metodo === id_metodo);
    if (!exists) {
      return NextResponse.json({ error: "Tarjeta no encontrada" }, { status: 404 });
    }

    usuario.metodos_pago.forEach((m) => {
      m.predeterminado = m.id_metodo === id_metodo;
    });

    try {
      const sb = getServiceSupabase();
      await sb
        .from("usuarios")
        .update({ metodos_pago: usuario.metodos_pago as unknown as Record<string, unknown>[] })
        .eq("id_usuario", usuario.id_usuario);
    } catch (err) {
      console.warn("Aviso actualizando métodos de pago en Supabase:", err);
    }
    invalidateSyncCache();

    return NextResponse.json({ ok: true, metodos: usuario.metodos_pago });
  } catch (error) {
    console.error("Error actualizando tarjeta predeterminada:", error);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    await syncStoreWithSupabase();
    const session = await getServerSession(authOptions);
    const user = session?.user as { id?: string; role?: string } | undefined;
    if (!user?.id) {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }
    if (user.role !== "CLIENTE" && user.role !== "TALLER") {
      return NextResponse.json({ error: "Acceso denegado" }, { status: 403 });
    }
    const { searchParams } = new URL(request.url);
    const idMetodo = searchParams.get("id");
    if (!idMetodo) {
      return NextResponse.json({ error: "Falta id" }, { status: 400 });
    }

    if (user.role === "TALLER") {
      const entityId = parseInt(user.id!, 10);
      const sb = getServiceSupabase();
      await sb
        .from("metodos_pago")
        .delete()
        .eq("id_taller", entityId)
        .eq("id_metodo", idMetodo);
      const { data: allRows } = await sb
        .from("metodos_pago")
        .select("*")
        .eq("id_taller", entityId)
        .order("predeterminado", { ascending: false });
      const metodos: MetodoPagoGuardado[] = (allRows || []).map((m: {
        id_metodo: string | number;
        marca: "Visa" | "Mastercard" | "Amex";
        ultimos4: string;
        titular: string;
        expiracion: string;
        predeterminado?: boolean;
      }) => ({
        id_metodo: String(m.id_metodo),
        marca: m.marca,
        ultimos4: m.ultimos4,
        titular: m.titular,
        expiracion: m.expiracion,
        predeterminado: Boolean(m.predeterminado),
      }));
      return NextResponse.json({ ok: true, metodos });
    }

    const usuario = mockStore.usuarios.find(
      (u) => u.id_usuario === parseInt(user.id!, 10)
    );
    if (!usuario?.metodos_pago) {
      return NextResponse.json({ error: "Sin métodos guardados" }, { status: 404 });
    }

    usuario.metodos_pago = usuario.metodos_pago.filter((m) => m.id_metodo !== idMetodo);
    if (
      usuario.metodos_pago.length > 0 &&
      !usuario.metodos_pago.some((m) => m.predeterminado)
    ) {
      usuario.metodos_pago[0].predeterminado = true;
    }

    try {
      const sb = getServiceSupabase();
      await sb
        .from("usuarios")
        .update({ metodos_pago: usuario.metodos_pago as unknown as Record<string, unknown>[] })
        .eq("id_usuario", usuario.id_usuario);
    } catch (err) {
      console.warn("Aviso actualizando métodos de pago en Supabase:", err);
    }
    invalidateSyncCache();

    return NextResponse.json({ ok: true, metodos: usuario.metodos_pago });
  } catch (error) {
    console.error("Error eliminando tarjeta:", error);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}
