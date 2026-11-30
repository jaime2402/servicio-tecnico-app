import { NextResponse } from "next/server";
import { getFullTalleres, mockStore, getNextId } from "@/lib/mock-data";

export async function POST(req: Request) {
  try {
    getFullTalleres();
    const body = await req.json();
    const {
      nom_1,
      nom_2,
      apellido_1,
      apellido_2,
      telefono,
      email,
      password,
      role,
      id_taller_solicitado,
      codigo_invitacion,
      mensaje_solicitud,
    } = body;

    if (!nom_1 || !apellido_1 || !email || !password || !role || !telefono) {
      return NextResponse.json({ error: "Faltan datos obligatorios" }, { status: 400 });
    }
    const normalizedRole = String(role).trim().toUpperCase();
    if (normalizedRole !== "CLIENTE" && normalizedRole !== "TECNICO") {
      return NextResponse.json({ error: "Rol de registro no permitido" }, { status: 400 });
    }
    if (String(password).length < 6) {
      return NextResponse.json(
        { error: "La contraseña debe tener al menos 6 caracteres" },
        { status: 400 }
      );
    }

    const emailLower = String(email).trim().toLowerCase();
    const clienteExistente = mockStore.usuarios.find((u) => u.email.toLowerCase() === emailLower);
    const tecnicoExistente = mockStore.tecnicos.find((t) => t.email.toLowerCase() === emailLower);
    const adminExistente = mockStore.admins.find((a) => a.email.toLowerCase() === emailLower);
    const tallerExistente = mockStore.talleres.find(
      (t) => t.email_dueno?.toLowerCase() === emailLower
    );

    if (clienteExistente || tecnicoExistente || adminExistente || tallerExistente) {
      return NextResponse.json(
        { error: "Este correo ya está registrado en el sistema" },
        { status: 400 }
      );
    }

    if (normalizedRole === "TECNICO") {
      const cleanCode = String(codigo_invitacion || "").trim().toUpperCase();
      let assignedTallerId: number | null = null;

      if (cleanCode) {
        const matchedTaller = mockStore.talleres.find(
          (t) => t.codigo_invitacion?.toUpperCase() === cleanCode
        );
        if (!matchedTaller) {
          return NextResponse.json(
            { error: "Código de invitación de taller inválido. Verifica con el dueño del local." },
            { status: 400 }
          );
        }
        assignedTallerId = matchedTaller.id_taller;
      }

      const nextTecId = getNextId(mockStore.tecnicos, (t) => t.id_tecnico);
      const nuevoTecnico = {
        id_tecnico: nextTecId,
        nom_1: String(nom_1).trim(),
        nom_2: nom_2 ? String(nom_2).trim() : null,
        apellido_1: String(apellido_1).trim(),
        apellido_2: apellido_2 ? String(apellido_2).trim() : null,
        email: emailLower,
        telefono: String(telefono).trim(),
        password: String(password),
        disponible: true,
        id_taller: assignedTallerId,
        especialidadIds: [1],
      };
      mockStore.tecnicos.push(nuevoTecnico);

      // Si eligió un taller por Vía A (solicitud sin código), crear solicitud pendiente
      const reqTallerId = id_taller_solicitado ? parseInt(String(id_taller_solicitado), 10) : NaN;
      if (!assignedTallerId && !isNaN(reqTallerId)) {
        const existeTaller = mockStore.talleres.some((t) => t.id_taller === reqTallerId);
        if (existeTaller) {
          if (!Array.isArray(mockStore.solicitudes_tecnicos)) {
            mockStore.solicitudes_tecnicos = [];
          }
          mockStore.solicitudes_tecnicos.push({
            id_solicitud: getNextId(mockStore.solicitudes_tecnicos, (s) => s.id_solicitud),
            id_tecnico: nextTecId,
            id_taller: reqTallerId,
            mensaje:
              String(mensaje_solicitud || "").trim() ||
              "Hola, solicito integrarme al equipo técnico de este taller.",
            estado: "PENDIENTE",
            creada_en: new Date(),
            respondida_en: null,
          });
        }
      }

      return NextResponse.json(
        {
          message: assignedTallerId
            ? "Técnico vinculado al taller exitosamente"
            : "Cuenta creada y solicitud enviada al taller",
          user: { ...nuevoTecnico, password: undefined },
        },
        { status: 201 }
      );
    } else {
      const nuevoCliente = {
        id_usuario: getNextId(mockStore.usuarios, (u) => u.id_usuario),
        nom_1: String(nom_1).trim(),
        nom_2: nom_2 ? String(nom_2).trim() : null,
        apellido_1: String(apellido_1).trim(),
        apellido_2: apellido_2 ? String(apellido_2).trim() : null,
        telefono: String(telefono).trim(),
        email: emailLower,
        password: String(password),
        role: "CLIENTE",
      };
      mockStore.usuarios.push(nuevoCliente);
      return NextResponse.json(
        { message: "Cliente creado exitosamente", user: { ...nuevoCliente, password: undefined } },
        { status: 201 }
      );
    }
  } catch (error) {
    console.error("Error en el registro:", error);
    return NextResponse.json({ error: "Error interno del servidor." }, { status: 500 });
  }
}