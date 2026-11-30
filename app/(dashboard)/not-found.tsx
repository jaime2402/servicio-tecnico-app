import Link from "next/link";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { ArrowLeft, Compass } from "lucide-react";
import { Button } from "@/components/ui/button";

export default async function DashboardNotFound() {
  const session = await getServerSession(authOptions);
  const role = (session?.user as { role?: string } | undefined)?.role;

  const homeHref =
    role === "ADMIN"
      ? "/admin"
      : role === "TECNICO"
        ? "/tecnico"
        : role === "TALLER"
          ? "/taller/anuncios"
          : "/cliente/anuncios";
  const homeLabel =
    role === "ADMIN"
      ? "Volver al Panel de Despacho"
      : role === "TECNICO"
        ? "Volver a Ruta de Servicios"
        : role === "TALLER"
          ? "Volver al Portal del Taller"
          : "Volver a Anuncios y Promos";

  return (
    <div className="min-h-[60vh] flex items-center justify-center py-12 px-4">
      <div className="max-w-md w-full rounded-2xl border border-border bg-card p-8 text-center space-y-5 shadow-2xs">
        <div className="mx-auto size-14 rounded-2xl bg-primary/10 text-primary flex items-center justify-center">
          <Compass className="w-7 h-7" aria-hidden="true" />
        </div>
        <div className="space-y-1.5">
          <p className="font-mono text-[11px] font-semibold uppercase tracking-widest text-primary">
            Error 404 · Recurso no encontrado
          </p>
          <h1 className="text-xl font-bold text-foreground">
            Esta orden o sección no existe
          </h1>
          <p className="text-xs text-muted-foreground leading-relaxed">
            Es posible que el folio haya sido escrito de forma incorrecta o que el recurso pertenezca a otra cuenta.
          </p>
        </div>

        <Button
          asChild
          className="h-10 px-5 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-semibold"
        >
          <Link href={homeHref}>
            <ArrowLeft className="w-4 h-4 mr-1.5" aria-hidden="true" />
            {homeLabel}
          </Link>
        </Button>
      </div>
    </div>
  );
}
