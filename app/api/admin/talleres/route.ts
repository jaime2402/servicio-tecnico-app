import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import {
  getFullServicios,
  getFullTalleres,
  getNextId,
  mockStore,
  type PlanTaller,
} from "@/lib/mock-data";
import { getServiceSupabase } from "@/lib/supabase";
import { invalidateSyncCache, syncStoreWithSupabase } from "@/lib/supabase-sync";
import { hashPassword } from "@/lib/password";

export const dynamic = "force-dynamic";

export async function GET() {
  await syncStoreWithSupabase();
  const session = await getServerSession(authOptions);
  const user = session?.user as { id?: string; role?: string } | undefined;
  if (!user?.id || user.role !== "ADMIN") {
    return NextResponse.json({ error: "No autorizado" }, { status: 403 });
  }

  const talleres = getFullTalleres();
  const servicios = getFullServicios();

  const items = talleres.map((t) => {
    const tallerServs = servicios.filter((s) => s.id_taller === t.id_taller);
    const ordenesActivas = tallerServs.filter((s) => {
      const st = (s.historial_estados[0]?.estado || "RECIBIDO").toUpperCase();
      return st !== "CANCELADO" && st !== "FINALIZADO" && st !== "COMPLETADO";
    }).length;
    const ingresosLiquidados = tallerServs
      .filter((s) => s.pagado)
      .reduce((acc, s) => acc + Number(s.costo_total || 0), 0);

    return {
      ...t,
      ordenes_totales: tallerServs.length,
      ordenes_activas: ordenesActivas,
      ingresos_liquidados: ingresosLiquidados,
    };
  });

  return NextResponse.json(
    { talleres: items },
    { headers: { "Cache-Control": "no-store" } }
  );
}

