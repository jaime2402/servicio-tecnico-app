import { getFullTecnicos } from "@/lib/mock-data";
import { syncStoreWithSupabase } from "@/lib/supabase-sync";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect, notFound } from "next/navigation";
import {
  MessageSquare,
  ShieldCheck,
  Award,
  ArrowLeft,
  Store,
  Briefcase,
  Mail,
  Laptop,
  Calendar,
} from "lucide-react";
import Link from "next/link";
import TechnicianScorecard, {
  renderRatingStars,
} from "@/components/dashboard/TechnicianScorecard";

export const dynamic = "force-dynamic";

type Props = {
  params: Promise<{ id: string }>;
};

export default async function PerfilTecnicoDesdeAdmin({ params }: Props) {
  await syncStoreWithSupabase();
  const { id } = await params;
  const session = await getServerSession(authOptions);
  const user = session?.user as { id: string; role: string } | undefined;

  if (!user || user.role !== "ADMIN") {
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
        cliente: `${servicio.usuarios.nom_1} ${servicio.usuarios.apellido_1}`,
        equipo: `${servicio.equipos.marca} ${servicio.equipos.modelo}`,
      }))
    )
    .sort((a, b) => new Date(b.fecha || 0).getTime() - new Date(a.fecha || 0).getTime());

  const totalReseñas = reseñas.length;

  return (
    <div className="space-y-6 pb-8">
      {/* Volver */}
      <Link
        href="/admin/tecnicos"
        className="inline-flex items-center gap-2 min-h-[44px] sm:min-h-0 text-xs font-semibold text-muted-foreground hover:text-primary transition-colors"
      >
        <ArrowLeft className="w-4 h-4" aria-hidden="true" />
        Volver a plantilla técnica
      </Link>

      {/* Cabecera: Identidad + Evaluación */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 rounded-2xl border border-border bg-card p-6 space-y-5 shadow-2xs">
          <div className="flex flex-col sm:flex-row sm:items-center gap-4">
            <div className="size-16 rounded-2xl bg-primary/10 border border-primary/20 text-primary font-bold text-xl flex items-center justify-center shrink-0">
              {iniciales}
            </div>
            <div className="space-y-1 min-w-0">
              <div className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-primary">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" aria-hidden="true" />
                Expediente de control interno
              </div>
              <h1 className="text-2xl font-bold tracking-tight text-foreground truncate">
                {nombreCompleto}
              </h1>
              <p className="text-xs text-muted-foreground flex items-center gap-1.5 font-mono">
                <Mail className="w-3.5 h-3.5" aria-hidden="true" />
                {tecnico.email}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 pt-3 border-t border-border">
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-muted/50 px-3 py-1.5 text-xs font-medium text-foreground">
              <Store className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
              {tecnico.talleres?.razon_social || "Sucursal no asignada"}
            </span>
            <span
              className={
                tecnico.disponible
                  ? "inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300"
                  : "inline-flex items-center gap-1.5 rounded-lg border border-amber-500/25 bg-amber-500/10 px-3 py-1.5 text-xs font-semibold text-amber-700 dark:text-amber-300"
              }
            >
              <span
                aria-hidden="true"
                className={`size-1.5 rounded-full ${
                  tecnico.disponible ? "bg-emerald-500" : "bg-amber-500"
                }`}
              />
              {tecnico.disponible ? "Disponible en taller" : "En servicio de campo"}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-muted/50 px-3 py-1.5 text-xs font-medium text-muted-foreground tabular-nums">
              <Laptop className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
              {tecnico.servicios.length}{" "}
              {tecnico.servicios.length === 1 ? "servicio histórico" : "servicios históricos"}
            </span>
          </div>
        </div>

        {/* Scorecard compartido */}
        <TechnicianScorecard
          title="Evaluación auditada"
          reviews={reseñas}
          className="lg:col-span-5"
        />
      </div>

      {/* Especialidades y Reseñas */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-4 rounded-2xl border border-border bg-card p-5 space-y-3 shadow-2xs">
          <h2 className="text-sm font-bold text-foreground flex items-center gap-2 pb-3 border-b border-border">
            <Award className="w-4 h-4 text-primary" aria-hidden="true" />
            Especialidades certificadas
          </h2>
          <div className="space-y-2">
            {especialidades.length > 0 ? (
              especialidades.map((esp, i) => (
                <div
                  key={i}
                  className="flex items-center gap-2.5 rounded-xl border border-border bg-muted/40 px-3.5 py-2.5 text-xs font-semibold text-foreground"
                >
                  <Briefcase className="w-3.5 h-3.5 text-primary shrink-0" aria-hidden="true" />
                  {esp}
                </div>
              ))
            ) : (
              <p className="text-xs text-muted-foreground">Sin especialidades registradas.</p>
            )}
          </div>
        </div>

        <div className="lg:col-span-8 space-y-3">
          <h2 className="text-sm font-bold text-foreground flex items-center gap-2">
            <MessageSquare className="w-4 h-4 text-primary" aria-hidden="true" />
            Historial de calificaciones ({totalReseñas})
          </h2>

          {reseñas.length === 0 ? (
            <div className="rounded-2xl border border-border bg-card p-10 text-center space-y-2">
              <MessageSquare className="w-7 h-7 text-muted-foreground mx-auto" aria-hidden="true" />
              <p className="text-sm font-semibold text-foreground">Sin reseñas registradas</p>
              <p className="text-xs text-muted-foreground">
                Este especialista aún no cuenta con comentarios auditados por clientes.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {reseñas.map((res) => (
                <div
                  key={res.id}
                  className="rounded-2xl border border-border bg-card p-5 space-y-3 shadow-2xs"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-bold text-foreground">{res.cliente}</h3>
                      <p className="text-xs text-muted-foreground mt-0.5">{res.equipo}</p>
                    </div>
                    <div
                      className="flex items-center gap-1 rounded-lg border border-border bg-muted/40 px-2 py-1"
                      aria-label={`${res.estrellas} de 5 estrellas`}
                    >
                      {renderRatingStars(res.estrellas)}
                    </div>
                  </div>
                  <p className="text-sm text-foreground/90 bg-muted/40 border border-border rounded-xl p-3.5 leading-relaxed">
                    &ldquo;{res.comentario}&rdquo;
                  </p>
                  <p className="text-[11px] text-muted-foreground flex items-center justify-end gap-1.5">
                    <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                    {res.fecha
                      ? new Date(res.fecha).toLocaleDateString("es-MX", {
                          year: "numeric",
                          month: "short",
                          day: "numeric",
                        })
                      : "Sin fecha"}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
