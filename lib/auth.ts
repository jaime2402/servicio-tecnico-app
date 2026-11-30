import { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import { getFullTalleres, mockStore } from "@/lib/mock-data";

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

        // Asegurar hidratación de talleres y técnicos en memoria
        getFullTalleres();
        const emailNorm = credentials.email.trim().toLowerCase();

        // 1. Buscar si es un ADMINISTRADOR DE PLATAFORMA
        const admin = mockStore.admins.find(
          (a) => a.email.trim().toLowerCase() === emailNorm
        );
        if (admin && admin.password === credentials.password) {
          return { id: admin.id_admin.toString(), name: admin.nombre, email: admin.email, role: "ADMIN" };
        }

        // 2. Buscar si es un DUEÑO / ENCARGADO DE TALLER
        const taller = mockStore.talleres.find(
          (t) => t.email_dueno && t.email_dueno.trim().toLowerCase() === emailNorm
        );
        if (taller && taller.password_dueno === credentials.password) {
          return {
            id: taller.id_taller.toString(),
            name: taller.razon_social,
            email: taller.email_dueno!,
            role: "TALLER",
          };
        }

        // 3. Buscar si es un TÉCNICO
        const tecnico = mockStore.tecnicos.find(
          (t) => t.email.trim().toLowerCase() === emailNorm
        );
        if (tecnico && tecnico.password === credentials.password) {
          const nombreCompleto = [tecnico.nom_1, tecnico.nom_2, tecnico.apellido_1, tecnico.apellido_2]
            .filter(Boolean)
            .join(" ");
          return { id: tecnico.id_tecnico.toString(), name: nombreCompleto, email: tecnico.email, role: "TECNICO" };
        }

        // 4. Buscar si es un CLIENTE (Usuarios)
        const cliente = mockStore.usuarios.find(
          (u) => u.email.trim().toLowerCase() === emailNorm
        );
        if (cliente && cliente.password === credentials.password) {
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
