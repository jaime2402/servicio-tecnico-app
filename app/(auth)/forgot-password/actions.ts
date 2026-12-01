"use server";

import crypto from "crypto";
import { getFullTalleres, mockStore } from "@/lib/mock-data";
import { getServiceSupabase } from "@/lib/supabase";
import { hashPassword } from "@/lib/password";

type UserRole = "ADMIN" | "TALLER" | "TECNICO" | "CLIENTE";

interface OtpChallenge {
  code: string;
  role: UserRole;
  userId?: number;
  expiresAt: number;
}

declare global {
  var linkfixOtpStore: Map<string, OtpChallenge> | undefined;
}

function getOtpStore(): Map<string, OtpChallenge> {
  if (!globalThis.linkfixOtpStore) {
    globalThis.linkfixOtpStore = new Map();
  }
  return globalThis.linkfixOtpStore;
}

const OTP_TTL_MS = 5 * 60 * 1000;

function getResetSigningSecret(): string {
  return (
    process.env.NEXTAUTH_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    "linkfix-dev-only-secret-change-in-prod"
  );
}

function signResetToken(payload: { email: string; role: UserRole; userId?: number; exp: number }): string {
  const data = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = crypto
    .createHmac("sha256", getResetSigningSecret())
    .update(data)
    .digest("base64url");
  return `${data}.${sig}`;
}

function verifyResetToken(
  token: string,
  expectedEmail: string
): { valid: true; role: UserRole; userId?: number } | { valid: false } {
  const parts = String(token || "").split(".");
  if (parts.length !== 2) return { valid: false };
  const [data, sig] = parts;

  const expectedSig = crypto
    .createHmac("sha256", getResetSigningSecret())
    .update(data)
    .digest("base64url");

  const a = Buffer.from(sig, "utf8");
  const b = Buffer.from(expectedSig, "utf8");
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return { valid: false };
  }

  try {
    const parsed = JSON.parse(Buffer.from(data, "base64url").toString("utf8")) as {
      email?: string;
      role?: UserRole;
      userId?: number;
      exp?: number;
    };
    if (
      !parsed.email ||
      parsed.email !== expectedEmail ||
      !parsed.role ||
      !parsed.exp ||
      Date.now() > parsed.exp
    ) {
      return { valid: false };
    }
    return { valid: true, role: parsed.role, userId: parsed.userId };
  } catch {
    return { valid: false };
  }
}

async function findAccountByEmail(email: string): Promise<{ role: UserRole; userId?: number } | null> {
  try {
    const sb = getServiceSupabase();

    const [{ data: admin }, { data: taller }, { data: tecnico }, { data: cliente }] =
      await Promise.all([
        sb.from("admin_users").select("id_admin").ilike("email", email).maybeSingle(),
        sb.from("talleres").select("id_taller").ilike("email_dueno", email).maybeSingle(),
        sb.from("tecnicos").select("id_tecnico").ilike("email", email).maybeSingle(),
        sb.from("usuarios").select("id_usuario").ilike("email", email).maybeSingle(),
      ]);

    if (admin) return { role: "ADMIN", userId: admin.id_admin };
    if (taller) return { role: "TALLER", userId: taller.id_taller };
    if (tecnico) return { role: "TECNICO", userId: tecnico.id_tecnico };
    if (cliente) return { role: "CLIENTE", userId: cliente.id_usuario };
  } catch (err) {
    console.warn("Fallo consultando Supabase en recuperación, usando mockStore:", err);
  }

  getFullTalleres();
  const mAdmin = mockStore.admins.find((a) => a.email.trim().toLowerCase() === email);
  if (mAdmin) return { role: "ADMIN", userId: mAdmin.id_admin };

  const mTaller = mockStore.talleres.find(
    (t) => t.email_dueno && t.email_dueno.trim().toLowerCase() === email
  );
  if (mTaller) return { role: "TALLER", userId: mTaller.id_taller };

  const mTecnico = mockStore.tecnicos.find((t) => t.email.trim().toLowerCase() === email);
  if (mTecnico) return { role: "TECNICO", userId: mTecnico.id_tecnico };

  const mCliente = mockStore.usuarios.find((u) => u.email.trim().toLowerCase() === email);
  if (mCliente) return { role: "CLIENTE", userId: mCliente.id_usuario };

  return null;
}

export async function buscarUsuarioPorEmail(rawEmail: string): Promise<{
  exists: boolean;
  role?: UserRole;
  demoOtp?: string;
}> {
  try {
    const email = String(rawEmail || "").trim().toLowerCase();
    if (!email) return { exists: false };

    const account = await findAccountByEmail(email);
    if (!account) {
      return { exists: false };
    }

    const code = String(crypto.randomInt(100000, 1000000));
    getOtpStore().set(email, {
      code,
      role: account.role,
      userId: account.userId,
      expiresAt: Date.now() + OTP_TTL_MS,
    });

    const isProd = process.env.NODE_ENV === "production";
    return {
      exists: true,
      role: account.role,
      ...(isProd ? {} : { demoOtp: code }),
    };
  } catch (error) {
    console.error("Error buscando usuario:", error);
    throw new Error("Error al buscar el usuario.");
  }
}

