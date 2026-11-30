import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import {
  getFullServicios,
  getFullTalleres,
  isTallerSuscripcionActiva,
  mockStore,
} from "@/lib/mock-data";
import { syncStoreWithSupabase } from "@/lib/supabase-sync";
import AdminSuscripcionesClient, {
  type AdminAdModerationItem,
  type AdminBranchBillingItem,
} from "@/components/dashboard/AdminSuscripcionesClient";

export const dynamic = "force-dynamic";

export default async function AdminSuscripcionesPage() {
  await syncStoreWithSupabase();
  const session = await getServerSession(authOptions);
  const role = (session?.user as { role?: string } | undefined)?.role;

  if (!session) redirect("/login");
  if (role !== "ADMIN") {
    if (role === "TALLER") redirect("/taller/anuncios");
    if (role === "TECNICO") redirect("/tecnico");
    redirect("/cliente/anuncios");
  }

  const talleres = getFullTalleres();
  const servicios = getFullServicios();
  const anunciosRaw = mockStore.anuncios || [];

  const branches: AdminBranchBillingItem[] = talleres.map((t) => {
    const rawTaller = mockStore.talleres.find((x) => x.id_taller === t.id_taller);
    const activa = isTallerSuscripcionActiva(rawTaller);
    const sub = rawTaller?.suscripcion;
    const servs = servicios.filter((s) => s.id_taller === t.id_taller);
    const gmvLiquidado = servs
      .filter((s) => s.pagado)
      .reduce((acc, s) => acc + Number(s.costo_total || 0), 0);
    const adsTaller = anunciosRaw.filter((a) => a.id_taller === t.id_taller);

    return {
      id_taller: t.id_taller,
      razon_social: t.razon_social,
      rfc: t.rfc,
      email_dueno: rawTaller?.email_dueno || "sin-correo@linkfix.com",
      plan: sub?.plan || "FREE",
      estado: sub?.estado || "CANCELADA",
      visibilidad_activa: activa,
      precio_mensual: activa ? Number(sub?.precio_mensual || 0) : 0,
      periodo: sub?.periodo || "MENSUAL",
      renovacion_auto: Boolean(sub?.renovacion_auto),
      fecha_fin: sub?.fecha_fin ? new Date(sub.fecha_fin).toISOString() : null,
      ordenes_totales: servs.length,
      gmv_liquidado: gmvLiquidado,
      anuncios_activos: adsTaller.filter((a) => a.activo && activa).length,
      anuncios_totales: adsTaller.length,
    };
  });

  const anuncios: AdminAdModerationItem[] = [...anunciosRaw]
    .sort((a, b) => new Date(b.creado_en).getTime() - new Date(a.creado_en).getTime())
    .map((ad) => {
      const rawTaller = mockStore.talleres.find((x) => x.id_taller === ad.id_taller);
      const subActiva = isTallerSuscripcionActiva(rawTaller);
      return {
        id_anuncio: ad.id_anuncio,
        id_taller: ad.id_taller,
        tallerNombre: rawTaller?.razon_social || "Sucursal",
        planTaller: rawTaller?.suscripcion?.plan || "FREE",
        suscripcionActiva: subActiva,
        titulo: ad.titulo,
        descripcion: ad.descripcion,
        etiqueta_promo: ad.etiqueta_promo,
        categoria: ad.categoria,
        imagen_url: ad.imagen_url,
        activo: ad.activo,
        visibleEnPortal: ad.activo && subActiva,
        vistas: ad.vistas,
        clics: ad.clics,
        solicitudes: ad.solicitudes,
        vigencia_hasta: new Date(ad.vigencia_hasta).toISOString(),
        creado_en: new Date(ad.creado_en).toISOString(),
      };
    });

  const gmvGlobal = servicios
    .filter((s) => s.pagado)
    .reduce((acc, s) => acc + Number(s.costo_total || 0), 0);

  return (
    <AdminSuscripcionesClient
      branches={branches}
      anuncios={anuncios}
      gmvGlobal={gmvGlobal}
    />
  );
}
