import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { getNextId, mockStore, type Taller } from "@/lib/mock-data";
import { getServiceSupabase } from "@/lib/supabase";
import { invalidateSyncCache, syncStoreWithSupabase } from "@/lib/supabase-sync";
import { validateWorkshopDateTime } from "@/lib/workshop-hours";

export const dynamic = "force-dynamic";

function sanitizeTallerForCita(t?: Taller | null) {
  if (!t) return null;
  return {
    id_taller: t.id_taller,
    razon_social: t.razon_social,
    horario: t.horario || "Lun–Sáb 09:00 – 19:00",
    telefono: t.telefono || null,
    servicio_domicilio: Boolean(t.servicio_domicilio),
    abierto: t.abierto ?? true,
  };
}

export async function GET() {
  await syncStoreWithSupabase();
  const session = await getServerSession(authOptions);
  const user = session?.user as { id?: string; role?: string } | undefined;
  if (!user?.id || !user.role) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
  if (user.role !== "CLIENTE" && user.role !== "ADMIN") {
    return NextResponse.json({ error: "Acceso denegado" }, { status: 403 });
  }

  const userId = parseInt(user.id, 10);
  const citas = (mockStore.citas || [])
    .filter((c) => user.role === "ADMIN" || c.id_usuario === userId)
    .map((c) => ({
      ...c,
      taller: sanitizeTallerForCita(
        mockStore.talleres.find((t) => t.id_taller === c.id_taller)
      ),
    }));

  return NextResponse.json({ citas }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  try {
    await syncStoreWithSupabase();
    const session = await getServerSession(authOptions);
    const user = session?.user as { id?: string; role?: string } | undefined;
    if (!user?.id || !user.role) {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }
    if (user.role !== "CLIENTE" && user.role !== "ADMIN") {
      return NextResponse.json({ error: "Solo clientes pueden agendar citas en este portal." }, { status: 403 });
    }

    const userId = parseInt(user.id, 10);
    const body = await request.json();

    const {
      id_taller,
      modalidad,
      dispositivo,
      falla,
      fecha,
      hora,
      estimado_min,
      estimado_max,
    } = body;

    if (!id_taller || !modalidad || !dispositivo || !falla || !fecha || !hora) {
      return NextResponse.json(
        { error: "Faltan datos para agendar la cita" },
        { status: 400 }
      );
    }

    const parsedTallerId = parseInt(String(id_taller), 10);
    const tallerObjetivo = mockStore.talleres.find(
      (t) => t.id_taller === parsedTallerId
    );
    const hoursCheck = validateWorkshopDateTime(
      tallerObjetivo?.horario,
      String(hora).trim(),
      String(fecha).trim()
    );
    if (!hoursCheck.valid) {
      return NextResponse.json(
        { error: hoursCheck.reason || "Horario fuera de recepción del taller." },
        { status: 400 }
      );
    }

    if (!mockStore.citas) mockStore.citas = [];

    const nextId = getNextId(mockStore.citas, (c) => c.id_cita);
    const nuevaCita = {
      id_cita: nextId,
      id_usuario: userId,
      id_taller: parseInt(String(id_taller), 10),
      modalidad,
      dispositivo: String(dispositivo).trim(),
      falla: String(falla).trim(),
      fecha: String(fecha).trim(),
      hora: String(hora).trim(),
      estimado_min: Number(estimado_min) || 500,
      estimado_max: Number(estimado_max) || 1200,
      estado: "CONFIRMADA" as const,
      codigo: `LFX-CITA-${new Date().getFullYear()}-${String(nextId).padStart(2, "0")}`,
      creada_en: new Date(),
    };

    mockStore.citas.unshift(nuevaCita);

    // Persistencia directa en Supabase
    try {
      const sb = getServiceSupabase();
      const { data: dbCita } = await sb
        .from("citas")
        .insert({
          id_usuario: userId,
          id_taller: nuevaCita.id_taller,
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
      invalidateSyncCache();
    } catch (dbErr) {
      console.warn("Aviso guardando cita en Supabase:", dbErr);
    }

    return NextResponse.json(
      {
        cita: {
          ...nuevaCita,
          taller: sanitizeTallerForCita(
            mockStore.talleres.find((t) => t.id_taller === nuevaCita.id_taller)
          ),
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Error al crear cita:", error);
    return NextResponse.json({ error: "Error interno al agendar cita" }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  await syncStoreWithSupabase();
  const session = await getServerSession(authOptions);
  const user = session?.user as { id?: string; role?: string } | undefined;
  if (!user?.id || !user.role) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
  if (user.role !== "CLIENTE" && user.role !== "ADMIN" && user.role !== "TALLER") {
    return NextResponse.json({ error: "Acceso denegado" }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const id = parseInt(searchParams.get("id") || "", 10);
  if (isNaN(id)) {
    return NextResponse.json({ error: "ID inválido" }, { status: 400 });
  }

  const target = (mockStore.citas || []).find((c) => c.id_cita === id);
  if (!target) {
    return NextResponse.json({ error: "Cita no encontrada" }, { status: 404 });
  }

  const userId = parseInt(user.id, 10);
  const allowed =
    user.role === "ADMIN" ||
    (user.role === "CLIENTE" && target.id_usuario === userId) ||
    (user.role === "TALLER" && target.id_taller === userId);

  if (!allowed) {
    return NextResponse.json({ error: "Acceso denegado" }, { status: 403 });
  }

  mockStore.citas = (mockStore.citas || []).filter((c) => c.id_cita !== id);

  try {
    const sb = getServiceSupabase();
    await sb.from("citas").delete().eq("id_cita", id);
  } catch (err) {
    console.warn("Aviso eliminando cita en Supabase:", err);
  }

  return NextResponse.json({ ok: true });
}
