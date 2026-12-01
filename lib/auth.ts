import { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import { getFullTalleres, mockStore } from "@/lib/mock-data";
import { getServiceSupabase } from "@/lib/supabase";
import { hashPassword, isPasswordHashed, verifyPassword } from "@/lib/password";

export const authOptions: NextAuthOptions = {
  providers: [
    CredentialsProvider({
      name: "LinkFix",
      credentials: {
        email: { label: "Correo", type: "email", placeholder: "correo@linkfix.com" },
        password: { label: "Contraseña", type: "password" },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) {
          throw new Error("Faltan datos");
        }

        const emailNorm = credentials.email.trim().toLowerCase();
        const inputPassword = credentials.password;

        // Intentar autenticación directa contra Supabase
        try {
          const sb = getServiceSupabase();

          // 1. Verificar si es ADMINISTRADOR
          const { data: adminData } = await sb
            .from("admin_users")
            .select("*")
            .ilike("email", emailNorm)
            .maybeSingle();

          if (adminData && verifyPassword(inputPassword, adminData.password_hash)) {
            if (!isPasswordHashed(adminData.password_hash)) {
              await sb
                .from("admin_users")
                .update({ password_hash: hashPassword(inputPassword) })
                .eq("id_admin", adminData.id_admin);
            }
            return {
              id: adminData.id_admin.toString(),
              name: adminData.nombre,
              email: adminData.email,
              role: "ADMIN",
            };
          }

          // 2. Verificar si es TALLER (dueño / encargado)
          const { data: tallerData } = await sb
            .from("talleres")
            .select("*")
            .ilike("email_dueno", emailNorm)
            .maybeSingle();

          if (tallerData && verifyPassword(inputPassword, tallerData.password_dueno)) {
            if (!isPasswordHashed(tallerData.password_dueno)) {
              await sb
                .from("talleres")
                .update({ password_dueno: hashPassword(inputPassword) })
                .eq("id_taller", tallerData.id_taller);
            }
            return {
              id: tallerData.id_taller.toString(),
              name: tallerData.razon_social,
              email: tallerData.email_dueno || emailNorm,
              role: "TALLER",
            };
          }

          // 3. Verificar si es TÉCNICO
          const { data: tecnicoData } = await sb
            .from("tecnicos")
            .select("*")
            .ilike("email", emailNorm)
            .maybeSingle();

          if (tecnicoData && verifyPassword(inputPassword, tecnicoData.password_hash)) {
            if (!isPasswordHashed(tecnicoData.password_hash)) {
              await sb
                .from("tecnicos")
                .update({ password_hash: hashPassword(inputPassword) })
                .eq("id_tecnico", tecnicoData.id_tecnico);
            }
            const nombreCompleto = [tecnicoData.nom_1, tecnicoData.nom_2, tecnicoData.apellido_1, tecnicoData.apellido_2]
              .filter(Boolean)
              .join(" ");
            return {
              id: tecnicoData.id_tecnico.toString(),
              name: nombreCompleto || "Técnico Especialista",
              email: tecnicoData.email,
              role: "TECNICO",
            };
          }

          // 4. Verificar si es CLIENTE
          const { data: clienteData } = await sb
            .from("usuarios")
            .select("*")
            .ilike("email", emailNorm)
            .maybeSingle();

          if (clienteData && verifyPassword(inputPassword, clienteData.password_hash)) {
            if (!isPasswordHashed(clienteData.password_hash)) {
              await sb
                .from("usuarios")
                .update({ password_hash: hashPassword(inputPassword) })
                .eq("id_usuario", clienteData.id_usuario);
            }
            const nombreCompleto = [clienteData.nom_1, clienteData.nom_2, clienteData.apellido_1, clienteData.apellido_2]
              .filter(Boolean)
              .join(" ");
            return {
              id: clienteData.id_usuario.toString(),
              name: nombreCompleto || "Cliente LinkFix",
              email: clienteData.email,
              role: "CLIENTE",
            };
          }
        } catch (dbError) {
          console.warn("Fallo temporal consultando Supabase en login, usando respaldo en memoria:", dbError);
        }

        // Respaldo en memoria (mockStore) para compatibilidad
        getFullTalleres();

        const admin = mockStore.admins.find(
          (a) => a.email.trim().toLowerCase() === emailNorm
        );
        if (admin && verifyPassword(inputPassword, admin.password)) {
          return { id: admin.id_admin.toString(), name: admin.nombre, email: admin.email, role: "ADMIN" };
        }

        const taller = mockStore.talleres.find(
          (t) => t.email_dueno && t.email_dueno.trim().toLowerCase() === emailNorm
        );
        if (taller && verifyPassword(inputPassword, taller.password_dueno)) {
          return {
            id: taller.id_taller.toString(),
            name: taller.razon_social,
            email: taller.email_dueno!,
            role: "TALLER",
          };
        }

        const tecnico = mockStore.tecnicos.find(
          (t) => t.email.trim().toLowerCase() === emailNorm
        );
        if (tecnico && verifyPassword(inputPassword, tecnico.password)) {
          const nombreCompleto = [tecnico.nom_1, tecnico.nom_2, tecnico.apellido_1, tecnico.apellido_2]
            .filter(Boolean)
            .join(" ");
          return { id: tecnico.id_tecnico.toString(), name: nombreCompleto, email: tecnico.email, role: "TECNICO" };
        }

        const cliente = mockStore.usuarios.find(
          (u) => u.email.trim().toLowerCase() === emailNorm
        );
        if (cliente && verifyPassword(inputPassword, cliente.password)) {
          const nombreCompleto = [cliente.nom_1, cliente.nom_2, cliente.apellido_1, cliente.apellido_2]
            .filter(Boolean)
            .join(" ");
          return { id: cliente.id_usuario.toString(), name: nombreCompleto, email: cliente.email, role: "CLIENTE" };
        }

        throw new Error("Credenciales inválidas");
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.role = (user as { role?: string }).role;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        const sUser = session.user as { id?: unknown; role?: unknown };
        sUser.id = token.id;
        sUser.role = token.role;
      }
      return session;
    },
  },
  pages: {
    signIn: "/login",
  },
  session: { strategy: "jwt" },
  secret: process.env.NEXTAUTH_SECRET || "linkfix_super_secreto_2026",
};
