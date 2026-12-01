import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { mockStore, type DatosFiscales } from "@/lib/mock-data";
import { getServiceSupabase } from "@/lib/supabase";
import { invalidateSyncCache, syncStoreWithSupabase } from "@/lib/supabase-sync";

export const dynamic = "force-dynamic";

const RFC_REGEX = /^[A-ZÑ&]{3,4}\d{6}[A-Z0-9]{3}$/;

export async function GET() {
  await syncStoreWithSupabase();
  const session = await getServerSession(authOptions);
  const user = session?.user as { id?: string; role?: string } | undefined;
  if (!user?.id) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
  if (user.role !== "CLIENTE") {
    return NextResponse.json({ error: "Acceso denegado" }, { status: 403 });
  }

  const userId = parseInt(user.id, 10);
  const usuario = mockStore.usuarios.find((u) => u.id_usuario === userId);
  if (!usuario) {
    return NextResponse.json({ error: "Usuario no encontrado" }, { status: 404 });
  }

  return NextResponse.json({ datos_fiscales: usuario.datos_fiscales || null });
}

export async function PUT(request: Request) {
  try {
    await syncStoreWithSupabase();
    const session = await getServerSession(authOptions);
    const user = session?.user as { id?: string; role?: string } | undefined;
    if (!user?.id) {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }
    if (user.role !== "CLIENTE") {
      return NextResponse.json({ error: "Acceso denegado" }, { status: 403 });
    }

    const userId = parseInt(user.id, 10);
    const usuario = mockStore.usuarios.find((u) => u.id_usuario === userId);
    if (!usuario) {
      return NextResponse.json({ error: "Usuario no encontrado" }, { status: 404 });
    }

    const body = await request.json();
    const rfc = String(body.rfc || "").trim().toUpperCase();
    const razon_social = String(body.razon_social || "").trim().toUpperCase();
    const regimen_fiscal = String(body.regimen_fiscal || "").trim();
    const uso_cfdi = String(body.uso_cfdi || "").trim();
    const cp_fiscal = String(body.cp_fiscal || "").trim();

    if (!RFC_REGEX.test(rfc)) {
      return NextResponse.json(
        { error: "Ingresa un RFC válido de 12 o 13 caracteres (ej. MELC940512HT4)." },
        { status: 400 }
      );
    }
    if (!razon_social || !regimen_fiscal || !uso_cfdi || !/^\d{5}$/.test(cp_fiscal)) {
      return NextResponse.json(
        { error: "Completa razón social, régimen fiscal, uso CFDI y código postal de 5 dígitos." },
        { status: 400 }
      );
    }

    const fiscal: DatosFiscales = {
      rfc,
      razon_social,
      regimen_fiscal,
      uso_cfdi,
      cp_fiscal,
    };
    usuario.datos_fiscales = fiscal;

    try {
      const sb = getServiceSupabase();
      await sb
        .from("usuarios")
        .update({ datos_fiscales: fiscal as unknown as Record<string, unknown> })
        .eq("id_usuario", userId);
    } catch (err) {
      console.warn("Aviso guardando datos fiscales en Supabase:", err);
    }
    invalidateSyncCache();

    return NextResponse.json({ ok: true, datos_fiscales: fiscal });
  } catch (error) {
    console.error("Error guardando datos fiscales:", error);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}
