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
import TallerAnunciosClient, {
  type TallerAdManageItem,
  type TallerReviewOption,
} from "@/components/dashboard/TallerAnunciosClient";

export const dynamic = "force-dynamic";

export default async function TallerAnunciosPage() {
  await syncStoreWithSupabase();
  const session = await getServerSession(authOptions);
  const user = session?.user as { id?: string; role?: string } | undefined;
  if (!user?.id || user.role !== "TALLER") {
    redirect("/login");
  }

  const tallerId = parseInt(user.id, 10);
  const tallerFull = getFullTalleres().find((t) => t.id_taller === tallerId);
  const tallerRaw = mockStore.talleres.find((t) => t.id_taller === tallerId);
  if (!tallerFull || !tallerRaw) {
    redirect("/login");
  }

  const anuncios: TallerAdManageItem[] = (mockStore.anuncios || [])
    .filter((a) => a.id_taller === tallerId)
    .sort((a, b) => b.creado_en.getTime() - a.creado_en.getTime())
    .map((a) => ({
      id_anuncio: a.id_anuncio,
      titulo: a.titulo,
      descripcion: a.descripcion,
      etiqueta_promo: a.etiqueta_promo,
      categoria: a.categoria,
      imagen_url: a.imagen_url,
      resena_destacada_id: a.resena_destacada_id || null,
      vigencia_hasta: a.vigencia_hasta.toISOString(),
      activo: a.activo,
      vistas: a.vistas,
      clics: a.clics,
      solicitudes: a.solicitudes,
      creado_en: a.creado_en.toISOString(),
    }));

  const resenasDisponibles: TallerReviewOption[] = getFullServicios()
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

  return (
    <TallerAnunciosClient
      taller={{
        id_taller: tallerFull.id_taller,
        razon_social: tallerFull.razon_social,
        rating: tallerFull.rating_promedio_calculado,
        horario: tallerFull.horario || "Lun–Sáb 09:00 – 19:00",
        telefono: tallerFull.telefono || null,
        servicio_domicilio: Boolean(tallerFull.servicio_domicilio),
        direccion: tallerFull.direcciones?.calle_numero || "Villahermosa, Tabasco",
      }}
      initialPlan={tallerRaw.suscripcion?.plan || "FREE"}
      initialEstado={tallerRaw.suscripcion?.estado || "CANCELADA"}
      initialVisibilidad={isTallerSuscripcionActiva(tallerRaw)}
      initialFechaFin={
        tallerRaw.suscripcion?.fecha_fin
          ? tallerRaw.suscripcion.fecha_fin.toISOString()
          : null
      }
      initialAnuncios={anuncios}
      resenasDisponibles={resenasDisponibles}
    />
  );
}