export async function POST(request: Request) {
  try {
    getFullTalleres();
    const session = await getServerSession(authOptions);
    const user = session?.user as { id?: string; role?: string } | undefined;
    if (!user?.id || user.role !== "ADMIN") {
      return NextResponse.json(
        { error: "Solo un administrador central puede dar de alta sucursales." },
        { status: 403 }
      );
    }

    const body = await request.json();
    const razonSocial = String(body.razon_social || "").trim();
    const rfc = String(body.rfc || "").trim().toUpperCase();
    const nombreDueno = String(body.nombre_dueno || "").trim();
    const emailDueno = String(body.email_dueno || "").trim().toLowerCase();
    const passwordDueno = String(body.password_dueno || "").trim();
    const telefono = String(body.telefono || "").trim() || "993 000 0000";
    const calleNumero = String(body.calle_numero || "").trim();
    const coordenadasGps =
      String(body.coordenadas_gps || "").trim() || "17.9945, -92.9362";
    const planInicial: PlanTaller =
      body.plan === "PARTNER" ? "PARTNER" : body.plan === "PRO" ? "PRO" : "FREE";

    if (!razonSocial || !rfc || !emailDueno || !calleNumero) {
      return NextResponse.json(
        { error: "Completa razón social, RFC, correo del titular y dirección." },
        { status: 400 }
      );
    }

    if (passwordDueno.length < 6) {
      return NextResponse.json(
        { error: "La contraseña debe tener al menos 6 caracteres." },
        { status: 400 }
      );
    }

    const emailTaken =
      mockStore.usuarios.some((u) => u.email.toLowerCase() === emailDueno) ||
      mockStore.tecnicos.some((t) => t.email.toLowerCase() === emailDueno) ||
      mockStore.admins.some((a) => a.email.toLowerCase() === emailDueno) ||
      mockStore.talleres.some((tal) => tal.email_dueno?.toLowerCase() === emailDueno);

    if (emailTaken) {
      return NextResponse.json(
        { error: "Ese correo electrónico ya pertenece a otra cuenta en LinkFix." },
        { status: 409 }
      );
    }

    const nuevaDirId = getNextId(mockStore.direcciones, (d) => d.id_direccion);
    mockStore.direcciones.push({
      id_direccion: nuevaDirId,
      id_usuario: null,
      calle_numero: calleNumero,
      colonia: "Villahermosa",
      coordenadas_gps: coordenadasGps,
    });

    const nuevoId = getNextId(mockStore.talleres, (t) => t.id_taller);
    const codeSuffix = String(1000 + ((nuevoId * 3571) % 8999));
    const now = Date.now();
    const precio =
      planInicial === "PARTNER" ? 999 : planInicial === "PRO" ? 499 : 0;

    const hashedPasswordDueno = hashPassword(passwordDueno);

    const nuevoTaller = {
      id_taller: nuevoId,
      razon_social: razonSocial,
      rfc,
      documentos_validos: true,
      id_direccion: nuevaDirId,
      rating_promedio_calculado: 0,
      horario: "Lun–Sáb 09:00 – 19:00",
      telefono,
      tiempo_espera: "~35 min",
      especialidades: ["Soporte General", "Pantallas y Baterías"],
      servicio_domicilio: true,
      abierto: true,
      descripcion: "Centro de servicio técnico verificado por LinkFix HQ.",
      email_dueno: emailDueno,
      password_dueno: hashedPasswordDueno,
      nombre_dueno: nombreDueno || razonSocial,
      codigo_invitacion: `LFX-TAL-${codeSuffix}`,
      suscripcion: {
        plan: planInicial,
        estado: "ACTIVA" as const,
        precio_mensual: precio,
        periodo: "MENSUAL" as const,
        fecha_inicio: planInicial === "FREE" ? null : new Date(now),
        fecha_fin: planInicial === "FREE" ? null : new Date(now + 30 * 86400000),
        renovacion_auto: planInicial !== "FREE",
      },
    };

    mockStore.talleres.push(nuevoTaller);

    // Persistir sucursal y suscripción en Supabase
    try {
      const sb = getServiceSupabase();
      const { data: dbDir } = await sb
        .from("direcciones")
        .insert({
          calle_numero: calleNumero,
          colonia: "Villahermosa",
          coordenadas_gps: coordenadasGps,
        })
        .select()
        .single();

      const { data: dbTaller } = await sb
        .from("talleres")
        .insert({
          razon_social: razonSocial,
          rfc,
          documentos_validos: true,
          id_direccion: dbDir?.id_direccion || nuevaDirId,
          telefono,
          tiempo_espera: "~35 min",
          especialidades: nuevoTaller.especialidades,
          servicio_domicilio: true,
          abierto: true,
          descripcion: nuevoTaller.descripcion,
          email_dueno: emailDueno,
          password_dueno: hashedPasswordDueno,
          codigo_invitacion: nuevoTaller.codigo_invitacion,
        })
        .select()
        .single();

      if (dbTaller?.id_taller) {
        nuevoTaller.id_taller = dbTaller.id_taller;
        await sb.from("suscripciones_taller").upsert(
          {
            id_taller: dbTaller.id_taller,
            plan: planInicial,
            estado: "ACTIVA",
            precio_mensual: precio,
            periodo: "MENSUAL",
            fecha_inicio: planInicial === "FREE" ? null : new Date(now).toISOString(),
            fecha_fin: planInicial === "FREE" ? null : new Date(now + 30 * 86400000).toISOString(),
            renovacion_auto: planInicial !== "FREE",
          },
          { onConflict: "id_taller" }
        );
      }
    } catch (err) {
      console.warn("Aviso insertando taller en Supabase:", err);
    }

    return NextResponse.json(
      {
        success: true,
        message: `Sucursal "${razonSocial}" dada de alta y verificada en la red.`,
        taller: { ...nuevoTaller, password_dueno: undefined },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Error creando sucursal desde Admin:", error);
    return NextResponse.json({ error: "Error interno del servidor" }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    await syncStoreWithSupabase();
    getFullTalleres();
    const session = await getServerSession(authOptions);
    const user = session?.user as { id?: string; role?: string } | undefined;
    if (!user?.id || user.role !== "ADMIN") {
      return NextResponse.json({ error: "No autorizado" }, { status: 403 });
    }

    const body = await request.json();
    const idTaller = parseInt(String(body.id_taller || ""), 10);
    const taller = mockStore.talleres.find((t) => t.id_taller === idTaller);
    if (!taller) {
      return NextResponse.json({ error: "Sucursal no encontrada" }, { status: 404 });
    }

    if (body.action === "APROBAR_KYB") {
      taller.documentos_validos = true;
      taller.abierto = true;
      const nextKyb = {
        ...(taller.kyb_expediente || {}),
        estado: "APROBADO" as const,
        motivo_rechazo: null,
        fecha_revision: new Date().toISOString(),
      };
      taller.kyb_expediente = nextKyb;

      try {
        const sb = getServiceSupabase();
        await sb
          .from("talleres")
          .update({
            documentos_validos: true,
            abierto: true,
            kyb_expediente: nextKyb as unknown as never,
          })
          .eq("id_taller", idTaller);
        await sb.from("notificaciones").insert({
          usuario_id: idTaller,
          role: "TALLER",
          titulo: "Expediente KYB aprobado",
          mensaje: `Tu taller ${taller.razon_social} fue verificado por LinkFix HQ y ya es visible en el mapa de clientes.`,
          tipo: "SUCCESS",
          leida: false,
          url_destino: "/taller/configuracion",
        });
        invalidateSyncCache();
      } catch (err) {
        console.warn("Aviso aprobando KYB en Supabase:", err);
      }

      return NextResponse.json({
        success: true,
        documentos_validos: true,
        abierto: true,
        kyb_expediente: nextKyb,
        message: `${taller.razon_social} fue aprobado y publicado en el mapa de clientes.`,
      });
    }

    if (body.action === "RECHAZAR_KYB") {
      const motivo = String(body.motivo_rechazo || "").trim();
      if (motivo.length < 5) {
        return NextResponse.json(
          { error: "Indica el motivo del rechazo (mínimo 5 caracteres)." },
          { status: 400 }
        );
      }
      taller.documentos_validos = false;
      taller.abierto = false;
      const nextKyb = {
        ...(taller.kyb_expediente || {}),
        estado: "RECHAZADO" as const,
        motivo_rechazo: motivo,
        fecha_revision: new Date().toISOString(),
      };
      taller.kyb_expediente = nextKyb;

      try {
        const sb = getServiceSupabase();
        await sb
          .from("talleres")
          .update({
            documentos_validos: false,
            abierto: false,
            kyb_expediente: nextKyb as unknown as never,
          })
          .eq("id_taller", idTaller);
        await sb.from("notificaciones").insert({
          usuario_id: idTaller,
          role: "TALLER",
          titulo: "Expediente KYB rechazado",
          mensaje: `Solicitud denegada: ${motivo}`,
          tipo: "ERROR",
          leida: false,
          url_destino: "/taller/soporte",
        });
        invalidateSyncCache();
      } catch (err) {
        console.warn("Aviso rechazando KYB en Supabase:", err);
      }

      return NextResponse.json({
        success: true,
        documentos_validos: false,
        abierto: false,
        kyb_expediente: nextKyb,
        message: `Solicitud de ${taller.razon_social} denegada.`,
      });
    }

    if (body.action === "TOGGLE_DOCUMENTOS") {
      taller.documentos_validos = !taller.documentos_validos;
      try {
        const sb = getServiceSupabase();
        await sb.from("talleres").update({ documentos_validos: taller.documentos_validos }).eq("id_taller", idTaller);
      } catch (err) {
        console.warn("Aviso actualizando documentos_validos en Supabase:", err);
      }
      return NextResponse.json({
        success: true,
        documentos_validos: taller.documentos_validos,
        message: taller.documentos_validos
          ? `Documentación fiscal y KYB validada para ${taller.razon_social}.`
          : `Validación documental en revisión para ${taller.razon_social}.`,
      });
    }

    if (body.action === "TOGGLE_ABIERTO") {
      taller.abierto = !(taller.abierto ?? true);
      try {
        const sb = getServiceSupabase();
        await sb.from("talleres").update({ abierto: taller.abierto }).eq("id_taller", idTaller);
      } catch (err) {
        console.warn("Aviso actualizando abierto en Supabase:", err);
      }
      return NextResponse.json({
        success: true,
        abierto: taller.abierto,
        message: taller.abierto
          ? `${taller.razon_social} figura ahora como Abierto en la red.`
          : `${taller.razon_social} fue marcado como Pausado / Cerrado temporalmente.`,
      });
    }

    if (body.action === "TOGGLE_DOMICILIO") {
      taller.servicio_domicilio = !taller.servicio_domicilio;
      try {
        const sb = getServiceSupabase();
        await sb.from("talleres").update({ servicio_domicilio: taller.servicio_domicilio }).eq("id_taller", idTaller);
      } catch (err) {
        console.warn("Aviso actualizando servicio_domicilio en Supabase:", err);
      }
      return NextResponse.json({
        success: true,
        servicio_domicilio: taller.servicio_domicilio,
        message: taller.servicio_domicilio
          ? `Servicio a domicilio habilitado para ${taller.razon_social}.`
          : `Servicio a domicilio desactivado para ${taller.razon_social}.`,
      });
    }

    return NextResponse.json({ error: "Acción no reconocida" }, { status: 400 });
  } catch (error) {
    console.error("Error actualizando sucursal desde Admin:", error);
    return NextResponse.json({ error: "Error interno del servidor" }, { status: 500 });
  }
}
