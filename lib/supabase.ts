import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/types/supabase";

const cleanEnvVal = (val?: string) => (val || "").trim().replace(/^["']|["']$/g, "");

const supabaseUrl = cleanEnvVal(process.env.NEXT_PUBLIC_SUPABASE_URL);
const supabaseAnonKey = cleanEnvVal(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
const supabaseServiceKey = cleanEnvVal(process.env.SUPABASE_SERVICE_ROLE_KEY);

/**
 * Cliente de Supabase para operaciones en el navegador o componentes con sesión pública/anónima.
 */
export const supabase = createClient(
  supabaseUrl || "https://placeholder-project.supabase.co",
  supabaseAnonKey || "placeholder-anon-key"
);

/**
 * Cliente con privilegios administrativos (Service Role) para Server Actions y APIs en Next.js.
 * Debe utilizarse exclusivamente en entornos del servidor (Node.js).
 */
export function getServiceSupabase(): any {
  if (!supabaseServiceKey) {
    console.warn("SUPABASE_SERVICE_ROLE_KEY no está configurada. Usando anon key.");
  }
  return createClient(
    supabaseUrl || "https://placeholder-project.supabase.co",
    supabaseServiceKey || supabaseAnonKey || "placeholder-key",
    {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    }
  );
}

export function isSupabaseConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY &&
    !process.env.NEXT_PUBLIC_SUPABASE_URL.includes("placeholder-project")
  );
}
