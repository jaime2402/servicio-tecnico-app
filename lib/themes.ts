export type AppThemeId =
  | "system"
  | "light"
  | "paper"
  | "ocean"
  | "dark"
  | "forest"
  | "carbon";

export interface AppThemeMeta {
  id: AppThemeId;
  label: string;
  tagline: string;
  category: "auto" | "light" | "dark";
  preview: {
    bg: string;
    sidebar: string;
    card: string;
    primary: string;
    accent: string;
    text: string;
    border: string;
  };
}

export const NEXT_THEMES_LIST = [
  "light",
  "paper",
  "ocean",
  "dark",
  "forest",
  "carbon",
] as const;

export const DARK_THEME_IDS = new Set(["dark", "forest", "carbon"]);

export function isDarkTheme(themeName?: string | null): boolean {
  if (!themeName) return false;
  return DARK_THEME_IDS.has(themeName);
}

export function resolveEffectiveTheme(themeName?: string | null): string {
  if (!themeName || themeName === "system") {
    if (typeof window !== "undefined") {
      return window.matchMedia("(prefers-color-scheme: dark)").matches
        ? "dark"
        : "light";
    }
    return "light";
  }
  return NEXT_THEMES_LIST.includes(themeName as (typeof NEXT_THEMES_LIST)[number])
    ? themeName
    : "light";
}

/**
 * Sincroniza de forma determinista clases, data-theme y color-scheme en <html>
 * para evitar acumulación de clases previas de next-themes y asegurar dark:* y
 * controles nativos consistentes en los 6 temas.
 */
export function applyThemeToDom(themeName?: string | null) {
  if (typeof document === "undefined") return;
  const effective = resolveEffectiveTheme(themeName);
  const dark = isDarkTheme(effective);
  const root = document.documentElement;

  root.classList.remove(...NEXT_THEMES_LIST);
  root.classList.add(effective);
  if (dark) {
    root.classList.add("dark");
  } else {
    root.classList.add("light");
  }
  root.dataset.theme = effective;
  root.style.colorScheme = dark ? "dark" : "light";
}

export const APP_THEMES: AppThemeMeta[] = [
  {
    id: "system",
    label: "Automático",
    tagline: "Sigue el modo claro u oscuro de tu dispositivo",
    category: "auto",
    preview: {
      bg: "#eef2f6",
      sidebar: "#0e1422",
      card: "#ffffff",
      primary: "#1d4ed8",
      accent: "#3b82f6",
      text: "#0f172a",
      border: "#cbd5e1",
    },
  },
  {
    id: "light",
    label: "Claro Harbor",
    tagline: "Blanco limpio con acento azul LinkFix",
    category: "light",
    preview: {
      bg: "#f6f8fb",
      sidebar: "#ffffff",
      card: "#ffffff",
      primary: "#1d4ed8",
      accent: "#e0ecff",
      text: "#0f172a",
      border: "#dfe5ef",
    },
  },
  {
    id: "paper",
    label: "Arena Editorial",
    tagline: "Papel cálido marfil con acento terracota",
    category: "light",
    preview: {
      bg: "#f2ebe0",
      sidebar: "#faf6ee",
      card: "#fffdf8",
      primary: "#b45309",
      accent: "#fde68a",
      text: "#1c1917",
      border: "#dfd4bf",
    },
  },
  {
    id: "ocean",
    label: "Brisa Ártica",
    tagline: "Superficie fresca agua con acento turquesa",
    category: "light",
    preview: {
      bg: "#e9f4f5",
      sidebar: "#f5fbfb",
      card: "#ffffff",
      primary: "#0f766e",
      accent: "#99f6e4",
      text: "#0f172a",
      border: "#c4dfe3",
    },
  },
  {
    id: "dark",
    label: "Oscuro Meridian",
    tagline: "Azul marino profundo de descanso visual",
    category: "dark",
    preview: {
      bg: "#0b101b",
      sidebar: "#0e1422",
      card: "#121826",
      primary: "#3b82f6",
      accent: "#1a2942",
      text: "#f1f5f9",
      border: "#222d42",
    },
  },
  {
    id: "forest",
    label: "Bosque Esmeralda",
    tagline: "Nocturno pino profundo con acentos esmeralda",
    category: "dark",
    preview: {
      bg: "#06130f",
      sidebar: "#091914",
      card: "#0d211a",
      primary: "#10b981",
      accent: "#13352b",
      text: "#ecfdf5",
      border: "#1d3d33",
    },
  },
  {
    id: "carbon",
    label: "Carbón OLED",
    tagline: "Negro grafito puro con acento dorado ámbar",
    category: "dark",
    preview: {
      bg: "#070709",
      sidebar: "#0d0d10",
      card: "#141418",
      primary: "#f59e0b",
      accent: "#2d2210",
      text: "#fafafa",
      border: "#2a2a32",
    },
  },
];

