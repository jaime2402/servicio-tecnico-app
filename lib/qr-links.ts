export function sanitizeQrSegment(value: string, maxLen = 6): string {
  const cleaned = value.replace(/[^a-zA-Z0-9]/g, "").toUpperCase();
  return (cleaned || "DEV").slice(0, maxLen);
}

function deterministicHexHash(seed: string): string {
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).toUpperCase().padStart(8, "0").slice(0, 4);
}

/**
 * Genera un identificador QR único e irrepetible vinculado a cada unidad física (id_equipo).
 */
export function generateEquipmentQrToken(
  idEquipo: number,
  marca: string,
  modelo: string,
  numeroSerie?: string | null
): string {
  const brandCode = sanitizeQrSegment(marca, 3);
  const modelCode = sanitizeQrSegment(modelo, 4);
  const idPart = String(idEquipo).padStart(4, "0");
  const sig = deterministicHexHash(
    `EQ:${idEquipo}:${marca.trim().toUpperCase()}:${modelo.trim().toUpperCase()}:${numeroSerie || ""}`
  );
  return `LFX-EQ-${idPart}-${brandCode}${modelCode}-${sig}`;
}

/**
 * Genera un número de serie interno de trazabilidad cuando el equipo no trae serie declarada.
 */
export function generateInternalSerial(
  idEquipo: number,
  marca: string,
  modelo: string
): string {
  const brandCode = sanitizeQrSegment(marca, 2);
  const modelCode = sanitizeQrSegment(modelo, 3);
  return `${brandCode}-${modelCode}-${String(1000 + idEquipo)}`;
}

/**
 * Genera el código QR funcional de una orden de servicio vinculado al equipo específico.
 */
export function generateOrderQrToken(idServicio: number, idEquipo: number): string {
  const ordPart = String(idServicio).padStart(4, "0");
  const eqPart = String(idEquipo).padStart(4, "0");
  const sig = deterministicHexHash(`ORD:${idServicio}:EQ:${idEquipo}`);
  return `LFX-ORD-${ordPart}-EQ${eqPart}-${sig}`;
}

/**
 * Genera el código QR funcional de un comprobante / recibo digital.
 */
export function generateReceiptQrToken(idServicio: number): string {
  const ordPart = String(idServicio).padStart(4, "0");
  const sig = deterministicHexHash(`REC:${idServicio}`);
  return `LFX-REC-${ordPart}-${sig}`;
}

export function buildVerificationPath(codigo: string): string {
  return `/verificar/${encodeURIComponent(codigo.trim())}`;
}

export function buildVerificationUrl(codigo: string, origin?: string): string {
  const base =
    origin ||
    (typeof window !== "undefined" && window.location?.origin
      ? window.location.origin
      : process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000");
  return `${base.replace(/\/$/, "")}${buildVerificationPath(codigo)}`;
}
