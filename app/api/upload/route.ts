import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { getServiceSupabase } from "@/lib/supabase";

export const dynamic = "force-dynamic";

const ALLOWED_BUCKETS = ["evidencias", "mensajes", "anuncios", "comprobantes"] as const;
type AllowedBucket = (typeof ALLOWED_BUCKETS)[number];

export async function POST(request: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const bucketParam = searchParams.get("bucket") || "evidencias";
    const bucket: AllowedBucket = ALLOWED_BUCKETS.includes(bucketParam as AllowedBucket)
      ? (bucketParam as AllowedBucket)
      : "evidencias";

    const formData = await request.formData();
    const file = formData.get("file") as File | null;

    if (!file) {
      return NextResponse.json({ error: "No se proporcionó ningún archivo" }, { status: 400 });
    }

    // Validar tipo de imagen
    if (!file.type.startsWith("image/")) {
      return NextResponse.json(
        { error: "Formato no permitido. Solo se aceptan imágenes." },
        { status: 400 }
      );
    }

    // Límite de 5 MB
    if (file.size > 5 * 1024 * 1024) {
      return NextResponse.json(
        { error: "El archivo supera el tamaño máximo permitido de 5 MB." },
        { status: 400 }
      );
    }

    const sb = getServiceSupabase();
    const ext = file.name.split(".").pop() || "jpg";
    const cleanFileName = file.name.replace(/[^a-zA-Z0-9.-]/g, "_");
    const filePath = `${Date.now()}-${Math.random().toString(36).substring(2, 8)}-${cleanFileName}`;

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const { error: uploadError } = await sb.storage
      .from(bucket)
      .upload(filePath, buffer, {
        contentType: file.type,
        upsert: false,
      });

    if (uploadError) {
      console.warn(`Aviso: Error al subir archivo a bucket '${bucket}' de Supabase:`, uploadError);
      return NextResponse.json(
        { error: "No se pudo almacenar la imagen en Supabase Storage" },
        { status: 500 }
      );
    }

    const { data: publicUrlData } = sb.storage.from(bucket).getPublicUrl(filePath);

    return NextResponse.json({
      url: publicUrlData.publicUrl,
      path: filePath,
      bucket,
      fileName: file.name,
      fileSize: file.size,
    });
  } catch (err: any) {
    console.error("Error en POST /api/upload:", err);
    return NextResponse.json(
      { error: "Error interno al procesar la subida." },
      { status: 500 }
    );
  }
}
