import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { mockStore, getNextId } from "@/lib/mock-data";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getServerSession(authOptions);
  const user = session?.user as { id?: string; role?: string } | undefined;
  if (!user?.id) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
  if (user.role !== "CLIENTE" && user.role !== "ADMIN") {
    return NextResponse.json({ error: "Acceso denegado" }, { status: 403 });
  }

  const userId = parseInt(user.id, 10);
  const direcciones = mockStore.direcciones
    .filter((d) => d.id_usuario === userId)
    .sort((a, b) => Number(Boolean(b.principal)) - Number(Boolean(a.principal)));

  return NextResponse.json({ direcciones }, { headers: { "Cache-Control": "no-store" } });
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

    const userId = parseInt(user.id, 10);
    const { calle_numero, colonia, coordenadas_gps, etiqueta, principal } =
      await request.json();

    if (!calle_numero || !String(calle_numero).trim()) {
      return NextResponse.json(
        { error: "La dirección es obligatoria" },
        { status: 400 }
      );
    }

    const existingUserDirs = mockStore.direcciones.filter(
      (d) => d.id_usuario === userId
    );
    const makePrincipal = Boolean(principal) || existingUserDirs.length === 0;
    if (makePrincipal) {
      existingUserDirs.forEach((d) => {
        d.principal = false;
      });
    }

    const cleanTag: "Casa" | "Oficina" | "Otro" =
      etiqueta === "Oficina" || etiqueta === "Otro" ? etiqueta : "Casa";

    const nueva = {
      id_direccion: getNextId(mockStore.direcciones, (d) => d.id_direccion),
      id_usuario: userId,
      calle_numero: String(calle_numero).trim(),
      colonia: colonia ? String(colonia).trim() : null,
      coordenadas_gps: coordenadas_gps ? String(coordenadas_gps).trim() : null,
      etiqueta: cleanTag,
      principal: makePrincipal,
    };

    mockStore.direcciones.push(nueva);
    return NextResponse.json({ direccion: nueva }, { status: 201 });
  } catch (error) {
    console.error("Error guardando dirección:", error);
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
    const { id_direccion } = await request.json();
    const idNum = parseInt(String(id_direccion), 10);
    if (isNaN(idNum)) {
      return NextResponse.json({ error: "ID inválido" }, { status: 400 });
    }

    const userDirs = mockStore.direcciones.filter((d) => d.id_usuario === userId);
    if (!userDirs.some((d) => d.id_direccion === idNum)) {
      return NextResponse.json({ error: "Dirección no encontrada" }, { status: 404 });
    }

    userDirs.forEach((d) => {
      d.principal = d.id_direccion === idNum;
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Error actualizando dirección principal:", error);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  const session = await getServerSession(authOptions);
  const user = session?.user as { id?: string; role?: string } | undefined;
  if (!user?.id) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
  if (user.role !== "CLIENTE" && user.role !== "ADMIN") {
    return NextResponse.json({ error: "Acceso denegado" }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const id = parseInt(searchParams.get("id") || "", 10);
  if (isNaN(id)) {
    return NextResponse.json({ error: "ID inválido" }, { status: 400 });
  }

  const target = mockStore.direcciones.find((d) => d.id_direccion === id);
  if (!target) {
    return NextResponse.json({ error: "Dirección no encontrada" }, { status: 404 });
  }
  const userId = parseInt(user.id, 10);
  if (user.role !== "ADMIN" && target.id_usuario !== userId) {
    return NextResponse.json({ error: "Acceso denegado" }, { status: 403 });
  }

  mockStore.direcciones = mockStore.direcciones.filter((d) => d.id_direccion !== id);
  const remaining = mockStore.direcciones.filter((d) => d.id_usuario === userId);
  if (remaining.length > 0 && !remaining.some((d) => d.principal)) {
    remaining[0].principal = true;
  }

  return NextResponse.json({ ok: true });
}
