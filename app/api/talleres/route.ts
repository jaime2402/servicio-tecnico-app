import { NextResponse } from "next/server";
import {
  getConfigPlataforma,
  getFullTalleres,
  getNextId,
  mockStore,
  type KybExpediente,
} from "@/lib/mock-data";
import { getServiceSupabase } from "@/lib/supabase";
import { invalidateSyncCache, syncStoreWithSupabase } from "@/lib/supabase-sync";
import { hashPassword } from "@/lib/password";

interface KybDocInput {
  dataUrl?: string;
  name?: string;
}

async function uploadKybDocToStorage(
  sb: ReturnType<typeof getServiceSupabase>,
  prefix: string,
  doc?: KybDocInput | null
): Promise<{ url: string; nombre: string }> {
  const fallbackName = String(doc?.name || "documento").trim() || "documento";
  const dataUrl = String(doc?.dataUrl || "").trim();
  if (!dataUrl) return { url: "", nombre: fallbackName };

  const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
  if (!match) {
    return { url: dataUrl, nombre: fallbackName };
  }

  try {
    const contentType = match[1];
    const buffer = Buffer.from(match[2], "base64");
    const safeName = fallbackName.replace(/[^a-zA-Z0-9._-]/g, "_");
    const filePath = `kyb/${prefix}-${Date.now()}-${safeName}`;
    const { error: uploadError } = await sb.storage
      .from("comprobantes")
      .upload(filePath, buffer, { contentType, upsert: false });

    if (!uploadError) {
      const { data: pub } = sb.storage.from("comprobantes").getPublicUrl(filePath);
      if (pub?.publicUrl) {
        return { url: pub.publicUrl, nombre: fallbackName };
      }
    }
  } catch {
    // Fallback al dataUrl si Storage falla
  }
  return { url: dataUrl, nombre: fallbackName };
}

