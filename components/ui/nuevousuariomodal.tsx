"use client";

import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { AlertCircle, Loader2, UserPlus } from "lucide-react";
import { useRouter } from "next/navigation";

export default function NuevoUsuarioModal({
  talleresOptions = [],
}: {
  talleresOptions?: { id_taller: number; razon_social: string }[];
}) {
  const [open, setOpen] = useState(false);
  const [role, setRole] = useState("CLIENTE");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const router = useRouter();

  const handleOpenChange = (nextOpen: boolean) => {
    setOpen(nextOpen);
    if (!nextOpen) {
      setError("");
    }
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    const form = e.currentTarget;
    const formData = new FormData(form);
    const data = Object.fromEntries(formData);

    try {
      const res = await fetch("/api/usuarios", {
        method: "POST",
        body: JSON.stringify(data),
        headers: { "Content-Type": "application/json" },
      });

      const payload = await res.json().catch(() => ({}));

      if (res.ok) {
        form.reset();
        setOpen(false);
        router.refresh();
      } else {
        setError(payload.error || "No se pudo registrar el usuario.");
      }
    } catch {
      setError("Error de conexión al crear la cuenta.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button className="h-10 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground font-semibold text-xs shadow-xs cursor-pointer">
          <UserPlus className="w-4 h-4 mr-2" aria-hidden="true" />
          Nuevo usuario
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[440px] rounded-2xl border border-border bg-card text-card-foreground">
        <DialogHeader>
          <DialogTitle className="text-lg font-bold tracking-tight text-foreground">
            Registrar cuenta en LinkFix
          </DialogTitle>
          <DialogDescription>
            Crea un acceso para un cliente, especialista técnico o administrador.
          </DialogDescription>
        </DialogHeader>

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-xs font-medium text-destructive"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4 mt-1">
          <div className="space-y-1.5">
            <label htmlFor="nu-nombre" className="text-xs font-semibold text-foreground">
              Nombre completo *
            </label>
            <input
              id="nu-nombre"
              name="nombre"
              placeholder="Ej. Juan Pérez"
              autoComplete="name"
              className="w-full h-10 rounded-xl border border-input bg-background px-3.5 text-sm text-foreground placeholder:text-muted-foreground outline-none focus:border-primary focus:ring-3 focus:ring-primary/15"
              required
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="nu-email" className="text-xs font-semibold text-foreground">
              Correo electrónico *
            </label>
            <input
              id="nu-email"
              name="email"
              type="email"
              placeholder="usuario@linkfix.com"
              autoComplete="email"
              className="w-full h-10 rounded-xl border border-input bg-background px-3.5 text-sm text-foreground placeholder:text-muted-foreground outline-none focus:border-primary focus:ring-3 focus:ring-primary/15"
              required
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="nu-pass" className="text-xs font-semibold text-foreground">
              Contraseña temporal *
            </label>
            <input
              id="nu-pass"
              name="password"
              type="password"
              minLength={6}
              placeholder="Mínimo 6 caracteres"
              autoComplete="new-password"
              className="w-full h-10 rounded-xl border border-input bg-background px-3.5 text-sm text-foreground placeholder:text-muted-foreground outline-none focus:border-primary focus:ring-3 focus:ring-primary/15"
              required
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="nu-role" className="text-xs font-semibold text-foreground">
              Rol del usuario *
            </label>
            <select
              id="nu-role"
              name="role"
              value={role}
              onChange={(e) => setRole(e.target.value)}
              className="w-full h-10 rounded-xl border border-input bg-background px-3.5 text-sm text-foreground outline-none focus:border-primary focus:ring-3 focus:ring-primary/15"
              required
            >
              <option value="CLIENTE">Cliente</option>
              <option value="TECNICO">Técnico</option>
              <option value="ADMIN">Administrador</option>
            </select>
            <p className="text-[11px] text-muted-foreground">
              Los talleres se afilian desde Centros LinkFix (requieren RFC y dirección).
            </p>
          </div>
          {role === "TECNICO" && (
            <div className="space-y-1.5">
              <label htmlFor="nu-taller" className="text-xs font-semibold text-foreground">
                Sucursal asignada
              </label>
              <select
                id="nu-taller"
                name="id_taller"
                defaultValue="NONE"
                className="w-full h-10 rounded-xl border border-input bg-background px-3.5 text-sm text-foreground outline-none focus:border-primary focus:ring-3 focus:ring-primary/15"
              >
                <option value="NONE">Sin sucursal (deberá solicitar vinculación)</option>
                {talleresOptions.map((t) => (
                  <option key={t.id_taller} value={t.id_taller}>
                    {t.razon_social}
                  </option>
                ))}
              </select>
            </div>
          )}
          <Button
            type="submit"
            disabled={loading}
            className="w-full h-11 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground font-semibold text-sm cursor-pointer"
          >
            {loading ? (
              <span className="flex items-center justify-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                Guardando...
              </span>
            ) : (
              "Crear usuario"
            )}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
