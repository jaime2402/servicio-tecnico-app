import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import {
  getFullTalleres,
  getNextId,
  getRefaccionesByTaller,
  getSolicitudesRefaccionesByTaller,
  mockStore,
  type CategoriaRefaccion,
  type RefaccionTaller,
} from "@/lib/mock-data";
import { getServiceSupabase } from "@/lib/supabase";
import { invalidateSyncCache, syncStoreWithSupabase } from "@/lib/supabase-sync";

export const dynamic = "force-dynamic";

const ALLOWED_CATS: CategoriaRefaccion[] = [
  "Pantallas",
  "Baterías",
  "Microsoldadura",
  "Térmico",
  "Puertos y Flex",
];

export async function GET() {
  await syncStoreWithSupabase();
  getFullTalleres();
  const session = await getServerSession(authOptions);
  const user = session?.user as { id?: string; role?: string } | undefined;
  if (!user?.id || user.role !== "TALLER") {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const tallerId = parseInt(user.id, 10);
  return NextResponse.json(
    {
      refacciones: getRefaccionesByTaller(tallerId),
      solicitudes: getSolicitudesRefaccionesByTaller(tallerId),
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}

export async function POST(request: Request) {
  try {
    await syncStoreWithSupabase();
    getFullTalleres();
    const session = await getServerSession(authOptions);
    const user = session?.user as { id?: string; role?: string } | undefined;
    if (!user?.id || user.role !== "TALLER") {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }

    const tallerId = parseInt(user.id, 10);
    const body = await request.json();

    const nombre = String(body.nombre || "").trim();
    const skuRaw = String(body.sku || "").trim().toUpperCase();
    const categoriaRaw = String(body.categoria || "Puertos y Flex");
    const categoria: CategoriaRefaccion = ALLOWED_CATS.includes(
      categoriaRaw as CategoriaRefaccion
    )
      ? (categoriaRaw as CategoriaRefaccion)
      : "Puertos y Flex";
    const compatibilidad = String(body.compatibilidad || "").trim() || "Multimarca";
    const stock = Math.max(0, parseInt(String(body.stock ?? "1"), 10) || 0);
    const stockMinimo = Math.max(1, parseInt(String(body.stock_minimo ?? "2"), 10) || 2);
    const costoUnitario = Math.max(0, Number(body.costo_unitario) || 0);
    const precioSugerido = Math.max(
      costoUnitario,
      Number(body.precio_sugerido) || Math.round(costoUnitario * 1.65)
    );
    const ubicacion = String(body.ubicacion_estante || "").trim() || "Estante General";

    if (nombre.length < 3) {
      return NextResponse.json(
        { error: "Ingresa un nombre válido para la refacción (mín. 3 caracteres)." },
        { status: 400 }
      );
    }

    if (!Array.isArray(mockStore.refacciones_taller)) {
      mockStore.refacciones_taller = [];
    }

    const nextId = getNextId(mockStore.refacciones_taller, (r) => r.id_refaccion);
    const sku =
      skuRaw || `LFX-T${tallerId}-${String(nextId).padStart(3, "0")}`;

    const nueva: RefaccionTaller = {
      id_refaccion: nextId,
      id_taller: tallerId,
      sku,
      nombre: nombre.slice(0, 90),
      categoria,
      compatibilidad: compatibilidad.slice(0, 90),
      stock,
      stock_minimo: stockMinimo,
      costo_unitario: Number(costoUnitario.toFixed(2)),
      precio_sugerido: Number(precioSugerido.toFixed(2)),
      ubicacion_estante: ubicacion.slice(0, 40),
    };

    mockStore.refacciones_taller.push(nueva);

    // Persistencia directa en Supabase
    try {
      const sb = getServiceSupabase();
      const { data: dbRef } = await sb
        .from("refacciones_taller")
        .insert({
          id_taller: tallerId,
          sku: nueva.sku,
          nombre: nueva.nombre,
          categoria: nueva.categoria as any,
          compatibilidad: nueva.compatibilidad,
          stock: nueva.stock,
          stock_minimo: nueva.stock_minimo,
          costo_unitario: nueva.costo_unitario,
          precio_sugerido: nueva.precio_sugerido,
          ubicacion_estante: nueva.ubicacion_estante,
        })
        .select()
        .single();
      if (dbRef?.id_refaccion) {
        nueva.id_refaccion = dbRef.id_refaccion;
      }
    } catch (err) {
      console.warn("Aviso guardando refacción en Supabase:", err);
    }

    invalidateSyncCache();
    return NextResponse.json(
      {
        success: true,
        refaccion: nueva,
        message: `${nueva.nombre} (${nueva.sku}) agregada al almacén. Ya es visible para tus técnicos.`,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Error en POST /api/taller/inventario:", error);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    await syncStoreWithSupabase();
    getFullTalleres();
    const session = await getServerSession(authOptions);
    const user = session?.user as { id?: string; role?: string } | undefined;
    if (!user?.id || user.role !== "TALLER") {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }

    const tallerId = parseInt(user.id, 10);
    const body = await request.json();

    if (body.action === "AJUSTAR_STOCK") {
      const idRef = parseInt(String(body.id_refaccion || ""), 10);
      const delta = parseInt(String(body.delta || "0"), 10);
      const ref = (mockStore.refacciones_taller || []).find(
        (r) => r.id_refaccion === idRef && r.id_taller === tallerId
      );
      if (!ref) {
        return NextResponse.json({ error: "Refacción no encontrada." }, { status: 404 });
      }
      ref.stock = Math.max(0, Math.min(999, ref.stock + (isNaN(delta) ? 0 : delta)));

      try {
        const sb = getServiceSupabase();
        await sb
          .from("refacciones_taller")
          .update({ stock: ref.stock })
          .eq("id_refaccion", idRef)
          .eq("id_taller", tallerId);
      } catch (err) {
        console.warn("Aviso actualizando stock en Supabase:", err);
      }

      return NextResponse.json({
        success: true,
        refaccion: ref,
        message: `Stock de ${ref.sku} actualizado a ${ref.stock} u.`,
      });
    }

    if (body.action === "EDITAR_PIEZA") {
      const idRef = parseInt(String(body.id_refaccion || ""), 10);
      const ref = (mockStore.refacciones_taller || []).find(
        (r) => r.id_refaccion === idRef && r.id_taller === tallerId
      );
      if (!ref) {
        return NextResponse.json({ error: "Refacción no encontrada." }, { status: 404 });
      }
      if (typeof body.stock === "number" && body.stock >= 0) {
        ref.stock = Math.min(999, Math.floor(body.stock));
      }
      if (typeof body.stock_minimo === "number" && body.stock_minimo >= 1) {
        ref.stock_minimo = Math.floor(body.stock_minimo);
      }
      if (typeof body.costo_unitario === "number" && body.costo_unitario >= 0) {
        ref.costo_unitario = Number(body.costo_unitario.toFixed(2));
      }
      if (typeof body.precio_sugerido === "number" && body.precio_sugerido >= 0) {
        ref.precio_sugerido = Number(body.precio_sugerido.toFixed(2));
      }
      if (typeof body.ubicacion_estante === "string" && body.ubicacion_estante.trim()) {
        ref.ubicacion_estante = body.ubicacion_estante.trim().slice(0, 40);
      }

      try {
        const sb = getServiceSupabase();
        await sb
          .from("refacciones_taller")
          .update({
            stock: ref.stock,
            stock_minimo: ref.stock_minimo,
            costo_unitario: ref.costo_unitario,
            precio_sugerido: ref.precio_sugerido,
            ubicacion_estante: ref.ubicacion_estante,
          })
          .eq("id_refaccion", idRef)
          .eq("id_taller", tallerId);
      } catch (err) {
        console.warn("Aviso actualizando refacción en Supabase:", err);
      }

      return NextResponse.json({
        success: true,
        refaccion: ref,
        message: `${ref.nombre} actualizada correctamente.`,
      });
    }

    if (body.action === "RESOLVER_SOLICITUD") {
      const idSol = parseInt(String(body.id_solicitud_ref || ""), 10);
      const nuevoEstado = String(body.estado || "").toUpperCase();
      let sol = (mockStore.solicitudes_refacciones || []).find(
        (s) => s.id_solicitud_ref === idSol && s.id_taller === tallerId
      );
      if (!sol) {
        await syncStoreWithSupabase(true);
        sol = (mockStore.solicitudes_refacciones || []).find(
          (s) => s.id_solicitud_ref === idSol && s.id_taller === tallerId
        );
      }
      if (!sol) {
        return NextResponse.json({ error: "Solicitud no encontrada." }, { status: 404 });
      }
      if (nuevoEstado !== "EN_CAMINO" && nuevoEstado !== "RECIBIDA") {
        return NextResponse.json({ error: "Estado inválido." }, { status: 400 });
      }
      const prevEstado = sol.estado;
      sol.estado = nuevoEstado;

      let nuevaRefCreada: RefaccionTaller | null = null;
      if (nuevoEstado === "RECIBIDA" && prevEstado !== "RECIBIDA") {
        if (sol.id_refaccion) {
          const ref = (mockStore.refacciones_taller || []).find(
            (r) => r.id_refaccion === sol.id_refaccion && r.id_taller === tallerId
          );
          if (ref) ref.stock += sol.cantidad;
        } else {
          // Si era una pieza especial fuera de catálogo, crearla automáticamente en almacén
          const nextId = getNextId(mockStore.refacciones_taller || [], (r) => r.id_refaccion);
          const costoUnit = Math.max(0, Number(body.costo_unitario) || 450);
          const precioSug = Math.max(
            costoUnit,
            Number(body.precio_sugerido) || Math.round(costoUnit * 1.65)
          );
          nuevaRefCreada = {
            id_refaccion: nextId,
            id_taller: tallerId,
            sku: `LFX-ESP-${String(nextId).padStart(3, "0")}`,
            nombre: sol.nombre_pieza,
            categoria: "Puertos y Flex",
            compatibilidad: sol.id_servicio ? `Orden #${sol.id_servicio}` : "Pedido especial",
            stock: sol.cantidad,
            stock_minimo: 1,
            costo_unitario: Number(costoUnit.toFixed(2)),
            precio_sugerido: Number(precioSug.toFixed(2)),
            ubicacion_estante: "Recepción Pedidos",
          };
          mockStore.refacciones_taller!.push(nuevaRefCreada);
        }
      }

      try {
        const sb = getServiceSupabase();
        await sb
          .from("solicitudes_refacciones")
          .update({ estado: nuevoEstado })
          .eq("id_solicitud_ref", idSol);

        if (nuevoEstado === "RECIBIDA" && prevEstado !== "RECIBIDA") {
          if (sol.id_refaccion) {
            const ref = (mockStore.refacciones_taller || []).find(
              (r) => r.id_refaccion === sol.id_refaccion && r.id_taller === tallerId
            );
            if (ref) {
              await sb
                .from("refacciones_taller")
                .update({ stock: ref.stock })
                .eq("id_refaccion", sol.id_refaccion);
            }
          } else if (nuevaRefCreada) {
            const { data: dbRef } = await sb
              .from("refacciones_taller")
              .insert({
                id_taller: tallerId,
                sku: nuevaRefCreada.sku,
                nombre: nuevaRefCreada.nombre,
                categoria: nuevaRefCreada.categoria as any,
                compatibilidad: nuevaRefCreada.compatibilidad,
                stock: nuevaRefCreada.stock,
                stock_minimo: nuevaRefCreada.stock_minimo,
                costo_unitario: nuevaRefCreada.costo_unitario,
                precio_sugerido: nuevaRefCreada.precio_sugerido,
                ubicacion_estante: nuevaRefCreada.ubicacion_estante,
              })
              .select("id_refaccion")
              .maybeSingle();
            if (dbRef?.id_refaccion) {
              nuevaRefCreada.id_refaccion = dbRef.id_refaccion;
              sol.id_refaccion = dbRef.id_refaccion;
              await sb
                .from("solicitudes_refacciones")
                .update({ id_refaccion: dbRef.id_refaccion })
                .eq("id_solicitud_ref", idSol);
            }
          }
        }
      } catch (err) {
        console.warn("Aviso resolviendo solicitud de refacción en Supabase:", err);
      }

      invalidateSyncCache();
      return NextResponse.json({
        success: true,
        message:
          nuevoEstado === "RECIBIDA"
            ? `Ingreso registrado (+${sol.cantidad}× ${sol.nombre_pieza} disponible en el catálogo técnico).`
            : `Compra de ${sol.nombre_pieza} marcada en camino.`,
      });
    }

    return NextResponse.json({ error: "Acción inválida" }, { status: 400 });
  } catch (error) {
    console.error("Error en PATCH /api/taller/inventario:", error);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  await syncStoreWithSupabase();
  getFullTalleres();
  const session = await getServerSession(authOptions);
  const user = session?.user as { id?: string; role?: string } | undefined;
  if (!user?.id || user.role !== "TALLER") {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const tallerId = parseInt(user.id, 10);
  const { searchParams } = new URL(request.url);
  const idRef = parseInt(searchParams.get("id") || "", 10);
  const idx = (mockStore.refacciones_taller || []).findIndex(
    (r) => r.id_refaccion === idRef && r.id_taller === tallerId
  );
  if (idx === -1) {
    return NextResponse.json({ error: "Refacción no encontrada." }, { status: 404 });
  }
  mockStore.refacciones_taller!.splice(idx, 1);

  try {
    const sb = getServiceSupabase();
    await sb
      .from("refacciones_taller")
      .delete()
      .eq("id_refaccion", idRef)
      .eq("id_taller", tallerId);
  } catch (err) {
    console.warn("Aviso eliminando refacción en Supabase:", err);
  }

  invalidateSyncCache();
  return NextResponse.json({ success: true });
}
