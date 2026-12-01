import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { getFullTalleres, isTallerSuscripcionActiva } from "@/lib/mock-data";
import { syncStoreWithSupabase } from "@/lib/supabase-sync";
import TallerFacturacionClient from "@/components/dashboard/TallerFacturacionClient";

export const dynamic = "force-dynamic";

export default async function TallerFacturacionPage({
  searchParams,
}: {
  searchParams?: Promise<{ plan?: string; periodo?: string }>;
}) {
  await syncStoreWithSupabase();
  const session = await getServerSession(authOptions);
  const user = session?.user as { id?: string; role?: string } | undefined;

  if (!user?.id || user.role !== "TALLER") {
    redirect("/login");
  }

  const sp = searchParams ? await searchParams : undefined;
  const planParam = (sp?.plan || "").toUpperCase();
  const checkoutPlan: "PRO" | "PARTNER" | null =
    planParam === "PRO" || planParam === "PARTNER" ? planParam : null;
  const checkoutPeriodo: "MENSUAL" | "ANUAL" =
    (sp?.periodo || "").toUpperCase() === "ANUAL" ? "ANUAL" : "MENSUAL";

  const tallerId = parseInt(user.id, 10);
  const taller = getFullTalleres().find((t) => t.id_taller === tallerId);
  if (!taller) redirect("/login");

  const sub = taller.suscripcion;
  return (
    <TallerFacturacionClient
      tallerNombre={taller.razon_social}
      rfc={taller.rfc || "XAXX010101000"}
      initialPlan={sub?.plan || "FREE"}
      initialPeriodo={sub?.periodo || "MENSUAL"}
      initialPrecioMensual={sub?.precio_mensual || 0}
      initialRenovacionAuto={Boolean(sub?.renovacion_auto)}
      initialVisibilidad={isTallerSuscripcionActiva(taller)}
      initialFechaInicio={sub?.fecha_inicio ? sub.fecha_inicio.toISOString() : null}
      initialFechaFin={sub?.fecha_fin ? sub.fecha_fin.toISOString() : null}
      checkoutPlan={checkoutPlan}
      checkoutPeriodo={checkoutPeriodo}
    />
  );
}
