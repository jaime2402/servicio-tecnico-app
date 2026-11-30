import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import {
  getFullTalleres,
  isTallerSuscripcionActiva,
  mockStore,
} from "@/lib/mock-data";
import { syncStoreWithSupabase } from "@/lib/supabase-sync";
import TallerSuscripcionClient from "@/components/dashboard/TallerSuscripcionClient";

export const dynamic = "force-dynamic";

export default async function TallerSuscripcionPage() {
  await syncStoreWithSupabase();
  const talleres = getFullTalleres();
  const session = await getServerSession(authOptions);
  const user = session?.user as { id?: string; role?: string } | undefined;

  if (!user?.id || user.role !== "TALLER") {
    redirect("/login");
  }

  const tallerId = parseInt(user.id, 10);
  const tallerFull = talleres.find((t) => t.id_taller === tallerId);
  const tallerRaw = mockStore.talleres.find((t) => t.id_taller === tallerId);
  if (!tallerFull || !tallerRaw) {
    redirect("/login");
  }

  const misAnuncios = (mockStore.anuncios || []).filter((a) => a.id_taller === tallerId);
  const anunciosActivos = misAnuncios.filter((a) => a.activo).length;
  const totalVistas = misAnuncios.reduce((acc, a) => acc + a.vistas, 0);
  const totalClics = misAnuncios.reduce((acc, a) => acc + a.clics, 0);
  const totalSolicitudes = misAnuncios.reduce((acc, a) => acc + a.solicitudes, 0);
  const tecnicosCount = mockStore.tecnicos.filter((t) => t.id_taller === tallerId).length;

  return (
    <TallerSuscripcionClient
      tallerNombre={tallerFull.razon_social}
      rfc={tallerFull.rfc}
      initialPlan={tallerRaw.suscripcion?.plan || "FREE"}
      initialEstado={tallerRaw.suscripcion?.estado || "CANCELADA"}
      initialPeriodo={tallerRaw.suscripcion?.periodo || "MENSUAL"}
      initialPrecioMensual={tallerRaw.suscripcion?.precio_mensual || 0}
      initialRenovacionAuto={Boolean(tallerRaw.suscripcion?.renovacion_auto)}
      initialVisibilidad={isTallerSuscripcionActiva(tallerRaw)}
      initialFechaInicio={
        tallerRaw.suscripcion?.fecha_inicio
          ? tallerRaw.suscripcion.fecha_inicio.toISOString()
          : null
      }
      initialFechaFin={
        tallerRaw.suscripcion?.fecha_fin
          ? tallerRaw.suscripcion.fecha_fin.toISOString()
          : null
      }
      usage={{
        anunciosActivos,
        totalAnuncios: misAnuncios.length,
        totalVistas,
        totalClics,
        totalSolicitudes,
        tecnicosCount,
      }}
    />
  );
}
