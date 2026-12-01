export interface ParsedWorkshopHours {
  openMin: number;
  closeMin: number;
  lastAllowedMin: number;
  openStr: string;
  closeStr: string;
  lastAllowedStr: string;
  openDays: number[]; // 0=Dom .. 6=Sáb
  suggestedSlots: string[];
}

export function minutesToHm(totalMin: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, Math.round(totalMin)));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export function hmToMinutes(hm: string): number | null {
  const match = hm.trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return null;
  const h = parseInt(match[1], 10);
  const m = parseInt(match[2], 10);
  if (isNaN(h) || isNaN(m) || h < 0 || h > 23 || m < 0 || m > 59) return null;
  return h * 60 + m;
}

export function parseWorkshopHours(
  horarioRaw?: string | null,
  bufferBeforeCloseMin = 60
): ParsedWorkshopHours {
  const raw = (horarioRaw || "Lun-Sáb 09:00 - 19:00").trim();
  const lower = raw.toLowerCase();

  // Días de apertura
  let openDays = [1, 2, 3, 4, 5, 6]; // Lun-Sáb por defecto
  if (/lun.*dom|todos|24\/7|diario/.test(lower)) {
    openDays = [0, 1, 2, 3, 4, 5, 6];
  } else if (/lun.*vie/.test(lower)) {
    openDays = [1, 2, 3, 4, 5];
  } else if (/lun.*s[aá]b/.test(lower)) {
    openDays = [1, 2, 3, 4, 5, 6];
  } else if (/mar.*s[aá]b/.test(lower)) {
    openDays = [2, 3, 4, 5, 6];
  }

  // Horas: busca dos bloques HH:MM o H(:MM)? (ej. "09:00 - 19:00", "9 a 18", "09:30 – 20:00")
  const timeMatches = Array.from(
    raw.matchAll(/(\d{1,2})(?::(\d{2}))?\s*(?:hrs?|h|am|pm)?/gi)
  ).filter((m) => {
    const val = parseInt(m[1], 10);
    return val >= 0 && val <= 23;
  });

  let openMin = 9 * 60;
  let closeMin = 19 * 60;

  if (timeMatches.length >= 2) {
    const h1 = parseInt(timeMatches[0][1], 10);
    const m1 = timeMatches[0][2] ? parseInt(timeMatches[0][2], 10) : 0;
    const h2 = parseInt(timeMatches[1][1], 10);
    const m2 = timeMatches[1][2] ? parseInt(timeMatches[1][2], 10) : 0;
    const cOpen = h1 * 60 + m1;
    const cClose = h2 * 60 + m2;
    if (cClose > cOpen + 60) {
      openMin = cOpen;
      closeMin = cClose;
    }
  }

  const lastAllowedMin = Math.max(openMin, closeMin - bufferBeforeCloseMin);
  const openStr = minutesToHm(openMin);
  const closeStr = minutesToHm(closeMin);
  const lastAllowedStr = minutesToHm(lastAllowedMin);

  // Generar sugerencias rápidas dentro de [openMin, lastAllowedMin]
  const suggestedSlots: string[] = [];
  const step = lastAllowedMin - openMin >= 360 ? 90 : 60;
  for (let t = openMin; t <= lastAllowedMin && suggestedSlots.length < 6; t += step) {
    suggestedSlots.push(minutesToHm(t));
  }
  if (suggestedSlots.length === 0) {
    suggestedSlots.push(openStr);
  }

  return {
    openMin,
    closeMin,
    lastAllowedMin,
    openStr,
    closeStr,
    lastAllowedStr,
    openDays,
    suggestedSlots,
  };
}

export function validateWorkshopDateTime(
  horarioRaw: string | null | undefined,
  timeHm: string,
  dateIso?: string | null
): { valid: boolean; reason?: string; parsed: ParsedWorkshopHours } {
  const parsed = parseWorkshopHours(horarioRaw);

  if (dateIso) {
    const [y, m, d] = dateIso.split("-").map(Number);
    if (y && m && d) {
      const dt = new Date(y, m - 1, d);
      if (!parsed.openDays.includes(dt.getDay())) {
        return {
          valid: false,
          reason: `El taller no brinda atención ese día (${horarioRaw || "Lun-Sáb"}).`,
          parsed,
        };
      }
    }
  }

  const mins = hmToMinutes(timeHm);
  if (mins === null) {
    return {
      valid: false,
      reason: "Ingresa una hora válida en formato HH:MM.",
      parsed,
    };
  }

  if (mins < parsed.openMin) {
    return {
      valid: false,
      reason: `El taller abre a las ${parsed.openStr} h. Elige una hora a partir de la apertura.`,
      parsed,
    };
  }

  if (mins > parsed.lastAllowedMin) {
    return {
      valid: false,
      reason: `El taller cierra a las ${parsed.closeStr} h; no se permiten solicitudes cerca del cierre (última hora: ${parsed.lastAllowedStr} h).`,
      parsed,
    };
  }

  return { valid: true, parsed };
}
