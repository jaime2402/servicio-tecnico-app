import { mockStore, getFullServicios } from "@/lib/mock-data";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import PerfilClienteClient from "@/components/cliente/PerfilClienteClient";

export const dynamic = "force-dynamic";

export default async function ClientePerfilPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const session = await getServerSession(authOptions);
  const user = session?.user as { id: string; role: string } | undefined;

  if (!user || user.role !== "CLIENTE") {
    redirect("/login");
  }

  const sp = await searchParams;
  const userId = parseInt(user.id, 10);
  const allServicios = getFullServicios().filter((s) => s.id_cliente === userId);
  const usuarioBase = mockStore.usuarios.find((u) => u.id_usuario === userId);

  if (!usuarioBase) {
    return (
      <div className="p-10 text-center font-semibold text-foreground">
        Usuario no encontrado
      </div>
    );
  }

  const direcciones = mockStore.direcciones
    .filter((d) => d.id_usuario === userId)
    .sort((a, b) => Number(Boolean(b.principal)) - Number(Boolean(a.principal)));

  const totalEquipos = mockStore.equipos.filter((e) => e.id_usuario === userId).length;

  const nombreCompleto = [
    usuarioBase.nom_1,
    usuarioBase.nom_2,
    usuarioBase.apellido_1,
    usuarioBase.apellido_2,
  ]
    .filter(Boolean)
    .join(" ");

  const initialTab =
    sp.tab === "apariencia" ||
    sp.tab === "fiscal" ||
    sp.tab === "direcciones" ||
    sp.tab === "seguridad" ||
    sp.tab === "preferencias"
      ? sp.tab
      : "cuenta";

  const talleresOptions = mockStore.talleres.map((t) => ({
    id_taller: t.id_taller,
    razon_social: t.razon_social,
  }));

  return (
    <PerfilClienteClient
      initialTab={initialTab}
      talleres={talleresOptions}
      stats={{
        totalEquipos,
        totalOrdenes: allServicios.length,
        metodosPago: usuarioBase.metodos_pago?.length || 0,
      }}
      usuario={{
        id_usuario: usuarioBase.id_usuario,
        nom_1: usuarioBase.nom_1,
        nom_2: usuarioBase.nom_2 || "",
        apellido_1: usuarioBase.apellido_1,
        apellido_2: usuarioBase.apellido_2 || "",
        nombreCompleto,
        iniciales: `${usuarioBase.nom_1.charAt(0)}${usuarioBase.apellido_1.charAt(0)}`.toUpperCase(),
        email: usuarioBase.email,
        telefono: usuarioBase.telefono || "",
        role: usuarioBase.role,
        direcciones,
        datosFiscales: usuarioBase.datos_fiscales || null,
      }}
    />
  );
}
