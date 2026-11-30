import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { getFullServicios, getFullTalleres } from "@/lib/mock-data";
import { syncStoreWithSupabase } from "@/lib/supabase-sync";
import TallerClientesClient, {
  type TallerClientSummary,
} from "@/components/dashboard/TallerClientesClient";

export const dynamic = "force-dynamic";

export default async function TallerClientesPage() {
  await syncStoreWithSupabase();
  const session = await getServerSession(authOptions);
  const user = session?.user as { id?: string; role?: string } | undefined;
  if (!user?.id || user.role !== "TALLER") {
    redirect("/login");
  }

  const tallerId = parseInt(user.id, 10);
  const taller = getFullTalleres().find((t) => t.id_taller === tallerId);
  if (!taller) redirect("/login");

  const serviciosTaller = getFullServicios().filter((s) => s.id_taller === tallerId);
  const byClient = new Map<number, TallerClientSummary>();

  for (const s of serviciosTaller) {
    const cid = s.usuarios.id_usuario;
    const existing = byClient.get(cid);
    const eqLabel = `${s.equipos.marca} ${s.equipos.modelo}`;
    const resena = s.rese_as[0] || null;
    if (!existing) {
      byClient.set(cid, {
        id_usuario: cid,
        nombre: `${s.usuarios.nom_1} ${s.usuarios.apellido_1}`,
        email: s.usuarios.email,
        telefono: s.usuarios.telefono || null,
        totalOrdenes: 1,
        totalInvertido: s.historial_estados[0]?.estado === "CANCELADO" ? 0 : Number(s.costo_total || 0),
        equipos: [eqLabel],
        ultimaFechaIso: s.fecha_creacion.toISOString(),
        ultimaResena: resena ? { estrellas: resena.estrellas, comentario: resena.comentario } : null,
      });
    } else {
      existing.totalOrdenes += 1;
      if (s.historial_estados[0]?.estado !== "CANCELADO") {
        existing.totalInvertido += Number(s.costo_total || 0);
      }
      if (!existing.equipos.includes(eqLabel)) existing.equipos.push(eqLabel);
      if (resena && !existing.ultimaResena) {
        existing.ultimaResena = { estrellas: resena.estrellas, comentario: resena.comentario };
      }
    }
  }

  const clientes = Array.from(byClient.values()).sort(
    (a, b) => b.totalInvertido - a.totalInvertido
  );

  return <TallerClientesClient tallerNombre={taller.razon_social} clientes={clientes} />;
}
