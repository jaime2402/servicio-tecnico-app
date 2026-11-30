import { redirect } from "next/navigation";

export default async function SolicitarServicioDesdeMapaRedirect({
  searchParams,
}: {
  searchParams: Promise<{ taller_id?: string }>;
}) {
  const params = await searchParams;
  const query = params.taller_id
    ? `?taller_id=${encodeURIComponent(params.taller_id)}`
    : "";
  redirect(`/nuevo-servicio${query}`);
}
