import { redirect } from "next/navigation";
import { QrSearchBar } from "@/components/cliente/QrVerificationLookup";
import Link from "next/link";
import { ArrowLeft, QrCode } from "lucide-react";
import { ThemeToggle } from "@/components/ui/ThemeToggle";

export const dynamic = "force-dynamic";

export default async function VerificarIndexPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const params = await searchParams;
  const rawCode = params.codigo || params.qr || params.folio;
  const code = Array.isArray(rawCode) ? rawCode[0] : rawCode;

  if (code && code.trim()) {
    redirect(`/verificar/${encodeURIComponent(code.trim())}`);
  }

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      <header className="border-b border-border bg-card/90 backdrop-blur-md px-6 h-15 flex items-center justify-between">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-xs font-semibold text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="w-4 h-4" />
          Volver al inicio
        </Link>
        <ThemeToggle />
      </header>

      <main className="flex-1 flex items-center justify-center p-6">
        <div className="max-w-lg w-full rounded-2xl border border-border bg-card p-8 shadow-xl text-center space-y-6">
          <div className="size-14 rounded-2xl bg-primary/10 text-primary flex items-center justify-center mx-auto">
            <QrCode className="w-8 h-8" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-foreground">
              Consulta Pública de Equipos y Órdenes
            </h1>
            <p className="text-xs text-muted-foreground mt-1.5">
              Escanea el código QR de tu equipo o ingresa el folio o número de serie para consultar el estado en tiempo real y garantía sin iniciar sesión.
            </p>
          </div>

          <QrSearchBar
            placeholder="Escribe tu folio, serie o escanea el QR..."
            buttonLabel="Consultar Estado"
          />
        </div>
      </main>
    </div>
  );
}
