import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { getFullTalleres, getNextId, mockStore } from "@/lib/mock-data";
import { getServiceSupabase } from "@/lib/supabase";
import { syncStoreWithSupabase } from "@/lib/supabase-sync";
import { hashPassword } from "@/lib/password";

export const dynamic = "force-dynamic";

function splitFullName(fullName: string) {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 1) {
    return { nom_1: parts[0], nom_2: null, apellido_1: "LinkFix", apellido_2: null };
  }
  if (parts.length === 2) {
    return { nom_1: parts[0], nom_2: null, apellido_1: parts[1], apellido_2: null };
  }
  if (parts.length === 3) {
    return { nom_1: parts[0], nom_2: null, apellido_1: parts[1], apellido_2: parts[2] };
  }
  return {
    nom_1: parts[0],
    nom_2: parts[1],
    apellido_1: parts[2],
    apellido_2: parts.slice(3).join(" "),
  };
}

export async function GET() {
  await syncStoreWithSupabase();
  getFullTalleres();
  const session = await getServerSession(authOptions);
  const role = (session?.user as { role?: string } | undefined)?.role;

  if (!session) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
  if (role !== "ADMIN") {
    return NextResponse.json({ error: "Acceso denegado" }, { status: 403 });
  }

  return NextResponse.json({
    usuarios: mockStore.usuarios.map((u) => ({ ...u, password: undefined })),
    tecnicos: mockStore.tecnicos.map((t) => ({ ...t, password: undefined })),
    talleres: mockStore.talleres.map((tal) => ({ ...tal, password_dueno: undefined })),
    admins: mockStore.admins.map((a) => ({ ...a, password: undefined })),
  });
}

