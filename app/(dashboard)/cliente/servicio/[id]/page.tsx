import { mockStore } from "@/lib/mock-data";
import { serializeOrderLivePayload } from "@/lib/order-serializer";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect, notFound } from "next/navigation";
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

  const raw = mockStore.servicios.find(
    (s) => s.id_service === idServicio && s.id_cliente === parseInt(user.id, 10)
  );
  if (!raw) {
    notFound();
  }

  const initialOrder = serializeOrderLivePayload(idServicio);
  if (!initialOrder) {
    notFound();
  }

  return <OrderLiveDetailClient initialOrder={initialOrder} />;
}
