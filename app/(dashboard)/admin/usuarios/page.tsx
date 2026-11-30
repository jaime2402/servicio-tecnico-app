import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { getFullTalleres, mockStore } from "@/lib/mock-data";
import { syncStoreWithSupabase } from "@/lib/supabase-sync";
import AdminUsuariosClient, {
  type AdminAccountRow,
} from "@/components/dashboard/AdminUsuariosClient";

export const dynamic = "force-dynamic";

export default async function UsuariosPage() {
  await syncStoreWithSupabase();
  const session = await getServerSession(authOptions);
  const currentUser = session?.user as { id?: string; role?: string; email?: string } | undefined;

  if (!currentUser) redirect("/login");
  if (currentUser.role !== "ADMIN") {
    if (currentUser.role === "TALLER") redirect("/taller/anuncios");
    if (currentUser.role === "TECNICO") redirect("/tecnico");
    redirect("/cliente/anuncios");
  }

  getFullTalleres();

  const clientes: AdminAccountRow[] = mockStore.usuarios.map((u) => ({
    key: `CLIENTE-${u.id_usuario}`,
    id: u.id_usuario,
    nombre: [u.nom_1, u.nom_2, u.apellido_1, u.apellido_2].filter(Boolean).join(" "),
    email: u.email,
    telefono: u.telefono,
    role: "CLIENTE",
    detalle: `${mockStore.equipos.filter((e) => e.id_usuario === u.id_usuario).length} equipos`,
    metrica: mockStore.servicios.filter((s) => s.id_cliente === u.id_usuario).length,
    metricaLabel: "órdenes",
    estado: "ACTIVO",
  }));

  const tecnicos: AdminAccountRow[] = mockStore.tecnicos.map((t) => {
    const tal = t.id_taller
      ? mockStore.talleres.find((x) => x.id_taller === t.id_taller)
      : null;
    return {
      key: `TECNICO-${t.id_tecnico}`,
      id: t.id_tecnico,
      nombre: [t.nom_1, t.apellido_1, t.apellido_2].filter(Boolean).join(" "),
      email: t.email,
      telefono: t.telefono ?? null,
      role: "TECNICO",
      detalle: tal ? tal.razon_social : "Sin sucursal (en espera)",
      metrica: mockStore.servicios.filter((s) => s.id_tecnico === t.id_tecnico).length,
      metricaLabel: "asignadas",
      estado: tal ? (t.disponible ? "ACTIVO" : "OCUPADO") : "PENDIENTE",
    };
  });

  const talleres: AdminAccountRow[] = mockStore.talleres.map((tal) => ({
    key: `TALLER-${tal.id_taller}`,
    id: tal.id_taller,
    nombre: tal.razon_social,
    email: tal.email_dueno || "sin-correo@linkfix.com",
    telefono: tal.telefono ?? null,
    role: "TALLER",
    detalle: `Titular: ${tal.nombre_dueno || "—"} · Plan ${tal.suscripcion?.plan || "FREE"}`,
    metrica: mockStore.tecnicos.filter((t) => t.id_taller === tal.id_taller).length,
    metricaLabel: "técnicos",
    estado: tal.documentos_validos ? (tal.abierto === false ? "OCUPADO" : "ACTIVO") : "PENDIENTE",
  }));

  const admins: AdminAccountRow[] = mockStore.admins.map((a) => ({
    key: `ADMIN-${a.id_admin}`,
    id: a.id_admin,
    nombre: a.nombre,
    email: a.email,
    telefono: null,
    role: "ADMIN",
    detalle: `Privilegio: ${a.nivel_privilegio}`,
    metrica: 0,
    metricaLabel: "",
    estado: "ACTIVO",
  }));

  const talleresOptions = mockStore.talleres.map((t) => ({
    id_taller: t.id_taller,
    razon_social: t.razon_social,
  }));

  return (
    <AdminUsuariosClient
      accounts={[...talleres, ...tecnicos, ...clientes, ...admins]}
      currentEmail={currentUser.email || ""}
      talleresOptions={talleresOptions}
    />
  );
}
