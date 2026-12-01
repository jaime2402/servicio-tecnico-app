import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import {
  getFullServicios,
  getFullTalleres,
  getNextId,
  getPublicAnunciosForClientes,
  isTallerSuscripcionActiva,
  mockStore,
  type AnuncioTaller,
} from "@/lib/mock-data";
import { getServiceSupabase } from "@/lib/supabase";
import { invalidateSyncCache, syncStoreWithSupabase } from "@/lib/supabase-sync";

export const dynamic = "force-dynamic";

const ALLOWED_CATEGORIES: AnuncioTaller["categoria"][] = [
  "Pantallas",
  "Baterías",
  "Laptops",
  "Consolas",
  "Mantenimiento",
  "General",
];

export async function GET() {
  await syncStoreWithSupabase();
  getFullTalleres();
  const session = await getServerSession(authOptions);
  const user = session?.user as { id?: string; role?: string } | undefined;

  if (!user?.id || !user?.role) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  // Solo clientes reciben el escaparate comercial filtrado por suscripción activa
  if (user.role === "CLIENTE") {
    return NextResponse.json(
      { anuncios: getPublicAnunciosForClientes() },
      { headers: { "Cache-Control": "no-store" } }
    );
  }

  if (user.role === "TALLER") {
    const tallerId = parseInt(user.id, 10);
    const taller = mockStore.talleres.find((t) => t.id_taller === tallerId);
    if (!taller) {
      return NextResponse.json({ error: "Taller no encontrado" }, { status: 404 });
    }
    const misAnuncios = (mockStore.anuncios || [])
      .filter((a) => a.id_taller === tallerId)
      .sort((a, b) => b.creado_en.getTime() - a.creado_en.getTime());

    const resenasDisponibles = getFullServicios()
      .filter((s) => s.id_taller === tallerId)
      .flatMap((s) =>
        s.rese_as.map((r) => ({
          id_resena: r.id_rese_a,
          estrellas: r.estrellas,
          comentario: r.comentario,
          cliente: `${s.usuarios.nom_1} ${s.usuarios.apellido_1[0]}.`,
          equipo: `${s.equipos.marca} ${s.equipos.modelo}`,
        }))
      );

    return NextResponse.json(
      {
        suscripcion: taller.suscripcion,
        visibilidadActiva: isTallerSuscripcionActiva(taller),
        anuncios: misAnuncios,
        resenasDisponibles,
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  }

  if (user.role === "ADMIN") {
    const allAds = (mockStore.anuncios || []).map((a) => {
      const t = mockStore.talleres.find((x) => x.id_taller === a.id_taller);
      return {
        ...a,
        tallerNombre: t?.razon_social || "Taller",
        planTaller: t?.suscripcion?.plan || "FREE",
        suscripcionActiva: isTallerSuscripcionActiva(t),
      };
    });
    return NextResponse.json(
      { anuncios: allAds },
      { headers: { "Cache-Control": "no-store" } }
    );
  }

  return NextResponse.json({ anuncios: [] });
}

export async function POST(request: Request) {
  try {
    await syncStoreWithSupabase();
    getFullTalleres();
    const session = await getServerSession(authOptions);
    const user = session?.user as { id?: string; role?: string } | undefined;
    if (!user?.id || user.role !== "TALLER") {
      return NextResponse.json(
        { error: "Solo el dueño del taller puede publicar anuncios." },
        { status: 403 }
      );
    }

    const tallerId = parseInt(user.id, 10);
    const taller = mockStore.talleres.find((t) => t.id_taller === tallerId);
    if (!taller) {
      return NextResponse.json({ error: "Taller no encontrado" }, { status: 404 });
    }

    const body = await request.json();
    const titulo = String(body.titulo || "").trim();
    const descripcion = String(body.descripcion || "").trim();
    const etiquetaPromo = String(body.etiqueta_promo || "OFERTA ESPECIAL").trim().slice(0, 32);
    const categoriaRaw = String(body.categoria || "General");
    const categoria: AnuncioTaller["categoria"] = ALLOWED_CATEGORIES.includes(
      categoriaRaw as AnuncioTaller["categoria"]
    )
      ? (categoriaRaw as AnuncioTaller["categoria"])
      : "General";
    const imagenUrl =
      String(body.imagen_url || "").trim() || "/images/nosotros/tecnico_reparando.png";
    const diasVigencia = Math.min(60, Math.max(3, parseInt(String(body.dias_vigencia || "15"), 10) || 15));
    const resenaId = body.resena_destacada_id ? parseInt(String(body.resena_destacada_id), 10) : null;

    if (titulo.length < 5 || descripcion.length < 10) {
      return NextResponse.json(
        { error: "Agrega un título (mín. 5 caracteres) y descripción clara (mín. 10 caracteres)." },
        { status: 400 }
      );
    }

    const suscripcionActiva = isTallerSuscripcionActiva(taller);
    const plan = taller.suscripcion?.plan || "FREE";
    if (!Array.isArray(mockStore.anuncios)) mockStore.anuncios = [];

    const activosActuales = mockStore.anuncios.filter(
      (a) => a.id_taller === tallerId && a.activo
    ).length;

    if (suscripcionActiva && plan === "PRO" && activosActuales >= 2) {
      return NextResponse.json(
        {
          error:
            "El Plan Pro permite hasta 2 anuncios activos simultáneos. Pausa uno o mejora al Plan Partner para anuncios ilimitados.",
        },
        { status: 400 }
      );
    }

    const nuevo: AnuncioTaller = {
      id_anuncio: getNextId(mockStore.anuncios, (a) => a.id_anuncio),
      id_taller: tallerId,
      titulo: titulo.slice(0, 100),
      descripcion: descripcion.slice(0, 320),
      etiqueta_promo: etiquetaPromo.toUpperCase(),
      categoria,
      imagen_url: imagenUrl,
      resena_destacada_id: !isNaN(Number(resenaId)) ? resenaId : null,
      vigencia_hasta: new Date(Date.now() + diasVigencia * 86400000),
      activo: suscripcionActiva,
      vistas: 1,
      clics: 0,
      solicitudes: 0,
      creado_en: new Date(),
    };

    mockStore.anuncios.push(nuevo);

    // Persistencia directa en anuncios_taller de Supabase
    try {
      const sb = getServiceSupabase();
      const { data: dbAnuncio } = await sb
        .from("anuncios_taller")
        .insert({
          id_taller: tallerId,
          titulo: nuevo.titulo,
          descripcion: nuevo.descripcion,
          etiqueta_promo: nuevo.etiqueta_promo,
          categoria: nuevo.categoria as any,
          imagen_url: nuevo.imagen_url,
          vigencia_hasta: nuevo.vigencia_hasta.toISOString(),
          activo: nuevo.activo,
        })
        .select()
        .single();
      if (dbAnuncio?.id_anuncio) {
        nuevo.id_anuncio = dbAnuncio.id_anuncio;
      }
    } catch (dbErr) {
      console.warn("Aviso guardando anuncio en Supabase:", dbErr);
    }

    return NextResponse.json(
      {
        success: true,
        anuncio: nuevo,
        publicadoEnVivo: suscripcionActiva,
        message: suscripcionActiva
          ? "Anuncio publicado y visible ahora mismo en el Portal Cliente."
          : "Anuncio guardado como borrador pausado. Activa un plan Pro o Partner para mostrarlo a clientes.",
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Error creando anuncio:", error);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    await syncStoreWithSupabase();
    getFullTalleres();
    const session = await getServerSession(authOptions);
    const user = session?.user as { id?: string; role?: string } | undefined;
    if (!user?.id || !user?.role) {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }

    const body = await request.json();

    // Tracking en lote de impresiones desde Portal Cliente
    if (body.action === "REGISTRAR_VISTAS" && Array.isArray(body.ids)) {
      const uniqueIds = Array.from(
        new Set(
          body.ids
            .map((x: unknown) => parseInt(String(x), 10))
            .filter((n: number) => !isNaN(n) && n > 0)
        )
      ) as number[];
      const sb = getServiceSupabase();
      await Promise.all(
        uniqueIds.map(async (adId) => {
          const ad = (mockStore.anuncios || []).find((a) => a.id_anuncio === adId);
          if (!ad) return;
          ad.vistas += 1;
          try {
            await sb
              .from("anuncios_taller")
              .update({ vistas: ad.vistas })
              .eq("id_anuncio", adId);
          } catch {
            // silencioso
          }
        })
      );
      invalidateSyncCache();
      return NextResponse.json({ success: true, count: uniqueIds.length });
    }

    const idAnuncio = parseInt(String(body.id_anuncio || ""), 10);
    const anuncio = (mockStore.anuncios || []).find((a) => a.id_anuncio === idAnuncio);
    if (!anuncio) {
      return NextResponse.json({ error: "Anuncio no encontrado" }, { status: 404 });
    }

    // Tracking de clics/vistas/solicitudes desde Portal Cliente (persistido en Supabase)
    if (body.action === "REGISTRAR_CLIC") {
      anuncio.clics += 1;
      try {
        const sb = getServiceSupabase();
        await sb
          .from("anuncios_taller")
          .update({ clics: anuncio.clics })
          .eq("id_anuncio", idAnuncio);
      } catch {
        // silencioso
      }
      invalidateSyncCache();
      return NextResponse.json({ success: true, clics: anuncio.clics });
    }
    if (body.action === "REGISTRAR_VISTA") {
      anuncio.vistas += 1;
      try {
        const sb = getServiceSupabase();
        await sb
          .from("anuncios_taller")
          .update({ vistas: anuncio.vistas })
          .eq("id_anuncio", idAnuncio);
      } catch {
        // silencioso
      }
      invalidateSyncCache();
      return NextResponse.json({ success: true, vistas: anuncio.vistas });
    }
    if (body.action === "REGISTRAR_SOLICITUD") {
      anuncio.solicitudes += 1;
      try {
        const sb = getServiceSupabase();
        await sb
          .from("anuncios_taller")
          .update({ solicitudes: anuncio.solicitudes })
          .eq("id_anuncio", idAnuncio);
      } catch {
        // silencioso
      }
      invalidateSyncCache();
      return NextResponse.json({ success: true, solicitudes: anuncio.solicitudes });
    }

    // Acciones administrativas del dueño de taller o superadmin
    if (user.role === "TALLER" && anuncio.id_taller !== parseInt(user.id, 10)) {
      return NextResponse.json({ error: "No puedes modificar anuncios de otro taller" }, { status: 403 });
    }
    if (user.role !== "TALLER" && user.role !== "ADMIN") {
      return NextResponse.json({ error: "Acceso denegado" }, { status: 403 });
    }

    if (body.action === "TOGGLE_ACTIVO") {
      const taller = mockStore.talleres.find((t) => t.id_taller === anuncio.id_taller);
      const nextActivo = !anuncio.activo;
      if (nextActivo && user.role === "TALLER") {
        if (!isTallerSuscripcionActiva(taller)) {
          return NextResponse.json(
            { error: "Activa una suscripción Pro o Partner para publicar anuncios." },
            { status: 400 }
          );
        }
        const activosOtros = (mockStore.anuncios || []).filter(
          (a) => a.id_taller === anuncio.id_taller && a.activo && a.id_anuncio !== anuncio.id_anuncio
        ).length;
        if (taller?.suscripcion?.plan === "PRO" && activosOtros >= 2) {
          return NextResponse.json(
            { error: "Tu Plan Pro permite máximo 2 anuncios activos a la vez." },
            { status: 400 }
          );
        }
      }
      anuncio.activo = nextActivo;

      try {
        const sb = getServiceSupabase();
        await sb.from("anuncios_taller").update({ activo: nextActivo }).eq("id_anuncio", idAnuncio);
      } catch (err) {
        console.warn("Aviso actualizando anuncio en Supabase:", err);
      }

      return NextResponse.json({ success: true, anuncio });
    }

    return NextResponse.json({ error: "Acción inválida" }, { status: 400 });
  } catch (error) {
    console.error("Error actualizando anuncio:", error);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  await syncStoreWithSupabase();
  getFullTalleres();
  const session = await getServerSession(authOptions);
  const user = session?.user as { id?: string; role?: string } | undefined;
  if (!user?.id || (user.role !== "TALLER" && user.role !== "ADMIN")) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const idAnuncio = parseInt(searchParams.get("id") || "", 10);
  const idx = (mockStore.anuncios || []).findIndex((a) => a.id_anuncio === idAnuncio);
  if (idx === -1) {
    return NextResponse.json({ error: "Anuncio no encontrado" }, { status: 404 });
  }

  const target = mockStore.anuncios![idx];
  if (user.role === "TALLER" && target.id_taller !== parseInt(user.id, 10)) {
    return NextResponse.json({ error: "Acceso denegado" }, { status: 403 });
  }

  mockStore.anuncios!.splice(idx, 1);

  try {
    const sb = getServiceSupabase();
    await sb.from("anuncios_taller").delete().eq("id_anuncio", idAnuncio);
  } catch (err) {
    console.warn("Aviso eliminando anuncio en Supabase:", err);
  }

  return NextResponse.json({ success: true });
}