export async function POST(req: Request) {
  try {
    await syncStoreWithSupabase();
    if (!getConfigPlataforma().registro_talleres_abierto) {
      return NextResponse.json(
        {
          error:
            "El auto-registro de nuevos talleres está pausado temporalmente por LinkFix HQ.",
        },
        { status: 403 }
      );
    }

    const {
      razon_social,
      rfc,
      direccion,
      latitud,
      longitud,
      telefono,
      horario,
      servicio_domicilio,
      especialidades,
      email_dueno,
      password_dueno,
      nombre_dueno,
      tipo_persona,
      clabe,
      kyb_docs,
    } = await req.json();

    const cleanRazon = String(razon_social || "").trim();
    const cleanDireccion = String(direccion || "").trim();
    const cleanRfc = String(rfc || "").trim().toUpperCase();
    const cleanTel = String(telefono || "").trim();
    const cleanEmail = String(email_dueno || "").trim().toLowerCase();
    const cleanPass = String(password_dueno || "").trim();
    const cleanDueno = String(nombre_dueno || "").trim();

    if (!cleanRazon || !cleanDireccion || !latitud || !longitud) {
      return NextResponse.json({ error: "Faltan datos obligatorios del taller" }, { status: 400 });
    }
    if (!cleanEmail || cleanPass.length < 6) {
      return NextResponse.json(
        { error: "Ingresa el correo y contraseña (mínimo 6 caracteres) para tu cuenta de Portal Taller." },
        { status: 400 }
      );
    }

    if (cleanEmail) {
      const emailTaken =
        mockStore.talleres.some((t) => t.email_dueno?.toLowerCase() === cleanEmail) ||
        mockStore.usuarios.some((u) => u.email.toLowerCase() === cleanEmail) ||
        mockStore.tecnicos.some((t) => t.email.toLowerCase() === cleanEmail) ||
        mockStore.admins.some((a) => a.email.toLowerCase() === cleanEmail);
      if (emailTaken) {
        return NextResponse.json(
          { error: "Ese correo ya está registrado en LinkFix." },
          { status: 400 }
        );
      }
    }

    if (!cleanRfc || !/^[A-ZÑ&]{3,4}\d{6}[A-Z0-9]{3}$/.test(cleanRfc)) {
      return NextResponse.json(
        { error: "Ingresa un RFC válido del negocio (12 o 13 caracteres alfanuméricos)." },
        { status: 400 }
      );
    }

    const cleanClabe = String(clabe || "").replace(/\D/g, "");
    if (cleanClabe && cleanClabe.length !== 18) {
      return NextResponse.json(
        { error: "La cuenta bancaria interbancaria debe tener exactamente 18 dígitos." },
        { status: 400 }
      );
    }

    const docs = (kyb_docs || {}) as {
      csf?: KybDocInput;
      ine?: KybDocInput;
      comprobante_domicilio?: KybDocInput;
      fachada?: KybDocInput;
    };

    if (
      !docs.csf?.dataUrl ||
      !docs.ine?.dataUrl ||
      !docs.comprobante_domicilio?.dataUrl ||
      !docs.fachada?.dataUrl
    ) {
      return NextResponse.json(
        {
          error:
            "Debes adjuntar los 4 documentos de verificación KYB: Constancia Fiscal (SAT), INE, Comprobante de domicilio y Foto de fachada.",
        },
        { status: 400 }
      );
    }

    const nuevaDireccion = {
      id_direccion: getNextId(mockStore.direcciones, (d) => d.id_direccion),
      id_usuario: null,
      calle_numero: cleanDireccion,
      colonia: null,
      coordenadas_gps: `${latitud},${longitud}`,
    };
    mockStore.direcciones.push(nuevaDireccion);

    const parsedEspecialidades = Array.isArray(especialidades) && especialidades.length > 0
      ? especialidades.map((e: unknown) => String(e).trim()).filter(Boolean)
      : ["Laptops", "Smartphones"];

    const nextTallerId = getNextId(mockStore.talleres, (t) => t.id_taller);
    const slug = cleanRazon
      .replace(/[^a-zA-Z0-9]/g, "")
      .toUpperCase()
      .slice(0, 6) || "TALLER";

    const hashedPasswordDueno = cleanEmail ? hashPassword(cleanPass) : undefined;
    const sb = getServiceSupabase();
    const docPrefix = `${slug}-${nextTallerId}`;
    const [csfUp, ineUp, domUp, facUp] = await Promise.all([
      uploadKybDocToStorage(sb, `${docPrefix}-csf`, docs.csf),
      uploadKybDocToStorage(sb, `${docPrefix}-ine`, docs.ine),
      uploadKybDocToStorage(sb, `${docPrefix}-dom`, docs.comprobante_domicilio),
      uploadKybDocToStorage(sb, `${docPrefix}-fachada`, docs.fachada),
    ]);

    const kybExpediente: KybExpediente = {
      estado: "PENDIENTE",
      tipo_persona: tipo_persona === "MORAL" ? "MORAL" : "FISICA",
      clabe: cleanClabe || undefined,
      csf_url: csfUp.url,
      csf_nombre: csfUp.nombre,
      ine_url: ineUp.url,
      ine_nombre: ineUp.nombre,
      comprobante_domicilio_url: domUp.url,
      comprobante_domicilio_nombre: domUp.nombre,
      fachada_url: facUp.url,
      fachada_nombre: facUp.nombre,
      motivo_rechazo: null,
      fecha_envio: new Date().toISOString(),
      fecha_revision: null,
    };

    const nuevoTaller = {
      id_taller: nextTallerId,
      razon_social: cleanRazon,
      rfc: cleanRfc || "XAXX010101000",
      documentos_validos: false,
      id_direccion: nuevaDireccion.id_direccion,
      rating_promedio_calculado: 0,
      telefono: cleanTel || undefined,
      horario: String(horario || "").trim() || "Lun–Sáb 09:00 – 19:00",
      tiempo_espera: "15 min",
      especialidades: parsedEspecialidades,
      servicio_domicilio: Boolean(servicio_domicilio),
      abierto: false,
      email_dueno: cleanEmail || undefined,
      password_dueno: hashedPasswordDueno,
      nombre_dueno: cleanDueno || "Encargado de sucursal",
      codigo_invitacion: `LFX-${slug}-${String(nextTallerId).padStart(2, "0")}26`,
      kyb_expediente: kybExpediente,
      suscripcion: {
        plan: "FREE" as const,
        estado: "CANCELADA" as const,
        precio_mensual: 0,
        periodo: "MENSUAL" as const,
        fecha_inicio: null,
        fecha_fin: null,
        renovacion_auto: false,
      },
    };
    mockStore.talleres.push(nuevoTaller);

    // Persistir directamente en base de datos Supabase
    try {
      const { data: dbDir } = await sb
        .from("direcciones")
        .insert({
          calle_numero: nuevaDireccion.calle_numero,
          coordenadas_gps: nuevaDireccion.coordenadas_gps,
        })
        .select("id_direccion")
        .single();

      const finalDirId = dbDir?.id_direccion || nuevaDireccion.id_direccion;
      const { data: dbTaller } = await sb
        .from("talleres")
        .insert({
          razon_social: nuevoTaller.razon_social,
          rfc: nuevoTaller.rfc,
          documentos_validos: false,
          rating_promedio_calculado: 0,
          id_direccion: finalDirId,
          telefono: nuevoTaller.telefono,
          horario: nuevoTaller.horario,
          especialidades: nuevoTaller.especialidades,
          servicio_domicilio: nuevoTaller.servicio_domicilio,
          abierto: false,
          email_dueno: nuevoTaller.email_dueno,
          password_dueno: nuevoTaller.password_dueno,
          nombre_dueno: nuevoTaller.nombre_dueno,
          codigo_invitacion: nuevoTaller.codigo_invitacion,
          kyb_expediente: kybExpediente as unknown as never,
        })
        .select()
        .single();

      if (dbTaller?.id_taller) {
        nuevoTaller.id_taller = dbTaller.id_taller;
        await sb.from("notificaciones").insert({
          usuario_id: 1,
          role: "ADMIN",
          titulo: "Nueva solicitud KYB de taller",
          mensaje: `${nuevoTaller.razon_social} envió su expediente fiscal y documentos para validación.`,
          tipo: "INFO",
          leida: false,
          url_destino: "/admin/talleres",
        });
      }
      invalidateSyncCache();
    } catch (dbErr) {
      console.warn("Aviso guardando taller en Supabase:", dbErr);
    }

    return NextResponse.json(
      {
        message: "Taller creado exitosamente",
        taller: { ...nuevoTaller, password_dueno: undefined },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Error al registrar taller:", error);
    return NextResponse.json({ error: "Error interno del servidor." }, { status: 500 });
  }
}

export async function GET() {
  try {
    const sb = getServiceSupabase();
    const [{ data: dbTalleres, error }, { data: dbResenas }, { data: dbAnuncios }] = await Promise.all([
      sb
        .from("talleres")
        .select("*, direcciones(*), suscripciones_taller(*)")
        .eq("abierto", true)
        .eq("documentos_validos", true)
        .order("rating_promedio_calculado", { ascending: false }),
      sb.from("resenas").select("id_taller, estrellas"),
      sb.from("anuncios_taller").select("id_anuncio, id_taller, titulo, etiqueta_promo, activo"),
    ]);

    if (!error && dbTalleres && dbTalleres.length > 0) {
      const statsByTaller = new Map<number, { sum: number; count: number }>();
      for (const r of dbResenas || []) {
        const tid = Number((r as { id_taller?: number }).id_taller);
        const stars = Number((r as { estrellas?: number }).estrellas || 0);
        if (!tid || stars <= 0) continue;
        const curr = statsByTaller.get(tid) || { sum: 0, count: 0 };
        curr.sum += stars;
        curr.count += 1;
        statsByTaller.set(tid, curr);
      }

      const activeAdsByTaller = new Map<
        number,
        { id_anuncio: number; titulo: string; etiqueta_promo: string }[]
      >();
      for (const ad of dbAnuncios || []) {
        const a = ad as {
          id_anuncio: number;
          id_taller: number;
          titulo: string;
          etiqueta_promo: string;
          activo?: boolean;
        };
        if (!a.activo) continue;
        const list = activeAdsByTaller.get(a.id_taller) || [];
        list.push({
          id_anuncio: a.id_anuncio,
          titulo: a.titulo,
          etiqueta_promo: a.etiqueta_promo || "OFERTA",
        });
        activeAdsByTaller.set(a.id_taller, list);
      }

      interface DbTallerRow {
        id_taller: number;
        razon_social: string;
        rfc: string;
        horario?: string | null;
        telefono?: string | null;
        tiempo_espera?: string | null;
        especialidades?: string[] | null;
        servicio_domicilio?: boolean | null;
        abierto?: boolean | null;
        direcciones?: {
          calle_numero?: string | null;
          colonia?: string | null;
          coordenadas_gps?: string | null;
        } | null;
        suscripciones_taller?:
          | { plan?: string; estado?: string; fecha_fin?: string | null }
          | { plan?: string; estado?: string; fecha_fin?: string | null }[]
          | null;
      }

      const formatted = (dbTalleres as unknown as DbTallerRow[]).map((t) => {
        const sub = Array.isArray(t.suscripciones_taller)
          ? t.suscripciones_taller[0]
          : t.suscripciones_taller;
        const plan = (sub?.plan || "FREE") as "FREE" | "PRO" | "PARTNER";
        const notExpired = !sub?.fecha_fin || new Date(sub.fecha_fin).getTime() > Date.now();
        const visibilidadActiva =
          Boolean(sub) &&
          sub?.estado === "ACTIVA" &&
          (plan === "PRO" || plan === "PARTNER") &&
          notExpired;
        const ads = visibilidadActiva ? activeAdsByTaller.get(t.id_taller) || [] : [];
        const stat = statsByTaller.get(t.id_taller);
        const realRating = stat && stat.count > 0 ? Number((stat.sum / stat.count).toFixed(1)) : 0;
        const resenasCount = stat?.count ?? 0;
        return {
          id_taller: t.id_taller,
          razon_social: t.razon_social,
          rfc: t.rfc,
          rating_promedio_calculado: realRating,
          resenas_count: resenasCount,
          horario: t.horario || "Lun-Sáb 9:00 - 19:00",
          telefono: t.telefono || "",
          tiempo_espera: t.tiempo_espera || "24 a 48 hrs",
          especialidades: Array.isArray(t.especialidades) ? t.especialidades : ["Laptops", "Smartphones"],
          servicio_domicilio: t.servicio_domicilio ?? true,
          abierto: t.abierto ?? true,
          visibilidad_activa: visibilidadActiva,
          plan_suscripcion: visibilidadActiva ? plan : "FREE",
          anuncios_activos_count: ads.length,
          anuncio_destacado: ads[0] || null,
          direcciones: t.direcciones
            ? {
                calle_numero: t.direcciones.calle_numero || "Dirección registrada",
                colonia: t.direcciones.colonia || null,
                coordenadas_gps: t.direcciones.coordenadas_gps || "17.9895,-92.9475",
              }
            : {
                calle_numero: "Centro LinkFix",
                colonia: null,
                coordenadas_gps: "17.9895,-92.9475",
              },
        };
      });

      formatted.sort((a, b) => {
        const rank = (x: typeof a) =>
          !x.visibilidad_activa ? 0 : x.plan_suscripcion === "PARTNER" ? 2 : 1;
        const diff = rank(b) - rank(a);
        if (diff !== 0) return diff;
        return (b.rating_promedio_calculado || 0) - (a.rating_promedio_calculado || 0);
      });

      return NextResponse.json(formatted, {
        headers: { "Cache-Control": "no-store" },
      });
    }

    const talleres = getFullTalleres().filter((t) => t.abierto ?? true);
    return NextResponse.json(talleres);
  } catch (error) {
    console.error("Error al cargar talleres:", error);
    const talleres = getFullTalleres().filter((t) => t.abierto ?? true);
    return NextResponse.json(talleres);
  }
}
