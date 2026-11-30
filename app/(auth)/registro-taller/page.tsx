import { redirect } from "next/navigation";

/**
 * Ruta unificada: afiliar un taller y crear su cuenta de dueño ahora viven
 * en un solo flujo claro dentro de /register?rol=taller.
 */
export default function RegistroTallerRedirectPage() {
  redirect("/register?rol=taller");
}
