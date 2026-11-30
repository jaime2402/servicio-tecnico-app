"use server";

import crypto from "crypto";
import { getFullTalleres, mockStore } from "@/lib/mock-data";

interface OtpChallenge {
  code: string;
  role: "ADMIN" | "TALLER" | "TECNICO" | "CLIENTE";
  expiresAt: number;
  resetToken?: string;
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

export async function buscarUsuarioPorEmail(rawEmail: string): Promise<{
  exists: boolean;
  role?: "ADMIN" | "TALLER" | "TECNICO" | "CLIENTE";
  demoOtp?: string;
}> {
  try {
    getFullTalleres();
    const email = String(rawEmail || "").trim().toLowerCase();
    if (!email) return { exists: false };

    let matchedRole: OtpChallenge["role"] | null = null;

    if (mockStore.admins.some((a) => a.email.trim().toLowerCase() === email)) {
      matchedRole = "ADMIN";
    } else if (
      mockStore.talleres.some(
        (t) => t.email_dueno && t.email_dueno.trim().toLowerCase() === email
      )
    ) {
      matchedRole = "TALLER";
    } else if (
      mockStore.tecnicos.some((t) => t.email.trim().toLowerCase() === email)
    ) {
      matchedRole = "TECNICO";
    } else if (
      mockStore.usuarios.some((u) => u.email.trim().toLowerCase() === email)
    ) {
      matchedRole = "CLIENTE";
    }

    if (!matchedRole) {
      return { exists: false };
    }

    const code = String(crypto.randomInt(100000, 1000000));
    getOtpStore().set(email, {
      code,
      role: matchedRole,
      expiresAt: Date.now() + OTP_TTL_MS,
    });

    return { exists: true, role: matchedRole, demoOtp: code };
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

  if (challenge.code !== code) {
    return {
      valid: false,
      error: "Código de seguridad incorrecto. Verifica los 6 dígitos.",
    };
  }

  const resetToken = crypto.randomBytes(24).toString("hex");
  challenge.resetToken = resetToken;
  challenge.expiresAt = Date.now() + OTP_TTL_MS;
  store.set(email, challenge);

  return { valid: true, resetToken };
}

export async function actualizarContrasenaPorEmail(
  rawEmail: string,
  resetToken: string,
  newPassword: string
): Promise<{ ok: boolean; error?: string }> {
  try {
    getFullTalleres();
    const email = String(rawEmail || "").trim().toLowerCase();
    const cleanPass = String(newPassword || "");

    if (cleanPass.length < 6) {
      return {
        ok: false,
        error: "La contraseña debe tener al menos 6 caracteres.",
      };
    }

    const store = getOtpStore();
    const challenge = store.get(email);

    if (
      !challenge ||
      !challenge.resetToken ||
      challenge.resetToken !== resetToken ||
      Date.now() > challenge.expiresAt
    ) {
      store.delete(email);
      return {
        ok: false,
        error: "La sesión de recuperación expiró o no fue verificada. Inicia el proceso nuevamente.",
      };
    }

    const role = challenge.role;
    store.delete(email);

    if (role === "ADMIN") {
      const admin = mockStore.admins.find(
        (a) => a.email.trim().toLowerCase() === email
      );
      if (admin) {
        admin.password = cleanPass;
        return { ok: true };
      }
    }

    if (role === "TALLER") {
      const taller = mockStore.talleres.find(
        (t) => t.email_dueno && t.email_dueno.trim().toLowerCase() === email
      );
      if (taller) {
        taller.password_dueno = cleanPass;
        return { ok: true };
      }
    }

    if (role === "TECNICO") {
      const tecnico = mockStore.tecnicos.find(
        (t) => t.email.trim().toLowerCase() === email
      );
      if (tecnico) {
        tecnico.password = cleanPass;
        return { ok: true };
      }
    }

    if (role === "CLIENTE") {
      const cliente = mockStore.usuarios.find(
        (u) => u.email.trim().toLowerCase() === email
      );
      if (cliente) {
        cliente.password = cleanPass;
        return { ok: true };
      }
    }

    return { ok: false, error: "Cuenta no encontrada." };
  } catch (error) {
    console.error("Error actualizando contraseña:", error);
    return { ok: false, error: "Error interno al actualizar la contraseña." };
  }
}
