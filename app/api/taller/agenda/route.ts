import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { getFullTalleres, getNextId, mockStore } from "@/lib/mock-data";
import { getServiceSupabase } from "@/lib/supabase";
import { syncStoreWithSupabase } from "@/lib/supabase-sync";

export const dynamic = "force-dynamic";

export async function GET() {
  await syncStoreWithSupabase();
  getFullTalleres();
  const session = await getServerSession(authOptions);
  const user = session?.user as { id?: string; role?: string } | undefined;
  if (!user?.id || user.role !== "TALLER") {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const tallerId = parseInt(user.id, 10);
  const citas = mockStore.citas.filter((c) => c.id_taller === tallerId);
  return NextResponse.json({ citas }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  try {
    getFullTalleres();
    const session = await getServerSession(authOptions);
    const user = session?.user as { id?: string; role?: string } | undefined;
    if (!user?.id || user.role !== "TALLER") {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }

    const tallerId = parseInt(user.id, 10);
    const body = await request.json();

    const dispositivo = String(body.dispositivo || "").trim();
    const falla = String(body.falla || "").trim();
    const fecha = String(body.fecha || "").trim();
    const hora = String(body.hora || "11:00").trim();
    const modalidad =
      body.modalidad === "DOMICILIO" || body.modalidad === "ENVIO"
        ? body.modalidad
        : "TALLER";

    if (dispositivo.length < 3 || falla.length < 4 || !/^\d{4}-\d{2}-\d{2}$/.test(fecha)) {
      return NextResponse.json(
        { error: "Completa dispositivo, motivo y fecha válida (YYYY-MM-DD)." },
        { status: 400 }
      );
    }

    const nextId = getNextId(mockStore.citas, (c) => c.id_cita);
    const nuevaCita = {
      id_cita: nextId,
      id_usuario: mockStore.usuarios[0]?.id_usuario || 1,
      id_taller: tallerId,
      modalidad: modalidad as "TALLER" | "DOMICILIO" | "ENVIO",
      dispositivo: dispositivo.slice(0, 80),
      falla: falla.slice(0, 200),
      fecha,
      hora,
      estimado_min: 450,
      estimado_max: 1450,
      estado: "CONFIRMADA" as const,
      codigo: `LFX-CITA-2026-${String(nextId).padStart(2, "0")}`,
      creada_en: new Date(),
    };

    mockStore.citas.push(nuevaCita);

    // Persistir cita en Supabase
    try {
      const sb = getServiceSupabase();
      const { data: dbCita } = await sb
        .from("citas")
        .insert({
          id_usuario: nuevaCita.id_usuario,
          id_taller: tallerId,
          modalidad: nuevaCita.modalidad,
          dispositivo: nuevaCita.dispositivo,
          falla: nuevaCita.falla,
          fecha: nuevaCita.fecha,
          hora: nuevaCita.hora,
          estimado_min: nuevaCita.estimado_min,
          estimado_max: nuevaCita.estimado_max,
          estado: nuevaCita.estado,
          codigo: nuevaCita.codigo,
        })
        .select()
        .single();
      if (dbCita?.id_cita) {
        nuevaCita.id_cita = dbCita.id_cita;
      }
    } catch (err) {
      console.warn("Aviso guardando cita en Supabase:", err);
    }

    return NextResponse.json(
      {
        success: true,
        cita: nuevaCita,
        message: `Cita ${nuevaCita.codigo} agendada para el ${fecha} a las ${hora} h. Ya aparece también en la agenda de tus técnicos.`,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Error en POST /api/taller/agenda:", error);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    getFullTalleres();
    const session = await getServerSession(authOptions);
    const user = session?.user as { id?: string; role?: string } | undefined;
    if (!user?.id || user.role !== "TALLER") {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }

    const tallerId = parseInt(user.id, 10);
    const body = await request.json();

    if (body.action === "ACTUALIZAR_CITA") {
      const idCita = parseInt(String(body.id_cita || ""), 10);
      const estado = String(body.estado || "").toUpperCase();
      const cita = mockStore.citas.find(
        (c) => c.id_cita === idCita && c.id_taller === tallerId
      );
      if (!cita) {
        return NextResponse.json({ error: "Cita no encontrada." }, { status: 404 });
      }
      if (estado !== "CONFIRMADA" && estado !== "COMPLETADA" && estado !== "CANCELADA") {
        return NextResponse.json({ error: "Estado de cita inválido." }, { status: 400 });
      }
      cita.estado = estado;

      try {
        const sb = getServiceSupabase();
        await sb
          .from("citas")
          .update({ estado })
          .eq("id_cita", idCita)
          .eq("id_taller", tallerId);
      } catch (err) {
        console.warn("Aviso actualizando cita en Supabase:", err);
      }

      return NextResponse.json({
        success: true,
        cita,
        message: `Cita ${cita.codigo} marcada como ${estado}.`,
      });
    }

    return NextResponse.json({ error: "Acción inválida" }, { status: 400 });
  } catch (error) {
    console.error("Error en PATCH /api/taller/agenda:", error);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}
