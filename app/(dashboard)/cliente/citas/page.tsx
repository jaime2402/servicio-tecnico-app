import { redirect } from "next/navigation";

export default async function ClienteCitasRedirect({
  searchParams,
}: {
  searchParams: Promise<{ taller_id?: string; taller?: string }>;
}) {
  const params = await searchParams;
  const tallerId = params.taller_id || params.taller;
  const qs = new URLSearchParams({ modalidad: "TALLER" });
  if (tallerId) qs.set("taller_id", tallerId);
  redirect(`/nuevo-servicio?${qs.toString()}`);
}
