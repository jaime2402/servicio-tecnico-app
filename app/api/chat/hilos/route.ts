import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { buildMessagingThreads } from "@/lib/mock-data";
import { syncStoreWithSupabase } from "@/lib/supabase-sync";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }

    await syncStoreWithSupabase();

    const user = session.user as { id?: string; role?: string };
    const role = user.role || "CLIENTE";
    const userId = parseInt(user.id || "1", 10);
    const threads = buildMessagingThreads(role, userId);

    return NextResponse.json(
      { success: true, role, threads },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("Error obteniendo hilos de mensajería:", error);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}
