import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import {
  getFullTalleres,
  isTallerSuscripcionActiva,
  type MetodoPagoGuardado,
} from "@/lib/mock-data";
import { getServiceSupabase } from "@/lib/supabase";
import { syncStoreWithSupabase } from "@/lib/supabase-sync";
import TallerFacturacionClient, {
  type PagoSuscripcionHistorialItem,
} from "@/components/dashboard/TallerFacturacionClient";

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

  let initialMetodos: MetodoPagoGuardado[] = [];
  let initialHistorial: PagoSuscripcionHistorialItem[] = [];

  try {
    const sb = getServiceSupabase();
    const [{ data: dbMetodos }, { data: dbPagos }] = await Promise.all([
      sb
        .from("metodos_pago")
        .select("*")
        .eq("id_taller", tallerId)
        .order("predeterminado", { ascending: false }),
      sb
        .from("pagos_suscripcion")
        .select("*")
        .eq("id_taller", tallerId)
        .order("fecha_pago", { ascending: false }),
    ]);

    if (dbMetodos) {
      initialMetodos = dbMetodos.map((m: {
        id_metodo: string | number;
        marca: "Visa" | "Mastercard" | "Amex";
        ultimos4: string;
        titular: string;
        expiracion: string;
        predeterminado?: boolean;
      }) => ({
        id_metodo: String(m.id_metodo),
        marca: m.marca,
        ultimos4: m.ultimos4,
        titular: m.titular,
        expiracion: m.expiracion,
        predeterminado: Boolean(m.predeterminado),
      }));
    }

    if (dbPagos) {
      initialHistorial = dbPagos.map((p: {
        id_pago: number;
        plan: string;
        periodo: string;
        monto: number;
        metodo_pago: string;
        detalle_metodo?: string | null;
        estado: string;
        fecha_pago: string;
      }) => ({
        id_pago: p.id_pago,
        plan: p.plan,
        periodo: p.periodo,
        monto: Number(p.monto || 0),
        metodo_pago: p.metodo_pago,
        detalle_metodo: p.detalle_metodo || null,
        estado: p.estado,
        fecha_pago: p.fecha_pago,
      }));
    }
  } catch {
    // fallback silencioso
  }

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
      initialMetodos={initialMetodos}
      initialHistorial={initialHistorial}
    />
  );
}
