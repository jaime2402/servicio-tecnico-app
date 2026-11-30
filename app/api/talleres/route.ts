import { NextResponse } from "next/server";
import {
  getConfigPlataforma,
  getFullTalleres,
  getNextId,
  mockStore,
} from "@/lib/mock-data";

export async function POST(req: Request) {
  try {
    if (!getConfigPlataforma().registro_talleres_abierto) {
      return NextResponse.json(
        {
          error:
            "El auto-registro de nuevos talleres está pausado temporalmente por LinkFix HQ.",
        },
        { status: 403 }
      );
    }

    const {
      razon_social,
      rfc,
      direccion,
      latitud,
      longitud,
      telefono,
      horario,
      servicio_domicilio,
      especialidades,
      email_dueno,
      password_dueno,
      nombre_dueno,
    } = await req.json();

    const cleanRazon = String(razon_social || "").trim();
    const cleanDireccion = String(direccion || "").trim();
    const cleanRfc = String(rfc || "").trim().toUpperCase();
    const cleanTel = String(telefono || "").trim();
    const cleanEmail = String(email_dueno || "").trim().toLowerCase();
    const cleanPass = String(password_dueno || "").trim();
    const cleanDueno = String(nombre_dueno || "").trim();

    if (!cleanRazon || !cleanDireccion || !latitud || !longitud) {
      return NextResponse.json({ error: "Faltan datos obligatorios del taller" }, { status: 400 });
    }
    if (!cleanEmail || cleanPass.length < 6) {
      return NextResponse.json(
        { error: "Ingresa el correo y contraseña (mínimo 6 caracteres) para tu cuenta de Portal Taller." },
        { status: 400 }
      );
    }

    if (cleanEmail) {
      const emailTaken =
        mockStore.talleres.some((t) => t.email_dueno?.toLowerCase() === cleanEmail) ||
        mockStore.usuarios.some((u) => u.email.toLowerCase() === cleanEmail) ||
        mockStore.tecnicos.some((t) => t.email.toLowerCase() === cleanEmail) ||
        mockStore.admins.some((a) => a.email.toLowerCase() === cleanEmail);
      if (emailTaken) {
        return NextResponse.json(
          { error: "Ese correo ya está registrado en LinkFix." },
          { status: 400 }
        );
      }
    }

    if (cleanRfc && !/^[A-ZÑ&]{3,4}\d{6}[A-Z0-9]{3}$/.test(cleanRfc)) {
      return NextResponse.json(
        { error: "El formato de RFC no es válido (12 o 13 caracteres alfanuméricos)." },
        { status: 400 }
      );
    }

    const nuevaDireccion = {
      id_direccion: getNextId(mockStore.direcciones, (d) => d.id_direccion),
      id_usuario: null,
      calle_numero: cleanDireccion,
      colonia: null,
      coordenadas_gps: `${latitud},${longitud}`,
    };
    mockStore.direcciones.push(nuevaDireccion);

    const parsedEspecialidades = Array.isArray(especialidades) && especialidades.length > 0
      ? especialidades.map((e: unknown) => String(e).trim()).filter(Boolean)
      : ["Laptops", "Smartphones"];

    const nextTallerId = getNextId(mockStore.talleres, (t) => t.id_taller);
    const slug = cleanRazon
      .replace(/[^a-zA-Z0-9]/g, "")
      .toUpperCase()
      .slice(0, 6) || "TALLER";

    const nuevoTaller = {
      id_taller: nextTallerId,
      razon_social: cleanRazon,
      rfc: cleanRfc || "XAXX010101000",
      documentos_validos: true,
      id_direccion: nuevaDireccion.id_direccion,
      rating_promedio_calculado: 5.0,
      telefono: cleanTel || undefined,
      horario: String(horario || "").trim() || "Lun–Sáb 09:00 – 19:00",
      tiempo_espera: "15 min",
      especialidades: parsedEspecialidades,
      servicio_domicilio: Boolean(servicio_domicilio),
      abierto: true,
      email_dueno: cleanEmail || undefined,
      password_dueno: cleanEmail ? cleanPass || "123456" : undefined,
      nombre_dueno: cleanDueno || "Encargado de sucursal",
      codigo_invitacion: `LFX-${slug}-${String(nextTallerId).padStart(2, "0")}26`,
      suscripcion: {
        plan: "FREE" as const,
        estado: "CANCELADA" as const,
        precio_mensual: 0,
        periodo: "MENSUAL" as const,
        fecha_inicio: null,
        fecha_fin: null,
        renovacion_auto: false,
      },
    };
    mockStore.talleres.push(nuevoTaller);

    return NextResponse.json(
      {
        message: "Taller creado exitosamente",
        taller: { ...nuevoTaller, password_dueno: undefined },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Error al registrar taller:", error);
    return NextResponse.json({ error: "Error interno del servidor." }, { status: 500 });
  }
}

export async function GET() {
  try {
    const talleres = getFullTalleres();
    return NextResponse.json(talleres);
  } catch (error) {
    console.error("Error al cargar talleres:", error);
    return NextResponse.json({ error: "Error al cargar los talleres" }, { status: 500 });
  }
}
