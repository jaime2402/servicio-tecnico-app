import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { getFullTecnicos, mockStore } from "@/lib/mock-data";
import { getServiceSupabase } from "@/lib/supabase";
import { invalidateSyncCache, syncStoreWithSupabase } from "@/lib/supabase-sync";

export const dynamic = "force-dynamic";

function buildTecnicoProfilePayload(techId: number) {
  const tecnico = getFullTecnicos().find((t) => t.id_tecnico === techId);
  if (!tecnico) return null;

  const resenas = tecnico.servicios
    .flatMap((servicio) =>
      servicio.rese_as.map((res) => ({
        id: res.id_rese_a,
        id_servicio: servicio.id_service,
        estrellas: res.estrellas || 0,
        comentario: res.comentario || "Sin comentarios adicionales",
        fecha: res.fecha_publicacion ? res.fecha_publicacion.toISOString() : null,
        respuestaTecnico: res.respuesta_tecnico || null,
        fechaRespuesta: res.fecha_respuesta ? res.fecha_respuesta.toISOString() : null,
        cliente: `${servicio.usuarios.nom_1} ${servicio.usuarios.apellido_1}`,
        equipo: `${servicio.equipos.marca} ${servicio.equipos.modelo}`,
      }))
    )
    .sort((a, b) => new Date(b.fecha || 0).getTime() - new Date(a.fecha || 0).getTime());

  return {
    id_tecnico: tecnico.id_tecnico,
    nom_1: tecnico.nom_1,
    nom_2: tecnico.nom_2 || "",
    apellido_1: tecnico.apellido_1,
    apellido_2: tecnico.apellido_2 || "",
    email: tecnico.email,
    telefono: tecnico.telefono || "",
    bio: tecnico.bio || "",
    disponible: Boolean(tecnico.disponible),
    tallerNombre: tecnico.talleres?.razon_social || "Sucursal principal",
    especialidadIds: tecnico.especialidadIds,
    todasEspecialidades: mockStore.especialidades.map((e) => ({
      id_especialidad: e.id_especialidad,
      nombre: e.nombre,
    })),
    totalServicios: tecnico.servicios.length,
    serviciosFinalizados: tecnico.servicios.filter((s) => {
      const st = s.historial_estados[0]?.estado || "";
      return st === "FINALIZADO" || st === "COMPLETADO";
    }).length,
    resenas,
  };
}

export async function GET() {
  await syncStoreWithSupabase();
  const session = await getServerSession(authOptions);
  const user = session?.user as { id?: string; role?: string } | undefined;
  if (!user?.id || user.role !== "TECNICO") {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const payload = buildTecnicoProfilePayload(parseInt(user.id, 10));
  if (!payload) {
    return NextResponse.json({ error: "Técnico no encontrado" }, { status: 404 });
  }

  return NextResponse.json(payload, { headers: { "Cache-Control": "no-store" } });
}

export async function PATCH(request: Request) {
  try {
    await syncStoreWithSupabase();
    const session = await getServerSession(authOptions);
    const user = session?.user as { id?: string; role?: string } | undefined;
    if (!user?.id || user.role !== "TECNICO") {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }

    const techId = parseInt(user.id, 10);
    const tecnicoRaw = mockStore.tecnicos.find((t) => t.id_tecnico === techId);
    if (!tecnicoRaw) {
      return NextResponse.json({ error: "Técnico no encontrado" }, { status: 404 });
    }

    const body = await request.json();

    if (body.action === "TOGGLE_DISPONIBILIDAD") {
      tecnicoRaw.disponible =
        typeof body.disponible === "boolean" ? body.disponible : !tecnicoRaw.disponible;
      return NextResponse.json({
        success: true,
        disponible: tecnicoRaw.disponible,
        perfil: buildTecnicoProfilePayload(techId),
      });
    }

    if (body.action === "ACTUALIZAR_PERFIL") {
      const nom1 = String(body.nom_1 || "").trim();
      const ap1 = String(body.apellido_1 || "").trim();
      if (nom1.length < 2 || ap1.length < 2) {
        return NextResponse.json(
          { error: "Nombre y primer apellido son obligatorios (mín. 2 caracteres)." },
          { status: 400 }
        );
      }

      tecnicoRaw.nom_1 = nom1;
      tecnicoRaw.nom_2 = String(body.nom_2 || "").trim() || null;
      tecnicoRaw.apellido_1 = ap1;
      tecnicoRaw.apellido_2 = String(body.apellido_2 || "").trim() || null;
      tecnicoRaw.telefono = String(body.telefono || "").trim() || null;
      tecnicoRaw.bio = String(body.bio || "").trim().slice(0, 280) || null;

      if (Array.isArray(body.especialidadIds)) {
        const validIds = new Set(mockStore.especialidades.map((e) => e.id_especialidad));
        const nextIds = body.especialidadIds
          .map((n: unknown) => parseInt(String(n), 10))
          .filter((n: number) => validIds.has(n));
        if (nextIds.length > 0) {
          tecnicoRaw.especialidadIds = Array.from(new Set(nextIds));
        }
      }

      return NextResponse.json({
        success: true,
        perfil: buildTecnicoProfilePayload(techId),
      });
    }

    if (body.action === "CAMBIAR_PASSWORD") {
      const actual = String(body.passwordActual || "");
      const nueva = String(body.passwordNueva || "");
      if (actual !== tecnicoRaw.password) {
        return NextResponse.json(
          { error: "La contraseña actual es incorrecta." },
          { status: 400 }
        );
      }
      if (nueva.length < 6) {
        return NextResponse.json(
          { error: "La nueva contraseña debe tener al menos 6 caracteres." },
          { status: 400 }
        );
      }
      tecnicoRaw.password = nueva;
      return NextResponse.json({ success: true, message: "Contraseña actualizada." });
    }

    if (body.action === "RESPONDER_RESENA") {
      const idResena = parseInt(String(body.id_resena || ""), 10);
      const respuesta = String(body.respuesta || "").trim();
      if (isNaN(idResena) || respuesta.length < 4) {
        return NextResponse.json(
          { error: "Escribe una respuesta de al menos 4 caracteres." },
          { status: 400 }
        );
      }

      const resena = mockStore.resenas.find((r) => r.id_rese_a === idResena);
      if (!resena) {
        return NextResponse.json({ error: "Reseña no encontrada." }, { status: 404 });
      }
      const srv = mockStore.servicios.find((s) => s.id_service === resena.id_servicio);
      if (!srv || srv.id_tecnico !== techId) {
        return NextResponse.json(
          { error: "Solo puedes responder reseñas de tus propios servicios." },
          { status: 403 }
        );
      }

      resena.respuesta_tecnico = respuesta.slice(0, 400);
      resena.fecha_respuesta = new Date();

      try {
        const sb = getServiceSupabase();
        await sb
          .from("resenas")
          .update({
            respuesta_tecnico: resena.respuesta_tecnico,
            fecha_respuesta: resena.fecha_respuesta.toISOString(),
          })
          .eq("id_resena", idResena);
      } catch (err) {
        console.warn("Aviso guardando respuesta de reseña en Supabase:", err);
      }

      invalidateSyncCache();
      return NextResponse.json({
        success: true,
        perfil: buildTecnicoProfilePayload(techId),
      });
    }

    return NextResponse.json({ error: "Acción no reconocida" }, { status: 400 });
  } catch (error) {
    console.error("Error actualizando perfil técnico:", error);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}