export async function verificarOtpPorEmail(
  rawEmail: string,
  rawOtp: string
): Promise<{ valid: boolean; resetToken?: string; error?: string }> {
  const email = String(rawEmail || "").trim().toLowerCase();
  const code = String(rawOtp || "").trim();
  const store = getOtpStore();
  const challenge = store.get(email);

  if (!challenge) {
    return {
      valid: false,
      error: "Solicita primero un código de verificación.",
    };
  }

  if (Date.now() > challenge.expiresAt) {
    store.delete(email);
    return {
      valid: false,
      error: "El código expiró (vigencia de 5 minutos). Solicita uno nuevo.",
    };
  }

  const a = Buffer.from(challenge.code, "utf8");
  const b = Buffer.from(code, "utf8");
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return {
      valid: false,
      error: "Código de seguridad incorrecto. Verifica los 6 dígitos.",
    };
  }

  store.delete(email);

  const resetToken = signResetToken({
    email,
    role: challenge.role,
    userId: challenge.userId,
    exp: Date.now() + OTP_TTL_MS,
  });

  return { valid: true, resetToken };
}

export async function actualizarContrasenaPorEmail(
  rawEmail: string,
  resetToken: string,
  newPassword: string
): Promise<{ ok: boolean; error?: string }> {
  try {
    const email = String(rawEmail || "").trim().toLowerCase();
    const cleanPass = String(newPassword || "");

    if (cleanPass.length < 6) {
      return {
        ok: false,
        error: "La contraseña debe tener al menos 6 caracteres.",
      };
    }

    const verified = verifyResetToken(resetToken, email);
    if (!verified.valid) {
      return {
        ok: false,
        error: "La sesión de recuperación expiró o no fue verificada. Inicia el proceso nuevamente.",
      };
    }

    const hashed = hashPassword(cleanPass);
    const { role } = verified;
    let updatedInDb = false;

    try {
      const sb = getServiceSupabase();
      if (role === "ADMIN") {
        const { data } = await sb
          .from("admin_users")
          .update({ password_hash: hashed })
          .ilike("email", email)
          .select("id_admin");
        updatedInDb = Boolean(data && data.length > 0);
      } else if (role === "TALLER") {
        const { data } = await sb
          .from("talleres")
          .update({ password_dueno: hashed })
          .ilike("email_dueno", email)
          .select("id_taller");
        updatedInDb = Boolean(data && data.length > 0);
      } else if (role === "TECNICO") {
        const { data } = await sb
          .from("tecnicos")
          .update({ password_hash: hashed })
          .ilike("email", email)
          .select("id_tecnico");
        updatedInDb = Boolean(data && data.length > 0);
      } else if (role === "CLIENTE") {
        const { data } = await sb
          .from("usuarios")
          .update({ password_hash: hashed })
          .ilike("email", email)
          .select("id_usuario");
        updatedInDb = Boolean(data && data.length > 0);
      }
    } catch (err) {
      console.warn("Aviso actualizando contraseña en Supabase:", err);
    }

    // Sincronizar también en memoria para consistencia inmediata
    getFullTalleres();
    let updatedInMemory = false;

    if (role === "ADMIN") {
      const admin = mockStore.admins.find((a) => a.email.trim().toLowerCase() === email);
      if (admin) {
        admin.password = hashed;
        updatedInMemory = true;
      }
    } else if (role === "TALLER") {
      const taller = mockStore.talleres.find(
        (t) => t.email_dueno && t.email_dueno.trim().toLowerCase() === email
      );
      if (taller) {
        taller.password_dueno = hashed;
        updatedInMemory = true;
      }
    } else if (role === "TECNICO") {
      const tecnico = mockStore.tecnicos.find((t) => t.email.trim().toLowerCase() === email);
      if (tecnico) {
        tecnico.password = hashed;
        updatedInMemory = true;
      }
    } else if (role === "CLIENTE") {
      const cliente = mockStore.usuarios.find((u) => u.email.trim().toLowerCase() === email);
      if (cliente) {
        cliente.password = hashed;
        updatedInMemory = true;
      }
    }

    if (updatedInDb || updatedInMemory) {
      return { ok: true };
    }

    return { ok: false, error: "Cuenta no encontrada." };
  } catch (error) {
    console.error("Error actualizando contraseña:", error);
    return { ok: false, error: "Error interno al actualizar la contraseña." };
  }
}
