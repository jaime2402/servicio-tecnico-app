import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { getFullServicios, getFullTalleres, mockStore } from "@/lib/mock-data";
import { syncStoreWithSupabase } from "@/lib/supabase-sync";
import TecnicoAgendaClient, {
  type AgendaEntryItem,
} from "@/components/dashboard/TecnicoAgendaClient";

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

export default async function TecnicoAgendaPage() {
  await syncStoreWithSupabase();

  const talleres = getFullTalleres();
  const session = await getServerSession(authOptions);
  const user = session?.user as { id?: string; role?: string } | undefined;

  if (!user?.id || user.role !== "TECNICO") {
    redirect("/login");
  }

  const techId = parseInt(user.id, 10);
  const tecnico = mockStore.tecnicos.find((t) => t.id_tecnico === techId);
  if (!tecnico?.id_taller) {
    redirect("/tecnico/vincular");
  }

  const taller = talleres.find((t) => t.id_taller === tecnico.id_taller) || null;
  const hoyIso = formatLocalYmd(new Date());

  // 1. Órdenes activas asignadas al técnico
  const ordenesActivas = getFullServicios().filter((s) => {
    if (s.id_tecnico !== techId) return false;
    const st = (s.historial_estados[0]?.estado || "TÉCNICO ASIGNADO").toUpperCase();
    return st !== "FINALIZADO" && st !== "COMPLETADO" && st !== "CANCELADO";
  });

  const orderEntries: AgendaEntryItem[] = ordenesActivas.map((s, idx) => ({
    uid: `ord-${s.id_service}`,
    kind: "ORDEN",
    idService: s.id_service,
    codigo: `#${s.id_service}`,
    titulo: `${s.equipos.marca} ${s.equipos.modelo}`,
    subtitulo: s.problema_reportado,
    clienteNombre: `${s.usuarios.nom_1} ${s.usuarios.apellido_1}`,
    telefonoCliente: s.usuarios.telefono || null,
    direccion: s.direcciones.colonia
      ? `${s.direcciones.calle_numero}, ${s.direcciones.colonia}`
      : s.direcciones.calle_numero,
    coordenadasGps: s.direcciones.coordenadas_gps || null,
    modalidad: s.modalidad || "DOMICILIO",
    fecha: s.cita_fecha || addDaysYmd(hoyIso, idx === 0 ? 0 : idx),
    hora: s.cita_hora || `${String(10 + ((idx * 2) % 7)).padStart(2, "0")}:00`,
    estado: s.historial_estados[0]?.estado || "TÉCNICO ASIGNADO",
    codigoQr: s.equipos.codigo_qr,
    esGarantia: Boolean(s.es_garantia),
  }));

  // 2. Citas programadas de la sucursal del técnico (excluyendo las ya ligadas a una orden)
  const linkedCitaCodes = new Set(
    getFullServicios()
      .filter((s) => s.id_taller === tecnico.id_taller && s.codigo_cita)
      .map((s) => s.codigo_cita as string)
  );
  const citasSucursal = mockStore.citas
    .filter(
      (c) =>
        c.id_taller === tecnico.id_taller &&
        c.estado === "CONFIRMADA" &&
        !linkedCitaCodes.has(c.codigo)
    )
    .map((c): AgendaEntryItem => {
      const cli = mockStore.usuarios.find((u) => u.id_usuario === c.id_usuario);
      return {
        uid: `cita-${c.id_cita}`,
        kind: "CITA",
        idService: null,
        codigo: c.codigo,
        titulo: c.dispositivo,
        subtitulo: c.falla,
        clienteNombre: cli ? `${cli.nom_1} ${cli.apellido_1}` : "Cliente agendado",
        telefonoCliente: cli?.telefono || null,
        direccion: taller?.direcciones?.calle_numero || "Sucursal LinkFix",
        coordenadasGps: taller?.direcciones?.coordenadas_gps || null,
        modalidad: c.modalidad,
        fecha: c.fecha,
        hora: c.hora,
        estado: "CITA CONFIRMADA",
        codigoQr: c.codigo,
        esGarantia: false,
      };
    });

  const entries = [...orderEntries, ...citasSucursal].sort((a, b) =>
    `${a.fecha} ${a.hora}`.localeCompare(`${b.fecha} ${b.hora}`)
  );

  return (
    <TecnicoAgendaClient
      tallerNombre={taller?.razon_social || "Sucursal LinkFix"}
      tallerHorario={taller?.horario || "Lun–Sáb 09:00 – 19:00"}
      tallerDireccion={taller?.direcciones?.calle_numero || "Villahermosa, Tab."}
      hoyIso={hoyIso}
      entries={entries}
    />
  );
}
