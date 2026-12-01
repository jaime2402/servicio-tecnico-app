import { NextResponse } from "next/server";
import { getFullTalleres, mockStore, getNextId } from "@/lib/mock-data";
import { getServiceSupabase } from "@/lib/supabase";
import { hashPassword } from "@/lib/password";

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
    const sb = getServiceSupabase();

    // Verificación de unicidad de correo en Supabase
    try {
      const { data: uDup } = await sb
        .from("usuarios")
        .select("id_usuario")
        .ilike("email", emailLower)
        .maybeSingle();

      const { data: tDup } = await sb
        .from("tecnicos")
        .select("id_tecnico")
        .ilike("email", emailLower)
        .maybeSingle();

      const { data: talDup } = await sb
        .from("talleres")
        .select("id_taller")
        .ilike("email_dueno", emailLower)
        .maybeSingle();

      if (uDup || tDup || talDup) {
        return NextResponse.json(
          { error: "Este correo ya está registrado en el sistema" },
          { status: 400 }
        );
      }
    } catch {
      // Fallback a memoria
      const clienteExistente = mockStore.usuarios.find((u) => u.email.toLowerCase() === emailLower);
      const tecnicoExistente = mockStore.tecnicos.find((t) => t.email.toLowerCase() === emailLower);
      if (clienteExistente || tecnicoExistente) {
        return NextResponse.json(
          { error: "Este correo ya está registrado en el sistema" },
          { status: 400 }
        );
      }
    }

    if (normalizedRole === "TECNICO") {
      const cleanCode = String(codigo_invitacion || "").trim().toUpperCase();
      let assignedTallerId: number | null = null;

      // Validación en tiempo real del código de invitación contra Supabase
      if (cleanCode) {
        try {
          const { data: matchedTaller } = await sb
            .from("talleres")
            .select("id_taller")
            .ilike("codigo_invitacion", cleanCode)
            .maybeSingle();

          if (matchedTaller) {
            assignedTallerId = matchedTaller.id_taller;
          } else {
            const memoryMatch = mockStore.talleres.find(
              (t) => t.codigo_invitacion?.toUpperCase() === cleanCode
            );
            if (!memoryMatch) {
              return NextResponse.json(
                { error: "Código de invitación de taller inválido. Verifica con el dueño del local." },
                { status: 400 }
              );
            }
            assignedTallerId = memoryMatch.id_taller;
          }
        } catch {
          const memoryMatch = mockStore.talleres.find(
            (t) => t.codigo_invitacion?.toUpperCase() === cleanCode
          );
          if (!memoryMatch) {
            return NextResponse.json(
              { error: "Código de invitación de taller inválido. Verifica con el dueño del local." },
              { status: 400 }
            );
          }
          assignedTallerId = memoryMatch.id_taller;
        }
      }

      const nextTecId = getNextId(mockStore.tecnicos, (t) => t.id_tecnico);
      const hashedPassword = hashPassword(String(password));
      const nuevoTecnico = {
        id_tecnico: nextTecId,
        nom_1: String(nom_1).trim(),
        nom_2: nom_2 ? String(nom_2).trim() : null,
        apellido_1: String(apellido_1).trim(),
        apellido_2: apellido_2 ? String(apellido_2).trim() : null,
        email: emailLower,
        telefono: String(telefono).trim(),
        password: hashedPassword,
        disponible: true,
        id_taller: assignedTallerId,
        especialidadIds: [1],
      };
      mockStore.tecnicos.push(nuevoTecnico);

      // Persistir técnico en Supabase
      try {
        const { data: dbTec } = await sb
          .from("tecnicos")
          .insert({
            nom_1: nuevoTecnico.nom_1,
            nom_2: nuevoTecnico.nom_2,
            apellido_1: nuevoTecnico.apellido_1,
            apellido_2: nuevoTecnico.apellido_2,
            email: nuevoTecnico.email,
            telefono: nuevoTecnico.telefono,
            password_hash: nuevoTecnico.password,
            disponible: true,
            id_taller: assignedTallerId,
          })
          .select("id_tecnico")
          .single();

        if (dbTec?.id_tecnico) {
          nuevoTecnico.id_tecnico = dbTec.id_tecnico;
        }
      } catch (err) {
        console.warn("Aviso insertando técnico en Supabase:", err);
      }

      // Si eligió un taller por Vía A (solicitud sin código), crear solicitud de vinculación pendiente
      const reqTallerId = id_taller_solicitado ? parseInt(String(id_taller_solicitado), 10) : NaN;
      if (!assignedTallerId && !isNaN(reqTallerId)) {
        if (!Array.isArray(mockStore.solicitudes_tecnicos)) {
          mockStore.solicitudes_tecnicos = [];
        }
        const nuevaSol = {
          id_solicitud: getNextId(mockStore.solicitudes_tecnicos, (s) => s.id_solicitud),
          id_tecnico: nuevoTecnico.id_tecnico,
          id_taller: reqTallerId,
          mensaje:
            String(mensaje_solicitud || "").trim() ||
            "Hola, solicito integrarme al equipo técnico de este taller.",
          estado: "PENDIENTE" as const,
          creada_en: new Date(),
          respondida_en: null,
        };
        mockStore.solicitudes_tecnicos.push(nuevaSol);

        // Guardar solicitud de vinculación en Supabase
        try {
          await sb.from("solicitudes_vinculacion_taller").insert({
            id_tecnico: nuevoTecnico.id_tecnico,
            id_taller: reqTallerId,
            mensaje: nuevaSol.mensaje,
            estado: "PENDIENTE",
          });
        } catch (err) {
          console.warn("Aviso guardando solicitud de vinculación en Supabase:", err);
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
      const hashedPassword = hashPassword(String(password));
      const nuevoCliente = {
        id_usuario: getNextId(mockStore.usuarios, (u) => u.id_usuario),
        nom_1: String(nom_1).trim(),
        nom_2: nom_2 ? String(nom_2).trim() : null,
        apellido_1: String(apellido_1).trim(),
        apellido_2: apellido_2 ? String(apellido_2).trim() : null,
        telefono: String(telefono).trim(),
        email: emailLower,
        password: hashedPassword,
        role: "CLIENTE",
      };
      mockStore.usuarios.push(nuevoCliente);

      // Guardar cliente en Supabase
      try {
        const { data: dbUser } = await sb
          .from("usuarios")
          .insert({
            nom_1: nuevoCliente.nom_1,
            nom_2: nuevoCliente.nom_2,
            apellido_1: nuevoCliente.apellido_1,
            apellido_2: nuevoCliente.apellido_2,
            telefono: nuevoCliente.telefono,
            email: nuevoCliente.email,
            password_hash: nuevoCliente.password,
            role: "CLIENTE",
          })
          .select("id_usuario")
          .single();

        if (dbUser?.id_usuario) {
          nuevoCliente.id_usuario = dbUser.id_usuario;
        }
      } catch (err) {
        console.warn("Aviso insertando usuario cliente en Supabase:", err);
      }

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