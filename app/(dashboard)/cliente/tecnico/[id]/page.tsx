import { getFullTecnicos } from "@/lib/mock-data";
import { syncStoreWithSupabase } from "@/lib/supabase-sync";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect, notFound } from "next/navigation";
import {
  Star,
  MessageSquare,
  ShieldCheck,
  Award,
  ArrowLeft,
  Store,
  Calendar,
  CheckCircle2,
} from "lucide-react";
import Link from "next/link";
import TechnicianScorecard, {
  renderRatingStars,
} from "@/components/dashboard/TechnicianScorecard";

export const dynamic = "force-dynamic";

type Props = {
  params: Promise<{ id: string }>;
};

export default async function PerfilPublicoTecnico({ params }: Props) {
  await syncStoreWithSupabase();
  const { id } = await params;
  const session = await getServerSession(authOptions);
  const user = session?.user as { id: string; role: string; name?: string | null } | undefined;

  if (!user || user.role !== "CLIENTE") {
    redirect("/login");
  }

  const tecnico = getFullTecnicos().find((t) => t.id_tecnico === parseInt(id, 10));

  if (!tecnico) {
    notFound();
  }

  const nombreCompleto = [tecnico.nom_1, tecnico.nom_2, tecnico.apellido_1, tecnico.apellido_2]
    .filter(Boolean)
    .join(" ");
  const iniciales = `${tecnico.nom_1?.[0] ?? "T"}${tecnico.apellido_1?.[0] ?? ""}`.toUpperCase();
  const especialidades = tecnico.tecnico_especialidad.map((te) => te.especialidades.nombre);

  const reseñas = tecnico.servicios
    .flatMap((servicio) =>
      servicio.rese_as.map((res) => ({
        id: res.id_rese_a,
        estrellas: res.estrellas || 0,
        comentario: res.comentario || "Sin comentarios adicionales",
        fecha: res.fecha_publicacion,
        cliente: servicio.usuarios.nom_1,
        equipo: `${servicio.equipos.marca} ${servicio.equipos.modelo}`,
      }))
    )
    .sort((a, b) => new Date(b.fecha || 0).getTime() - new Date(a.fecha || 0).getTime());

  const totalReseñas = reseñas.length;

  return (
    <div className="space-y-6 pb-8">
      <Link
        href="/cliente"
        className="inline-flex items-center gap-2 min-h-[44px] sm:min-h-0 text-xs font-semibold text-muted-foreground hover:text-primary transition-colors"
      >
        <ArrowLeft className="w-4 h-4" aria-hidden="true" />
        Volver a mis servicios
      </Link>

      {/* Identidad + Scorecard */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 rounded-2xl border border-border bg-card p-6 space-y-5 shadow-2xs">
          <div className="flex flex-col sm:flex-row sm:items-center gap-4">
            <div className="size-16 rounded-2xl bg-primary/10 border border-primary/20 text-primary font-bold text-xl flex items-center justify-center shrink-0">
              {iniciales}
            </div>
            <div className="space-y-1 min-w-0">
              <div className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                Técnico certificado LinkFix
              </div>
              <h1 className="text-2xl font-bold tracking-tight text-foreground truncate">
                {nombreCompleto}
              </h1>
              <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground pt-0.5">
                <span className="inline-flex items-center gap-1">
                  <Store className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
                  {tecnico.talleres?.razon_social || "Sucursal certificada"}
                </span>
                <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-medium">
                  <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                  Identidad verificada
                </span>
              </div>
            </div>
          </div>

          <div className="space-y-2 pt-3 border-t border-border">
            <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Especialidades técnicas
            </p>
            <div className="flex flex-wrap gap-2">
              {especialidades.length > 0 ? (
                especialidades.map((esp, i) => (
                  <span
                    key={i}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-primary/20 bg-primary/8 px-3 py-1 text-xs font-semibold text-primary"
                  >
                    <Award className="w-3.5 h-3.5" aria-hidden="true" />
                    {esp}
                  </span>
                ))
              ) : (
                <span className="text-xs text-muted-foreground">
                  Especialidades en validación
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Reputación compartida */}
        <TechnicianScorecard
          title="Calificación de clientes"
          countLabelSingular="Opinión"
          countLabelPlural="Opiniones"
          reviews={reseñas}
          className="lg:col-span-5"
        />
      </div>

      {/* Reseñas */}
      <div className="space-y-3">
        <h2 className="text-sm font-bold text-foreground flex items-center gap-2">
          <MessageSquare className="w-4 h-4 text-primary" aria-hidden="true" />
          Reseñas verificadas ({totalReseñas})
        </h2>

        {reseñas.length === 0 ? (
          <div className="rounded-2xl border border-border bg-card p-10 text-center space-y-2">
            <Star className="w-7 h-7 text-muted-foreground mx-auto" aria-hidden="true" />
            <p className="text-sm font-semibold text-foreground">Aún no hay reseñas públicas</p>
            <p className="text-xs text-muted-foreground">
              Este especialista es reciente en la plataforma o aún no acumula calificaciones.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {reseñas.map((res) => (
              <div
                key={res.id}
                className="rounded-2xl border border-border bg-card p-5 flex flex-col justify-between gap-4 shadow-2xs"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-bold text-foreground">{res.cliente}</h3>
                      <p className="text-xs text-muted-foreground mt-0.5 flex items-center gap-1">
                        <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" aria-hidden="true" />
                        {res.equipo}
                      </p>
                    </div>
                    <div
                      className="flex items-center gap-0.5 rounded-lg border border-border bg-muted/40 px-2 py-1"
                      aria-label={`${res.estrellas} de 5 estrellas`}
                    >
                      {renderRatingStars(res.estrellas)}
                    </div>
                  </div>
                  <p className="text-sm text-foreground/90 bg-muted/40 border border-border rounded-xl p-3.5 leading-relaxed">
                    &ldquo;{res.comentario}&rdquo;
                  </p>
                </div>

                <p className="text-[11px] text-muted-foreground flex items-center gap-1.5 pt-2 border-t border-border">
                  <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                  {res.fecha
                    ? new Date(res.fecha).toLocaleDateString("es-MX", {
                        year: "numeric",
                        month: "long",
                        day: "numeric",
                      })
                    : ""}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
