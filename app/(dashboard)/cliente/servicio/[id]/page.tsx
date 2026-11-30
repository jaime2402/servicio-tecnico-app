import { mockStore } from "@/lib/mock-data";
import { serializeOrderLivePayload } from "@/lib/order-serializer";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect, notFound } from "next/navigation";
import { syncStoreWithSupabase } from "@/lib/supabase-sync";
import { getServiceSupabase } from "@/lib/supabase";
import OrderLiveDetailClient from "@/components/cliente/OrderLiveDetailClient";

export const dynamic = "force-dynamic";

type Props = {
  params: Promise<{ id: string }>;
};

export default async function ClienteServicioDetalle({ params }: Props) {
  const { id } = await params;
  const session = await getServerSession(authOptions);
  const user = session?.user as { id: string; role: string } | undefined;

  if (!user || user.role !== "CLIENTE") {
    redirect("/login");
  }

  const idServicio = parseInt(id, 10);
  if (isNaN(idServicio)) {
    notFound();
  }

  const userId = parseInt(user.id, 10);

  let raw = mockStore.servicios.find(
    (s) => s.id_service === idServicio && s.id_cliente === userId
  );

  // Si la orden se acaba de crear en otra instancia serverless, sincronizar con Supabase
  if (!raw) {
    await syncStoreWithSupabase(true);
    raw = mockStore.servicios.find(
      (s) => s.id_service === idServicio && s.id_cliente === userId
    );
  }

  // Verificación directa en base de datos si aún no se encuentra en memoria
  if (!raw) {
    try {
      const sb = getServiceSupabase();
      const { data: dbService } = await sb
        .from("servicios")
        .select("*")
        .eq("id_service", idServicio)
        .eq("id_cliente", userId)
        .maybeSingle();

      if (dbService) {
        await syncStoreWithSupabase(true);
        raw = mockStore.servicios.find((s) => s.id_service === idServicio);
      }
    } catch {
      // fallo silencioso
    }
  }

  if (!raw) {
    notFound();
  }

  const initialOrder = serializeOrderLivePayload(idServicio);
  if (!initialOrder) {
    notFound();
  }

  return <OrderLiveDetailClient initialOrder={initialOrder} />;
}
