/** Ruta de inicio canónica por rol (usada en redirecciones RBAC). */
export function getRoleHome(role?: string | null): string {
  if (role === "ADMIN") return "/admin";
  if (role === "TALLER") return "/taller/anuncios";
  if (role === "TECNICO") return "/tecnico";
  if (role === "CLIENTE") return "/cliente/anuncios";
  return "/login";
}