export interface UiDisplayPrefs {
  fontScale: "small" | "normal" | "large";
  density: "comfortable" | "compact";
  motion: "smooth" | "reduced";
  contrast: "normal" | "high";
}

export const DEFAULT_UI_PREFS: UiDisplayPrefs = {
  fontScale: "normal",
  density: "comfortable",
  motion: "smooth",
  contrast: "normal",
};

export const UI_PREFS_STORAGE_KEY = "linkfix_ui_display_prefs_v1";
export const DND_STORAGE_KEY = "linkfix_dnd_active_v1";

export function readUiDisplayPrefs(): UiDisplayPrefs {
  if (typeof window === "undefined") return DEFAULT_UI_PREFS;
  try {
    const raw = window.localStorage.getItem(UI_PREFS_STORAGE_KEY);
    if (!raw) return DEFAULT_UI_PREFS;
    const parsed = JSON.parse(raw) as Partial<UiDisplayPrefs>;
    return {
      fontScale:
        parsed.fontScale === "small" || parsed.fontScale === "large"
          ? parsed.fontScale
          : "normal",
      density: parsed.density === "compact" ? "compact" : "comfortable",
      motion: parsed.motion === "reduced" ? "reduced" : "smooth",
      contrast: parsed.contrast === "high" ? "high" : "normal",
    };
  } catch {
    return DEFAULT_UI_PREFS;
  }
}

export function applyUiDisplayPrefsToDom(prefs: UiDisplayPrefs) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.dataset.fontScale = prefs.fontScale;
  root.dataset.density = prefs.density;
  root.dataset.motion = prefs.motion;
  root.dataset.contrast = prefs.contrast;
}

export function saveUiDisplayPrefs(prefs: UiDisplayPrefs) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(UI_PREFS_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // ignorar en navegación privada
  }
  applyUiDisplayPrefsToDom(prefs);
  window.dispatchEvent(new CustomEvent("linkfix-ui-prefs-change", { detail: prefs }));
}

export interface DefaultServicePrefs {
  modalidadFavorita: "TALLER" | "DOMICILIO" | "ENVIO";
  tallerFavoritoId: number | null;
  horarioFavorito: "09:30" | "11:00" | "14:00" | "16:00";
  canalContacto: "WHATSAPP" | "CHAT" | "LLAMADA";
  exigirPinEntrega: boolean;
}

export const DEFAULT_SERVICE_PREFS: DefaultServicePrefs = {
  modalidadFavorita: "DOMICILIO",
  tallerFavoritoId: null,
  horarioFavorito: "11:00",
  canalContacto: "WHATSAPP",
  exigirPinEntrega: true,
};

export const SERVICE_PREFS_STORAGE_KEY = "linkfix_client_service_prefs_v1";

export function readClientServicePrefs(): DefaultServicePrefs {
  if (typeof window === "undefined") return DEFAULT_SERVICE_PREFS;
  try {
    const raw = window.localStorage.getItem(SERVICE_PREFS_STORAGE_KEY);
    if (!raw) return DEFAULT_SERVICE_PREFS;
    const parsed = JSON.parse(raw) as Partial<DefaultServicePrefs>;
    return {
      modalidadFavorita:
        parsed.modalidadFavorita === "TALLER" ||
        parsed.modalidadFavorita === "DOMICILIO" ||
        parsed.modalidadFavorita === "ENVIO"
          ? parsed.modalidadFavorita
          : DEFAULT_SERVICE_PREFS.modalidadFavorita,
      tallerFavoritoId:
        typeof parsed.tallerFavoritoId === "number" ? parsed.tallerFavoritoId : null,
      horarioFavorito:
        parsed.horarioFavorito === "09:30" ||
        parsed.horarioFavorito === "11:00" ||
        parsed.horarioFavorito === "14:00" ||
        parsed.horarioFavorito === "16:00"
          ? parsed.horarioFavorito
          : DEFAULT_SERVICE_PREFS.horarioFavorito,
      canalContacto:
        parsed.canalContacto === "WHATSAPP" ||
        parsed.canalContacto === "CHAT" ||
        parsed.canalContacto === "LLAMADA"
          ? parsed.canalContacto
          : DEFAULT_SERVICE_PREFS.canalContacto,
      exigirPinEntrega:
        typeof parsed.exigirPinEntrega === "boolean"
          ? parsed.exigirPinEntrega
          : true,
    };
  } catch {
    return DEFAULT_SERVICE_PREFS;
  }
}

export function saveClientServicePrefs(prefs: DefaultServicePrefs) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(SERVICE_PREFS_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // ignorar
  }
}
