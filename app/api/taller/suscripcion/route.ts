import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import {
  getFullTalleres,
  isTallerSuscripcionActiva,
  mockStore,
  type PlanTaller,
} from "@/lib/mock-data";
import { getServiceSupabase } from "@/lib/supabase";
import { invalidateSyncCache, syncStoreWithSupabase } from "@/lib/supabase-sync";

export const dynamic = "force-dynamic";

const PLAN_PRICES: Record<PlanTaller, { mensual: number; anualMes: number }> = {
  FREE: { mensual: 0, anualMes: 0 },
  PRO: { mensual: 499, anualMes: 399 },
  PARTNER: { mensual: 999, anualMes: 799 },
};

export async function GET() {
  await syncStoreWithSupabase();
  getFullTalleres();
  const session = await getServerSession(authOptions);
  const user = session?.user as { id?: string; role?: string } | undefined;
  if (!user?.id || user.role !== "TALLER") {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const taller = mockStore.talleres.find((t) => t.id_taller === parseInt(user.id!, 10));
  if (!taller) {
    return NextResponse.json({ error: "Taller no encontrado" }, { status: 404 });
  }

  return NextResponse.json(
    {
      suscripcion: taller.suscripcion,
      visibilidadActiva: isTallerSuscripcionActiva(taller),
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}

export async function PATCH(request: Request) {
  try {
    await syncStoreWithSupabase();
    getFullTalleres();
    const session = await getServerSession(authOptions);
    const user = session?.user as { id?: string; role?: string } | undefined;
    if (!user?.id || (user.role !== "TALLER" && user.role !== "ADMIN")) {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }

    const body = await request.json();
    const tallerId =
      user.role === "ADMIN" && body.id_taller
        ? parseInt(String(body.id_taller), 10)
        : parseInt(user.id, 10);

    const taller = mockStore.talleres.find((t) => t.id_taller === tallerId);
    if (!taller) {
      return NextResponse.json({ error: "Taller no encontrado" }, { status: 404 });
    }

    if (body.action === "TOGGLE_RENOVACION") {
      if (!taller.suscripcion || taller.suscripcion.plan === "FREE") {
        return NextResponse.json(
          { error: "Activa un plan Pro o Partner para configurar renovación automática." },
          { status: 400 }
        );
      }
      taller.suscripcion.renovacion_auto = Boolean(body.renovacion_auto);

      try {
        const sb = getServiceSupabase();
        await sb
          .from("suscripciones_taller")
          .update({
            renovacion_auto: taller.suscripcion.renovacion_auto,
          })
          .eq("id_taller", tallerId);
      } catch (err) {
        console.warn("Aviso actualizando suscripción en Supabase:", err);
      }

      invalidateSyncCache();
      return NextResponse.json({
        success: true,
        suscripcion: taller.suscripcion,
        visibilidadActiva: isTallerSuscripcionActiva(taller),
        message: taller.suscripcion.renovacion_auto
          ? "Renovación automática activada para evitar pausas en tus anuncios."
          : "Renovación automática pausada. Tu plan seguirá activo hasta la fecha de corte.",
      });
    }

    if (body.action === "CANCELAR_PLAN" || body.plan === "FREE") {
      taller.suscripcion = {
        plan: "FREE",
        estado: "CANCELADA",
        precio_mensual: 0,
        periodo: "MENSUAL",
        fecha_inicio: null,
        fecha_fin: null,
        renovacion_auto: false,
      };

      try {
        const sb = getServiceSupabase();
        await sb.from("suscripciones_taller").upsert(
          {
            id_taller: tallerId,
            plan: "FREE",
            estado: "CANCELADA",
            precio_mensual: 0,
            periodo: "MENSUAL",
            fecha_inicio: null,
            fecha_fin: null,
            renovacion_auto: false,
          },
          { onConflict: "id_taller" }
        );
      } catch (err) {
        console.warn("Aviso cancelando suscripción en Supabase:", err);
      }

      invalidateSyncCache();
      return NextResponse.json({
        success: true,
        suscripcion: taller.suscripcion,
        visibilidadActiva: false,
        message:
          "Suscripción cancelada. Tu taller sigue visible en el mapa, pero tus anuncios promocionales fueron ocultados del Portal Cliente.",
      });
    }

    const plan: PlanTaller =
      body.plan === "PARTNER" ? "PARTNER" : body.plan === "PRO" ? "PRO" : "FREE";
    const periodo: "MENSUAL" | "ANUAL" = body.periodo === "ANUAL" ? "ANUAL" : "MENSUAL";
    const precio =
      periodo === "ANUAL" ? PLAN_PRICES[plan].anualMes : PLAN_PRICES[plan].mensual;
    const dias = periodo === "ANUAL" ? 365 : 30;
    const now = Date.now();

    taller.suscripcion = {
      plan,
      estado: "ACTIVA",
      precio_mensual: precio,
      periodo,
      fecha_inicio: new Date(now),
      fecha_fin: new Date(now + dias * 86400000),
      renovacion_auto: true,
    };

    // Si reactiva suscripción y tenía anuncios guardados pausados, reactivar hasta el límite del plan
    const misAds = (mockStore.anuncios || []).filter((a) => a.id_taller === tallerId);
    if (misAds.length > 0 && misAds.every((a) => !a.activo)) {
      const limit = plan === "PRO" ? 2 : misAds.length;
      misAds.slice(0, limit).forEach((a) => {
        a.activo = true;
      });
    }

    const metodoPago =
      body.metodo_pago === "Transferencia" ? "Transferencia SPEI" : "Tarjeta";
    const detalleMetodo = body.detalle_metodo
      ? String(body.detalle_metodo).slice(0, 80)
      : metodoPago;

    try {
      const sb = getServiceSupabase();
      await sb.from("suscripciones_taller").upsert(
        {
          id_taller: tallerId,
          plan,
          estado: "ACTIVA",
          precio_mensual: precio,
          periodo,
          fecha_inicio: taller.suscripcion.fecha_inicio?.toISOString(),
          fecha_fin: taller.suscripcion.fecha_fin?.toISOString(),
          renovacion_auto: true,
        },
        { onConflict: "id_taller" }
      );
      await sb.from("pagos_suscripcion").insert({
        id_taller: tallerId,
        plan,
        periodo,
        monto: precio,
        metodo_pago: metodoPago,
        detalle_metodo: detalleMetodo,
        estado: "PAGADO",
      });
      if (misAds.length > 0) {
        const reactivatedIds = misAds.filter((a) => a.activo).map((a) => a.id_anuncio);
        if (reactivatedIds.length > 0) {
          await sb
            .from("anuncios_taller")
            .update({ activo: true })
            .in("id_anuncio", reactivatedIds);
        }
      }
    } catch (err) {
      console.warn("Aviso activando suscripción en Supabase:", err);
    }

    invalidateSyncCache();
    return NextResponse.json({
      success: true,
      suscripcion: taller.suscripcion,
      visibilidadActiva: true,
      message:
        plan === "PARTNER"
          ? "¡Plan Partner activado! Tu taller ya aparece primero con carrusel y anuncios ilimitados para clientes."
          : "¡Plan Pro activado! Tu taller ya tiene insignia Destacado y hasta 2 anuncios activos para clientes.",
    });
  } catch (error) {
    console.error("Error gestionando suscripción:", error);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}
