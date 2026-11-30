import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { notFound, redirect } from "next/navigation";
import { mockStore } from "@/lib/mock-data";
import { serializeOrderLivePayload } from "@/lib/order-serializer";
import { syncStoreWithSupabase } from "@/lib/supabase-sync";
import TecnicoOrderDetailClient from "@/components/dashboard/TecnicoOrderDetailClient";

export const dynamic = "force-dynamic";

export default async function TecnicoOrdenDetallePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await getServerSession(authOptions);
  const user = session?.user as { id?: string; role?: string } | undefined;

  if (!user?.id || user.role !== "TECNICO") {
    redirect("/login");
  }

  const { id } = await params;
  const idServicio = parseInt(id, 10);
  if (isNaN(idServicio)) {
    notFound();
  }

  const techId = parseInt(user.id, 10);
  let raw = mockStore.servicios.find((s) => s.id_service === idServicio);

  if (!raw || raw.id_tecnico !== techId) {
    await syncStoreWithSupabase(true);
    raw = mockStore.servicios.find((s) => s.id_service === idServicio);
  }

  if (!raw || raw.id_tecnico !== techId) {
    notFound();
  }

  const payload = serializeOrderLivePayload(idServicio);
  if (!payload) {
    notFound();
  }

  const sanitized = {
    ...payload,
    pinSeguridad: "",
    historial: payload.historial.map((h) => ({
      ...h,
      detalle: h.detalle
        ? h.detalle
            .replace(/^Autorizaste el presupuesto/i, "El cliente autorizó el presupuesto")
            .replace(/pendiente de tu autorización/gi, "pendiente de autorización del cliente")
        : null,
    })),
  };

  return <TecnicoOrderDetailClient initialOrder={sanitized} />;
}
