import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { mockStore, getFullServicios } from "@/lib/mock-data";

export const dynamic = "force-dynamic";

export async function GET() {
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

  const { password: _removed, ...safeUser } = usuario;
  void _removed;

  return NextResponse.json({
    exportado_en: new Date().toISOString(),
    cuenta: safeUser,
    direcciones: mockStore.direcciones.filter((d) => d.id_usuario === userId),
    equipos: mockStore.equipos.filter((e) => e.id_usuario === userId),
    ordenes: getFullServicios()
      .filter((s) => s.id_cliente === userId)
      .map((s) => ({
        folio: s.id_service,
        equipo: `${s.equipos.marca} ${s.equipos.modelo}`,
        estado: s.historial_estados[0]?.estado || "RECIBIDO",
        costo_total: s.costo_total,
        pagado: Boolean(s.pagado),
        fecha: s.fecha_creacion.toISOString(),
      })),
  });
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
    const usuario = mockStore.usuarios.find((u) => u.id_usuario === userId);
    if (!usuario) {
      return NextResponse.json({ error: "Usuario no encontrado" }, { status: 404 });
    }

    const body = await request.json();

    if (body.action === "PASSWORD") {
      const currentPassword = String(body.currentPassword || "");
      const newPassword = String(body.newPassword || "");

      if (currentPassword !== usuario.password) {
        return NextResponse.json(
          { error: "La contraseña actual no coincide con tu cuenta." },
          { status: 400 }
        );
      }
      if (newPassword.length < 6) {
        return NextResponse.json(
          { error: "La nueva contraseña debe tener al menos 6 caracteres." },
          { status: 400 }
        );
      }
      if (newPassword === currentPassword) {
        return NextResponse.json(
          { error: "La nueva contraseña debe ser diferente a la actual." },
          { status: 400 }
        );
      }

      usuario.password = newPassword;
      return NextResponse.json({ ok: true });
    }

    // Actualización de datos personales
    const nom_1 = String(body.nom_1 || "").trim();
    const apellido_1 = String(body.apellido_1 || "").trim();
    const telefono = String(body.telefono || "").trim();

    if (nom_1.length < 2 || apellido_1.length < 2) {
      return NextResponse.json(
        { error: "Nombre y primer apellido son obligatorios." },
        { status: 400 }
      );
    }

    usuario.nom_1 = nom_1;
    usuario.nom_2 = typeof body.nom_2 === "string" ? body.nom_2.trim() || null : usuario.nom_2;
    usuario.apellido_1 = apellido_1;
    usuario.apellido_2 =
      typeof body.apellido_2 === "string"
        ? body.apellido_2.trim() || null
        : usuario.apellido_2;
    usuario.telefono = telefono || null;

    const nombreCompleto = [
      usuario.nom_1,
      usuario.nom_2,
      usuario.apellido_1,
      usuario.apellido_2,
    ]
      .filter(Boolean)
      .join(" ");

    return NextResponse.json({
      ok: true,
      nombreCompleto,
      iniciales: `${usuario.nom_1.charAt(0)}${usuario.apellido_1.charAt(0)}`.toUpperCase(),
      telefono: usuario.telefono || "",
    });
  } catch (error) {
    console.error("Error actualizando perfil:", error);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}