export async function POST(request: Request) {
  try {
    getFullTalleres();
    const session = await getServerSession(authOptions);
    const currentRole = (session?.user as { role?: string } | undefined)?.role;

    if (!session) {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }
    if (currentRole !== "ADMIN") {
      return NextResponse.json(
        { error: "Solo un administrador puede registrar cuentas" },
        { status: 403 }
      );
    }

    const body = await request.json();
    const nombre = String(body.nombre || "").trim();
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");
    const telefono = String(body.telefono || "").trim() || null;
    const role = String(body.role || "CLIENTE").trim().toUpperCase();

    if (!nombre || !email || !password) {
      return NextResponse.json(
        { error: "Completa nombre, correo y contraseña." },
        { status: 400 }
      );
    }

    if (password.length < 6) {
      return NextResponse.json(
        { error: "La contraseña debe tener al menos 6 caracteres." },
        { status: 400 }
      );
    }

    if (!["CLIENTE", "TECNICO", "ADMIN"].includes(role)) {
      return NextResponse.json({ error: "Rol no válido." }, { status: 400 });
    }

    // Validación cruzada en las 4 tablas de identidad (incluyendo dueños de taller)
    const emailExists =
      mockStore.usuarios.some((u) => u.email.toLowerCase() === email) ||
      mockStore.tecnicos.some((t) => t.email.toLowerCase() === email) ||
      mockStore.admins.some((a) => a.email.toLowerCase() === email) ||
      mockStore.talleres.some((tal) => tal.email_dueno?.toLowerCase() === email);

    if (emailExists) {
      return NextResponse.json(
        { error: "Este correo electrónico ya está registrado en el sistema." },
        { status: 409 }
      );
    }

    const hashedPassword = hashPassword(password);

    if (role === "ADMIN") {
      const nuevoAdmin = {
        id_admin: getNextId(mockStore.admins, (a) => a.id_admin),
        nombre,
        email,
        password: hashedPassword,
        nivel_privilegio: "ADMIN",
      };
      mockStore.admins.push(nuevoAdmin);

      try {
        const sb = getServiceSupabase();
        const { data: dbAdm } = await sb
          .from("admin_users")
          .insert({
            nombre,
            email,
            password_hash: hashedPassword,
            nivel_privilegio: "ADMIN",
          })
          .select()
          .single();
        if (dbAdm?.id_admin) {
          nuevoAdmin.id_admin = dbAdm.id_admin;
        }
      } catch (err) {
        console.warn("Aviso insertando admin en Supabase:", err);
      }

      return NextResponse.json(
        { message: "Administrador creado", user: { id: nuevoAdmin.id_admin, nombre, email, role } },
        { status: 201 }
      );
    }

    const { nom_1, nom_2, apellido_1, apellido_2 } = splitFullName(nombre);

    if (role === "TECNICO") {
      const rawBranch = body.id_taller;
      const parsedBranch =
        rawBranch === "NONE" || rawBranch === "" || rawBranch === null || typeof rawBranch === "undefined"
          ? null
          : parseInt(String(rawBranch), 10);

      const nuevoTecnico = {
        id_tecnico: getNextId(mockStore.tecnicos, (t) => t.id_tecnico),
        id_taller: !isNaN(Number(parsedBranch)) && parsedBranch !== null ? parsedBranch : null,
        nom_1,
        nom_2,
        apellido_1,
        apellido_2,
        email,
        password: hashedPassword,
        telefono,
        disponible: true,
        especialidadIds: [1],
      };
      mockStore.tecnicos.push(nuevoTecnico);

      try {
        const sb = getServiceSupabase();
        const { data: dbTec } = await sb
          .from("tecnicos")
          .insert({
            nom_1,
            nom_2,
            apellido_1,
            apellido_2,
            email,
            password_hash: hashedPassword,
            telefono,
            id_taller: nuevoTecnico.id_taller,
            disponible: true,
          })
          .select()
          .single();
        if (dbTec?.id_tecnico) {
          nuevoTecnico.id_tecnico = dbTec.id_tecnico;
        }
      } catch (err) {
        console.warn("Aviso insertando técnico en Supabase:", err);
      }

      return NextResponse.json(
        { message: "Técnico creado", user: { id: nuevoTecnico.id_tecnico, nombre, email, role } },
        { status: 201 }
      );
    }

    const nuevoUsuario = {
      id_usuario: getNextId(mockStore.usuarios, (u) => u.id_usuario),
      nom_1,
      nom_2,
      apellido_1,
      apellido_2,
      email,
      password: hashedPassword,
      telefono,
      role: "CLIENTE",
    };
    mockStore.usuarios.push(nuevoUsuario);

    try {
      const sb = getServiceSupabase();
      const { data: dbUsr } = await sb
        .from("usuarios")
        .insert({
          nom_1,
          nom_2,
          apellido_1,
          apellido_2,
          email,
          password_hash: hashedPassword,
          telefono,
          role: "CLIENTE",
        })
        .select()
        .single();
      if (dbUsr?.id_usuario) {
        nuevoUsuario.id_usuario = dbUsr.id_usuario;
      }
    } catch (err) {
      console.warn("Aviso insertando usuario cliente en Supabase:", err);
    }

    return NextResponse.json(
      { message: "Cliente creado", user: { id: nuevoUsuario.id_usuario, nombre, email, role } },
      { status: 201 }
    );
  } catch (error) {
    console.error("Error al crear usuario:", error);
    return NextResponse.json({ error: "Error interno del servidor" }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  getFullTalleres();
  const session = await getServerSession(authOptions);
  const currentUser = session?.user as { id?: string; role?: string; email?: string } | undefined;

  if (!currentUser || currentUser.role !== "ADMIN") {
    return NextResponse.json({ error: "No autorizado" }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const targetRole = String(searchParams.get("role") || "").toUpperCase();
  const targetId = parseInt(String(searchParams.get("id") || ""), 10);

  if (isNaN(targetId)) {
    return NextResponse.json({ error: "Identificador inválido." }, { status: 400 });
  }

  // Proteger las cuentas semilla principales de demostración para no romper el login 1-clic
  const PROTECTED_EMAILS = new Set([
    "admin@linkfix.com",
    "cliente@linkfix.com",
    "tecnico@linkfix.com",
    "miguel@linkfix.com",
    "taller@linkfix.com",
  ]);

  if (targetRole === "ADMIN") {
    const adm = mockStore.admins.find((a) => a.id_admin === targetId);
    if (!adm) return NextResponse.json({ error: "Cuenta no encontrada." }, { status: 404 });
    if (
      PROTECTED_EMAILS.has(adm.email.toLowerCase()) ||
      adm.email.toLowerCase() === currentUser.email?.toLowerCase()
    ) {
      return NextResponse.json(
        { error: "No puedes eliminar tu propia sesión ni la cuenta Superadmin principal." },
        { status: 400 }
      );
    }
    mockStore.admins = mockStore.admins.filter((a) => a.id_admin !== targetId);
    try {
      const sb = getServiceSupabase();
      await sb.from("admins").delete().eq("id_admin", targetId);
    } catch (err) {
      console.warn("Aviso eliminando admin en Supabase:", err);
    }
    return NextResponse.json({ success: true, message: "Administrador revocado." });
  }

  if (targetRole === "TECNICO") {
    const tec = mockStore.tecnicos.find((t) => t.id_tecnico === targetId);
    if (!tec) return NextResponse.json({ error: "Técnico no encontrado." }, { status: 404 });
    if (PROTECTED_EMAILS.has(tec.email.toLowerCase())) {
      return NextResponse.json(
        { error: "Esta cuenta demo está protegida para pruebas de acceso rápido." },
        { status: 400 }
      );
    }
    const hasActiveOrders = mockStore.servicios.some((s) => s.id_tecnico === targetId);
    if (hasActiveOrders) {
      return NextResponse.json(
        { error: "Reasigna primero las órdenes vinculadas a este especialista antes de darlo de baja." },
        { status: 400 }
      );
    }
    mockStore.tecnicos = mockStore.tecnicos.filter((t) => t.id_tecnico !== targetId);
    try {
      const sb = getServiceSupabase();
      await sb.from("tecnicos").delete().eq("id_tecnico", targetId);
    } catch (err) {
      console.warn("Aviso eliminando técnico en Supabase:", err);
    }
    return NextResponse.json({ success: true, message: "Cuenta técnica eliminada." });
  }

  if (targetRole === "CLIENTE") {
    const usr = mockStore.usuarios.find((u) => u.id_usuario === targetId);
    if (!usr) return NextResponse.json({ error: "Cliente no encontrado." }, { status: 404 });
    if (PROTECTED_EMAILS.has(usr.email.toLowerCase())) {
      return NextResponse.json(
        { error: "La cuenta cliente de demostración principal está protegida." },
        { status: 400 }
      );
    }
    const hasOrders = mockStore.servicios.some((s) => s.id_cliente === targetId);
    if (hasOrders) {
      return NextResponse.json(
        { error: "Este cliente posee órdenes históricas auditables y no puede borrarse." },
        { status: 400 }
      );
    }
    mockStore.usuarios = mockStore.usuarios.filter((u) => u.id_usuario !== targetId);
    try {
      const sb = getServiceSupabase();
      await sb.from("usuarios").delete().eq("id_usuario", targetId);
    } catch (err) {
      console.warn("Aviso eliminando usuario en Supabase:", err);
    }
    return NextResponse.json({ success: true, message: "Cuenta de cliente eliminada." });
  }

  return NextResponse.json(
    { error: "Las sucursales se administran desde Centros LinkFix." },
    { status: 400 }
  );
}
