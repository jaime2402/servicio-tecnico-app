import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { getRoleHome } from "@/lib/role-home";
import { mockStore } from "@/lib/mock-data";
import { syncStoreWithSupabase } from "@/lib/supabase-sync";
import { Cpu } from "lucide-react";
import AdminEquiposTableClient, {
  type AdminEquipoRow,
} from "@/components/dashboard/AdminEquiposTableClient";
import { QrSearchBar } from "@/components/cliente/QrVerificationLookup";

export const dynamic = "force-dynamic";

export default async function EquiposAdminPage() {
  await syncStoreWithSupabase();
  const session = await getServerSession(authOptions);
  const user = session?.user as { id: string; role: string } | undefined;

  if (!user || user.role !== "ADMIN") {
    redirect(getRoleHome(user?.role));
  }

  const equipos: AdminEquipoRow[] = [...mockStore.equipos]
    .sort((a, b) => b.id_equipo - a.id_equipo)
    .map((equipo) => {
      const u = mockStore.usuarios.find((usr) => usr.id_usuario === equipo.id_usuario);
      const t = mockStore.tipos_equipo.find((tp) => tp.id_tipo === equipo.id_tipo);
      return {
        id_equipo: equipo.id_equipo,
        marca: equipo.marca,
        modelo: equipo.modelo,
        numero_serie: equipo.numero_serie,
        codigo_qr: equipo.codigo_qr,
        propietarioNombre: u ? `${u.nom_1} ${u.apellido_1}` : "Sin titular",
        propietarioEmail: u?.email || "---",
        categoriaNombre: t?.nombre_tipo || "Dispositivo",
      };
    });

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-primary">
            Activos Registrados con QR Único
          </p>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-foreground mt-1">
            Inventario Tech
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Cada unidad posee un código QR irrepetible vinculado a su historial y garantía.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <QrSearchBar />
          <div className="inline-flex items-center gap-2 rounded-xl border border-border bg-card px-4 h-9 text-xs font-semibold text-foreground w-fit">
            <Cpu className="w-4 h-4 text-primary" aria-hidden="true" />
            <span className="font-mono tabular-nums">{equipos.length}</span> unidades
          </div>
        </div>
      </div>

      <AdminEquiposTableClient equipos={equipos} />
    </div>
  );
}
