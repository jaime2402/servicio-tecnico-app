import { getFullServicios, getFullTalleres, mockStore } from "@/lib/mock-data";
import { syncStoreWithSupabase } from "@/lib/supabase-sync";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import AdminTalleresClient, {
  type AdminTallerFullItem,
} from "@/components/dashboard/AdminTalleresClient";

export const dynamic = "force-dynamic";

export default async function AdminTalleresPage() {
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

  const items: AdminTallerFullItem[] = talleres.map((t) => {
    const raw = mockStore.talleres.find((x) => x.id_taller === t.id_taller);
    const servs = servicios.filter((s) => s.id_taller === t.id_taller);
    const activas = servs.filter((s) => {
      const st = (s.historial_estados[0]?.estado || "RECIBIDO").toUpperCase();
      return st !== "CANCELADO" && st !== "FINALIZADO" && st !== "COMPLETADO";
    }).length;
    const ingresos = servs
      .filter((s) => s.pagado)
      .reduce((acc, s) => acc + Number(s.costo_total || 0), 0);

    return {
      id_taller: t.id_taller,
      razon_social: t.razon_social,
      rfc: t.rfc,
      documentos_validos: Boolean(raw?.documentos_validos),
      abierto: raw?.abierto ?? true,
      servicio_domicilio: Boolean(raw?.servicio_domicilio),
      horario: raw?.horario || "Lun–Sáb 09:00 – 19:00",
      telefono: raw?.telefono || "993 000 0000",
      email_dueno: raw?.email_dueno || "taller@linkfix.com",
      nombre_dueno: raw?.nombre_dueno || "",
      codigo_invitacion: raw?.codigo_invitacion || `LFX-TAL-${1000 + t.id_taller}`,
      kyb_expediente: raw?.kyb_expediente || null,
      rating_promedio_calculado: t.rating_promedio_calculado,
      visibilidad_activa: t.visibilidad_activa,
      plan_suscripcion: t.plan_suscripcion,
      anuncios_activos_count: t.anuncios_activos_count,
      ordenes_activas: activas,
      ordenes_totales: servs.length,
      ingresos_liquidados: ingresos,
      direcciones: t.direcciones
        ? {
            calle_numero: t.direcciones.calle_numero,
            coordenadas_gps: t.direcciones.coordenadas_gps,
          }
        : null,
      tecnicos: t.tecnicos.map((tec) => ({
        id_tecnico: tec.id_tecnico,
        nom_1: tec.nom_1,
        apellido_1: tec.apellido_1,
      })),
    };
  });

  return <AdminTalleresClient talleres={items} />;
}
