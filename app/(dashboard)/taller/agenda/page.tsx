import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import {
  getFullServicios,
  getFullTalleres,
  getFullTecnicos,
  mockStore,
} from "@/lib/mock-data";
import { syncStoreWithSupabase } from "@/lib/supabase-sync";
import TallerAgendaClient, {
  type TallerAgendaItem,
} from "@/components/dashboard/TallerAgendaClient";

export const dynamic = "force-dynamic";

function formatLocalYmd(date: Date): string {
  try {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: "America/Mexico_City",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(date);
  } catch {
    return date.toISOString().slice(0, 10);
  }
}

function addDaysYmd(baseYmd: string, offsetDays: number): string {
  const [y, m, d] = baseYmd.split("-").map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, (d || 1) + offsetDays));
  return dt.toISOString().slice(0, 10);
}

export default async function TallerAgendaPage() {
  await syncStoreWithSupabase();
  const talleres = getFullTalleres();
  const session = await getServerSession(authOptions);
  const user = session?.user as { id?: string; role?: string } | undefined;

  if (!user?.id || user.role !== "TALLER") {
    redirect("/login");
  }

  const tallerId = parseInt(user.id, 10);
  const taller = talleres.find((t) => t.id_taller === tallerId);
  if (!taller) redirect("/login");

  const hoyIso = formatLocalYmd(new Date());

  const tecnicos = getFullTecnicos()
    .filter((t) => t.id_taller === tallerId)
    .map((t) => ({
      id_tecnico: t.id_tecnico,
      nombre: `${t.nom_1} ${t.apellido_1}`,
      disponible: Boolean(t.disponible),
    }));

  const ordenesActivas = getFullServicios().filter((s) => {
    if (s.id_taller !== tallerId) return false;
    const st = (s.historial_estados[0]?.estado || "RECIBIDO").toUpperCase();
    return st !== "FINALIZADO" && st !== "COMPLETADO" && st !== "CANCELADO";
  });

  const orderItems: TallerAgendaItem[] = ordenesActivas.map((s, idx) => ({
    uid: `ord-${s.id_service}`,
    kind: "ORDEN",
    idService: s.id_service,
    idCita: null,
    codigo: `#${s.id_service}`,
    titulo: `${s.equipos.marca} ${s.equipos.modelo}`,
    subtitulo: s.problema_reportado,
    clienteNombre: `${s.usuarios.nom_1} ${s.usuarios.apellido_1}`,
    modalidad: s.modalidad || "DOMICILIO",
    fecha: (s.cita_fecha ? String(s.cita_fecha).slice(0, 10) : null) || addDaysYmd(hoyIso, idx === 0 ? 0 : idx),
    hora: s.cita_hora || `${String(10 + ((idx * 2) % 7)).padStart(2, "0")}:00`,
    estado: s.historial_estados[0]?.estado || "RECIBIDO",
    idTecnico: s.id_tecnico,
    tecnicoNombre: s.tecnicos ? `${s.tecnicos.nom_1} ${s.tecnicos.apellido_1}` : null,
    codigoQr: s.equipos.codigo_qr,
    tieneCita: Boolean(s.cita_fecha),
  }));

  const linkedCitaCodes = new Set(
    getFullServicios()
      .filter((s) => s.id_taller === tallerId && s.codigo_cita)
      .map((s) => s.codigo_cita as string)
  );

  const citaItems: TallerAgendaItem[] = mockStore.citas
    .filter(
      (c) =>
        c.id_taller === tallerId &&
        c.estado !== "CANCELADA" &&
        !linkedCitaCodes.has(c.codigo)
    )
    .map((c) => {
      const cli = mockStore.usuarios.find((u) => u.id_usuario === c.id_usuario);
      return {
        uid: `cita-${c.id_cita}`,
        kind: "CITA",
        idService: null,
        idCita: c.id_cita,
        codigo: c.codigo,
        titulo: c.dispositivo,
        subtitulo: c.falla,
        clienteNombre: cli ? `${cli.nom_1} ${cli.apellido_1}` : "Cliente agendado",
        modalidad: c.modalidad,
        fecha: String(c.fecha || hoyIso).slice(0, 10),
        hora: c.hora,
        estado: c.estado,
        idTecnico: null,
        tecnicoNombre: null,
        codigoQr: c.codigo,
        tieneCita: true,
      };
    });

  const items = [...orderItems, ...citaItems].sort((a, b) =>
    `${a.fecha} ${a.hora}`.localeCompare(`${b.fecha} ${b.hora}`)
  );

  return (
    <TallerAgendaClient
      tallerNombre={taller.razon_social}
      tallerHorario={taller.horario || "Lun–Sáb 09:00 – 19:00"}
      hoyIso={hoyIso}
      items={items}
      tecnicos={tecnicos}
    />
  );
}
