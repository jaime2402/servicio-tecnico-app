import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { mockStore, getFullServicios, getNextId } from "@/lib/mock-data";
import {
  generateEquipmentQrToken,
  generateInternalSerial,
} from "@/lib/qr-links";
import { getServiceSupabase } from "@/lib/supabase";
import { syncStoreWithSupabase } from "@/lib/supabase-sync";

export const dynamic = "force-dynamic";

export async function GET() {
  await syncStoreWithSupabase();
  const session = await getServerSession(authOptions);
  const user = session?.user as { id?: string; role?: string } | undefined;
  if (!user?.id) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
  if (user.role !== "CLIENTE" && user.role !== "ADMIN") {
    return NextResponse.json({ error: "Acceso denegado" }, { status: 403 });
  }

  const userId = parseInt(user.id, 10);
  const equipos = mockStore.equipos
    .filter((e) => e.id_usuario === userId)
    .map((e) => ({
      ...e,
      tipo_nombre:
        mockStore.tipos_equipo.find((t) => t.id_tipo === e.id_tipo)?.nombre_tipo ||
        "Dispositivo",
    }));

  return NextResponse.json({ equipos }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  try {
    const session = await getServerSession(authOptions);
    const user = session?.user as { id?: string; role?: string } | undefined;
    if (!user?.id) {
      return NextResponse.json({ error: "Debes iniciar sesión" }, { status: 401 });
    }
    if (user.role !== "CLIENTE") {
      return NextResponse.json({ error: "Acceso denegado" }, { status: 403 });
    }
    const userId = parseInt(user.id, 10);
    const body = await request.json();
    const { marca, modelo, id_tipo, numero_serie, descripcion } = body;

    if (!marca || !modelo) {
      return NextResponse.json(
        { error: "Marca y modelo son obligatorios" },
        { status: 400 }
      );
    }

    const nextId = getNextId(mockStore.equipos, (e) => e.id_equipo);
    const cleanMarca = String(marca).trim();
    const cleanModelo = String(modelo).trim();
    const cleanSerie = numero_serie
      ? String(numero_serie).trim().toUpperCase()
      : generateInternalSerial(nextId, cleanMarca, cleanModelo);

    const nuevoEquipo = {
      id_equipo: nextId,
      id_usuario: userId,
      id_tipo: parseInt(String(id_tipo || "1"), 10),
      marca: cleanMarca,
      modelo: cleanModelo,
      numero_serie: cleanSerie,
      descripcion: descripcion ? String(descripcion).trim() : null,
      codigo_qr: generateEquipmentQrToken(nextId, cleanMarca, cleanModelo, cleanSerie),
    };

    mockStore.equipos.unshift(nuevoEquipo);

    // Persistencia directa en Supabase
    try {
      const sb = getServiceSupabase();
      const { data: dbEq } = await sb
        .from("equipos")
        .insert({
          id_usuario: userId,
          id_tipo: nuevoEquipo.id_tipo,
          marca: nuevoEquipo.marca,
          modelo: nuevoEquipo.modelo,
          numero_serie: nuevoEquipo.numero_serie,
          descripcion: nuevoEquipo.descripcion,
          codigo_qr: nuevoEquipo.codigo_qr,
        })
        .select()
        .single();
      if (dbEq?.id_equipo) {
        nuevoEquipo.id_equipo = dbEq.id_equipo;
      }
    } catch (dbErr) {
      console.warn("Aviso guardando equipo en Supabase:", dbErr);
    }

    return NextResponse.json({ equipo: nuevoEquipo }, { status: 201 });
  } catch (error) {
    console.error("Error registrando equipo:", error);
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
    const userId = parseInt(user.id, 10);
    const body = await request.json();
    const idEquipo = parseInt(String(body.id_equipo), 10);
    if (isNaN(idEquipo)) {
      return NextResponse.json({ error: "ID de equipo inválido" }, { status: 400 });
    }

    const equipo = mockStore.equipos.find(
      (e) => e.id_equipo === idEquipo && e.id_usuario === userId
    );
    if (!equipo) {
      return NextResponse.json({ error: "Equipo no encontrado" }, { status: 404 });
    }

    if (typeof body.marca === "string" && body.marca.trim()) {
      equipo.marca = body.marca.trim();
    }
    if (typeof body.modelo === "string" && body.modelo.trim()) {
      equipo.modelo = body.modelo.trim();
    }
    if (body.id_tipo) {
      const parsedTipo = parseInt(String(body.id_tipo), 10);
      if (!isNaN(parsedTipo)) equipo.id_tipo = parsedTipo;
    }
    if (typeof body.numero_serie === "string") {
      equipo.numero_serie = body.numero_serie.trim().toUpperCase() || equipo.numero_serie;
    }
    if (typeof body.descripcion === "string") {
      equipo.descripcion = body.descripcion.trim() || null;
    }

    try {
      const sb = getServiceSupabase();
      await sb
        .from("equipos")
        .update({
          marca: equipo.marca,
          modelo: equipo.modelo,
          id_tipo: equipo.id_tipo,
          numero_serie: equipo.numero_serie,
          descripcion: equipo.descripcion,
        })
        .eq("id_equipo", idEquipo);
    } catch (err) {
      console.warn("Aviso actualizando equipo en Supabase:", err);
    }

    return NextResponse.json({ ok: true, equipo });
  } catch (error) {
    console.error("Error editando equipo:", error);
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
    if (user.role !== "CLIENTE" && user.role !== "ADMIN") {
      return NextResponse.json({ error: "Acceso denegado" }, { status: 403 });
    }
    const userId = parseInt(user.id, 10);
    const { searchParams } = new URL(request.url);
    const idEquipo = parseInt(String(searchParams.get("id") || ""), 10);
    if (isNaN(idEquipo)) {
      return NextResponse.json({ error: "ID inválido" }, { status: 400 });
    }

    const idx = mockStore.equipos.findIndex(
      (e) => e.id_equipo === idEquipo && e.id_usuario === userId
    );
    if (idx === -1) {
      return NextResponse.json({ error: "Equipo no encontrado" }, { status: 404 });
    }

    const tieneOrdenActiva = getFullServicios().some((s) => {
      if (s.id_equipo !== idEquipo) return false;
      const st = (s.historial_estados[0]?.estado || "").toUpperCase();
      return st !== "FINALIZADO" && st !== "COMPLETADO" && st !== "CANCELADO";
    });
    if (tieneOrdenActiva) {
      return NextResponse.json(
        { error: "No puedes eliminar un equipo mientras tenga una reparación en curso." },
        { status: 409 }
      );
    }

    mockStore.equipos.splice(idx, 1);

    try {
      const sb = getServiceSupabase();
      await sb.from("equipos").delete().eq("id_equipo", idEquipo);
    } catch (err) {
      console.warn("Aviso eliminando equipo en Supabase:", err);
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Error eliminando equipo:", error);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}
