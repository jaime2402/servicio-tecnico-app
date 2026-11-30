import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { mockStore, type MetodoPagoGuardado } from "@/lib/mock-data";
import { getServiceSupabase } from "@/lib/supabase";

export const dynamic = "force-dynamic";

function detectCardBrand(digits: string): "Visa" | "Mastercard" | "Amex" {
  if (digits.startsWith("34") || digits.startsWith("37")) return "Amex";
  if (/^5[1-5]/.test(digits) || /^2[2-7]/.test(digits)) return "Mastercard";
  return "Visa";
}

export async function GET() {
  const session = await getServerSession(authOptions);
  const user = session?.user as { id?: string; role?: string } | undefined;
  if (!user?.id) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
  if (user.role !== "CLIENTE") {
    return NextResponse.json({ error: "Acceso denegado" }, { status: 403 });
  }
  const usuario = mockStore.usuarios.find(
    (u) => u.id_usuario === parseInt(user.id!, 10)
  );
  return NextResponse.json({ metodos: usuario?.metodos_pago || [] });
}

export async function POST(request: Request) {
  try {
    const session = await getServerSession(authOptions);
    const user = session?.user as { id?: string; role?: string } | undefined;
    if (!user?.id) {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }
    if (user.role !== "CLIENTE") {
      return NextResponse.json({ error: "Acceso denegado" }, { status: 403 });
    }
    const usuario = mockStore.usuarios.find(
      (u) => u.id_usuario === parseInt(user.id!, 10)
    );
    if (!usuario) {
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

    if (!usuario.metodos_pago) usuario.metodos_pago = [];
    const makeDefault = Boolean(body.predeterminado) || usuario.metodos_pago.length === 0;
    if (makeDefault) {
      usuario.metodos_pago.forEach((m) => {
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

    usuario.metodos_pago.unshift(nueva);

    // Persistir en Supabase
    try {
      const sb = getServiceSupabase();
      await sb
        .from("usuarios")
        .update({ metodos_pago: usuario.metodos_pago as any })
        .eq("id_usuario", usuario.id_usuario);
    } catch (err) {
      console.warn("Aviso actualizando métodos de pago en Supabase:", err);
    }

    return NextResponse.json({ ok: true, metodo: nueva, metodos: usuario.metodos_pago }, { status: 201 });
  } catch (error) {
    console.error("Error agregando tarjeta:", error);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const session = await getServerSession(authOptions);
    const user = session?.user as { id?: string; role?: string } | undefined;
    if (!user?.id) {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }
    if (user.role !== "CLIENTE") {
      return NextResponse.json({ error: "Acceso denegado" }, { status: 403 });
    }
    const usuario = mockStore.usuarios.find(
      (u) => u.id_usuario === parseInt(user.id!, 10)
    );
    if (!usuario?.metodos_pago) {
      return NextResponse.json({ error: "Sin métodos guardados" }, { status: 404 });
    }

    const { id_metodo } = await request.json();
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
        .update({ metodos_pago: usuario.metodos_pago as any })
        .eq("id_usuario", usuario.id_usuario);
    } catch (err) {
      console.warn("Aviso actualizando métodos de pago en Supabase:", err);
    }

    return NextResponse.json({ ok: true, metodos: usuario.metodos_pago });
  } catch (error) {
    console.error("Error actualizando tarjeta predeterminada:", error);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const session = await getServerSession(authOptions);
    const user = session?.user as { id?: string; role?: string } | undefined;
    if (!user?.id) {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }
    if (user.role !== "CLIENTE") {
      return NextResponse.json({ error: "Acceso denegado" }, { status: 403 });
    }
    const usuario = mockStore.usuarios.find(
      (u) => u.id_usuario === parseInt(user.id!, 10)
    );
    if (!usuario?.metodos_pago) {
      return NextResponse.json({ error: "Sin métodos guardados" }, { status: 404 });
    }

    const { searchParams } = new URL(request.url);
    const idMetodo = searchParams.get("id");
    if (!idMetodo) {
      return NextResponse.json({ error: "Falta id" }, { status: 400 });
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
        .update({ metodos_pago: usuario.metodos_pago as any })
        .eq("id_usuario", usuario.id_usuario);
    } catch (err) {
      console.warn("Aviso actualizando métodos de pago en Supabase:", err);
    }

    return NextResponse.json({ ok: true, metodos: usuario.metodos_pago });
  } catch (error) {
    console.error("Error eliminando tarjeta:", error);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}
