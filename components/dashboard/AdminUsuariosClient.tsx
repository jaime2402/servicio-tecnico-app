"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  Download,
  Loader2,
  Mail,
  Phone,
  Search,
  ShieldCheck,
  Store,
  Trash2,
  User,
  Users,
  Wrench,
} from "lucide-react";
import NuevoUsuarioModal from "@/components/ui/nuevousuariomodal";
import { useToast } from "@/components/ui/ToastProvider";
import { cn } from "@/lib/utils";

export type AdminAccountRole = "CLIENTE" | "TECNICO" | "TALLER" | "ADMIN";

export interface AdminAccountRow {
  key: string;
  id: number;
  nombre: string;
  email: string;
  telefono: string | null;
  role: AdminAccountRole;
  detalle: string;
  metrica: number;
  metricaLabel: string;
  estado: "ACTIVO" | "OCUPADO" | "PENDIENTE";
}

type RoleFilter = "ALL" | AdminAccountRole;

const ROLE_META: Record<
  AdminAccountRole,
  { label: string; icon: typeof User; badge: string }
> = {
  TALLER: {
    label: "Talleres",
    icon: Store,
    badge: "border-primary/30 bg-primary/10 text-primary",
  },
  TECNICO: {
    label: "Técnicos",
    icon: Wrench,
    badge: "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300",
  },
  CLIENTE: {
    label: "Clientes",
    icon: User,
    badge: "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  },
  ADMIN: {
    label: "Admins",
    icon: ShieldCheck,
    badge: "border-border bg-muted text-foreground",
  },
};

const PROTECTED = new Set([
  "admin@linkfix.com",
  "cliente@linkfix.com",
  "tecnico@linkfix.com",
  "miguel@linkfix.com",
  "taller@linkfix.com",
]);

function initials(name: string) {
  const p = name.trim().split(/\s+/);
  return ((p[0]?.[0] || "") + (p[1]?.[0] || "")).toUpperCase() || "LF";
}

export default function AdminUsuariosClient({
  accounts,
  currentEmail,
  talleresOptions,
}: {
  accounts: AdminAccountRow[];
  currentEmail: string;
  talleresOptions: { id_taller: number; razon_social: string }[];
}) {
  const router = useRouter();
  const toast = useToast();
  const [filter, setFilter] = useState<RoleFilter>("ALL");
  const [query, setQuery] = useState("");
  const [confirmKey, setConfirmKey] = useState<string | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);

  const counts = useMemo(() => {
    const c: Record<RoleFilter, number> = {
      ALL: accounts.length,
      TALLER: 0,
      TECNICO: 0,
      CLIENTE: 0,
      ADMIN: 0,
    };
    for (const a of accounts) c[a.role] += 1;
    return c;
  }, [accounts]);

  const pendientes = accounts.filter((a) => a.estado === "PENDIENTE").length;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return accounts.filter((a) => {
      if (filter !== "ALL" && a.role !== filter) return false;
      if (!q) return true;
      return [a.nombre, a.email, a.detalle, a.telefono || ""].join(" ").toLowerCase().includes(q);
    });
  }, [accounts, filter, query]);

  const handleDelete = async (acc: AdminAccountRow) => {
    setBusyKey(acc.key);
    try {
      const res = await fetch(`/api/usuarios?role=${acc.role}&id=${acc.id}`, {
        method: "DELETE",
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        toast.success("Cuenta dada de baja", data.message || acc.email);
        router.refresh();
      } else {
        toast.error("No se pudo eliminar", data.error || "Intenta de nuevo.");
      }
    } finally {
      setBusyKey(null);
      setConfirmKey(null);
    }
  };

  const exportCsv = () => {
    const header = ["Rol", "ID", "Nombre", "Correo", "Telefono", "Detalle", "Estado"];
    const rows = filtered.map((a) =>
      [a.role, a.id, a.nombre, a.email, a.telefono || "", a.detalle, a.estado]
        .map((v) => `"${String(v).replace(/"/g, '""')}"`)
        .join(",")
    );
    const csv = "\uFEFF" + [header.join(","), ...rows].join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8;" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `linkfix-usuarios-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Directorio exportado", `${filtered.length} cuentas en CSV.`);
  };

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <p className="font-mono text-[11px] font-semibold uppercase tracking-widest text-primary">
            Identidad y Accesos · CRM de la Red
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
            Usuarios y roles
          </h1>
          <p className="text-sm text-muted-foreground max-w-2xl">
            Directorio unificado de talleres, técnicos, clientes y administradores con búsqueda, filtros por rol, altas y bajas seguras.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={exportCsv}
            className="h-10 px-3.5 rounded-xl border border-border bg-card hover:bg-muted text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-4 h-4 text-primary" aria-hidden="true" />
            Exportar CSV
          </button>
          <NuevoUsuarioModal talleresOptions={talleresOptions} />
        </div>
      </div>

      {/* KPI por rol */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {(["TALLER", "TECNICO", "CLIENTE", "ADMIN"] as const).map((r) => {
          const meta = ROLE_META[r];
          const Icon = meta.icon;
          return (
            <button
              key={r}
              type="button"
              onClick={() => setFilter(filter === r ? "ALL" : r)}
              className={cn(
                "text-left rounded-2xl border bg-card p-5 space-y-1 shadow-2xs transition-colors cursor-pointer",
                filter === r ? "border-primary/50 ring-2 ring-primary/15" : "border-border hover:border-primary/30"
              )}
            >
              <div className="flex items-center justify-between text-xs text-muted-foreground font-medium">
                <span>{meta.label}</span>
                <Icon className="w-4 h-4 text-primary" aria-hidden="true" />
              </div>
              <p className="text-2xl font-bold text-foreground tabular-nums">{counts[r]}</p>
              <p className="text-xs text-muted-foreground">
                {r === "TECNICO" || r === "TALLER"
                  ? `${accounts.filter((a) => a.role === r && a.estado === "PENDIENTE").length} pendientes de aprobación`
                  : "Cuentas activas"}
              </p>
            </button>
          );
        })}
      </div>

      {pendientes > 0 && (
        <div className="rounded-2xl border border-amber-500/35 bg-amber-500/[0.06] px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-semibold text-amber-700 dark:text-amber-300">
            {pendientes} cuenta{pendientes === 1 ? "" : "s"} requiere{pendientes === 1 ? "" : "n"} revisión (técnicos sin sucursal o talleres sin KYB).
          </span>
          <div className="flex gap-3">
            <Link href="/admin/tecnicos" className="font-semibold text-primary hover:underline">
              Revisar técnicos →
            </Link>
            <Link href="/admin/talleres" className="font-semibold text-primary hover:underline">
              Revisar KYB →
            </Link>
          </div>
        </div>
      )}

      {/* Tabs + buscador */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Filtrar por rol"
          className="inline-flex flex-wrap items-center gap-1 rounded-xl bg-muted/70 p-1 w-fit border border-border/60"
        >
          {(["ALL", "TALLER", "TECNICO", "CLIENTE", "ADMIN"] as const).map((r) => {
            const active = filter === r;
            return (
              <button
                key={r}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setFilter(r)}
                className={cn(
                  "relative h-9 px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer",
                  active ? "text-foreground" : "text-muted-foreground hover:text-foreground"
                )}
              >
                {active && (
                  <motion.span
                    layoutId="admin-users-role-pill"
                    transition={{ type: "spring", stiffness: 420, damping: 34 }}
                    aria-hidden="true"
                    className="absolute inset-0 rounded-lg bg-card border border-border shadow-2xs"
                  />
                )}
                <span className="relative z-10">{r === "ALL" ? "Todos" : ROLE_META[r].label}</span>
                <span className="relative z-10 font-mono text-[10px] opacity-75 tabular-nums">
                  {counts[r]}
                </span>
              </button>
            );
          })}
        </div>
        <label className="relative w-full sm:w-72">
          <span className="sr-only">Buscar cuenta</span>
          <Search
            className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar nombre, correo, sucursal..."
            className="w-full h-10 rounded-xl border border-input bg-card pl-9 pr-3 text-xs text-foreground placeholder:text-muted-foreground outline-none focus:border-primary"
          />
        </label>
      </div>

      {/* Lista */}
      <div className="rounded-2xl border border-border bg-card shadow-2xs overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-12 text-center space-y-2">
            <Users className="w-8 h-8 text-muted-foreground mx-auto" aria-hidden="true" />
            <p className="text-sm font-semibold text-foreground">Sin cuentas en esta vista</p>
            <p className="text-xs text-muted-foreground">Ajusta el filtro o la búsqueda.</p>
          </div>
        ) : (
          <ul className="divide-y divide-border">
            <AnimatePresence initial={false}>
              {filtered.map((acc) => {
                const meta = ROLE_META[acc.role];
                const isProtected =
                  PROTECTED.has(acc.email.toLowerCase()) ||
                  acc.email.toLowerCase() === currentEmail.toLowerCase();
                const canDelete = acc.role !== "TALLER" && !isProtected;
                const confirming = confirmKey === acc.key;
                const busy = busyKey === acc.key;
                return (
                  <motion.li
                    key={acc.key}
                    layout
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.18 }}
                    className="p-4 sm:px-5 flex flex-col md:flex-row md:items-center justify-between gap-3 hover:bg-muted/25 transition-colors"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <span className="size-10 rounded-xl bg-primary/10 border border-primary/20 text-primary text-xs font-bold flex items-center justify-center shrink-0">
                        {initials(acc.nombre)}
                      </span>
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-bold text-foreground truncate">{acc.nombre}</span>
                          <span
                            className={cn(
                              "rounded-md border px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase",
                              meta.badge
                            )}
                          >
                            {acc.role}
                          </span>
                          <span
                            className={cn(
                              "inline-flex items-center gap-1 text-[10px] font-semibold",
                              acc.estado === "ACTIVO"
                                ? "text-emerald-600 dark:text-emerald-400"
                                : acc.estado === "PENDIENTE"
                                  ? "text-amber-600 dark:text-amber-400"
                                  : "text-muted-foreground"
                            )}
                          >
                            <span
                              className={cn(
                                "size-1.5 rounded-full",
                                acc.estado === "ACTIVO"
                                  ? "bg-emerald-500"
                                  : acc.estado === "PENDIENTE"
                                    ? "bg-amber-500 animate-pulse"
                                    : "bg-muted-foreground"
                              )}
                            />
                            {acc.estado === "ACTIVO" ? "Activo" : acc.estado === "PENDIENTE" ? "Pendiente" : "Ocupado / Pausado"}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
                          <span className="inline-flex items-center gap-1">
                            <Mail className="w-3 h-3" aria-hidden="true" />
                            {acc.email}
                          </span>
                          {acc.telefono && (
                            <span className="inline-flex items-center gap-1">
                              <Phone className="w-3 h-3" aria-hidden="true" />
                              {acc.telefono}
                            </span>
                          )}
                          <span>{acc.detalle}</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0 pl-13 md:pl-0">
                      {acc.metricaLabel && (
                        <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
                          <strong className="text-foreground">{acc.metrica}</strong> {acc.metricaLabel}
                        </span>
                      )}
                      {acc.role === "TECNICO" && (
                        <Link
                          href={`/admin/tecnicos/${acc.id}`}
                          className="text-xs font-semibold text-primary hover:underline"
                        >
                          Expediente
                        </Link>
                      )}
                      {acc.role === "TALLER" && (
                        <Link href="/admin/talleres" className="text-xs font-semibold text-primary hover:underline">
                          Gestionar sede
                        </Link>
                      )}
                      {canDelete &&
                        (confirming ? (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleDelete(acc)}
                              className="h-8 px-2.5 rounded-lg bg-destructive text-destructive-foreground text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                            >
                              {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : "Confirmar baja"}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmKey(null)}
                              className="h-8 px-2.5 rounded-lg border border-border text-xs font-semibold cursor-pointer"
                            >
                              Cancelar
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmKey(acc.key)}
                            aria-label={`Dar de baja a ${acc.nombre}`}
                            className="size-8 rounded-lg border border-border text-muted-foreground hover:text-destructive hover:border-destructive/30 inline-flex items-center justify-center cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        ))}
                      {isProtected && (
                        <span className="font-mono text-[10px] text-muted-foreground" title="Cuenta protegida">
                          PROTEGIDA
                        </span>
                      )}
                    </div>
                  </motion.li>
                );
              })}
            </AnimatePresence>
          </ul>
        )}
      </div>
    </div>
  );
}
