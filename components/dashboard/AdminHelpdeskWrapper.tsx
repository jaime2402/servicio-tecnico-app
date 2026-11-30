"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { Headphones, MessageSquare, ShieldAlert } from "lucide-react";
import SupportDeskClient, {
  type SerializedSupportTicket,
} from "@/components/dashboard/SupportDeskClient";
import MessagingWorkspaceClient, {
  type ThreadSummaryItem,
} from "@/components/dashboard/MessagingWorkspaceClient";
import { cn } from "@/lib/utils";

type AdminSupportTab = "HELPDESK" | "ORDENES";

export default function AdminHelpdeskWrapper({
  initialTickets,
  initialThreads,
}: {
  initialTickets: SerializedSupportTicket[];
  initialThreads: ThreadSummaryItem[];
}) {
  const router = useRouter();
  const [tab, setTab] = useState<AdminSupportTab>("HELPDESK");

  const openTicketsCount = initialTickets.filter(
    (t) => t.estado !== "RESUELTO"
  ).length;

  const handleJumpToOrderChat = (idServicio: number) => {
    setTab("ORDENES");
    router.replace(`/admin/mensajes?orden=${idServicio}`);
  };

  return (
    <div className="space-y-5">
      {/* Encabezado unificado separando Mesa de Ayuda vs Supervisión de Órdenes */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-1">
          <p className="font-mono text-[11px] font-semibold uppercase tracking-widest text-primary">
            Mesa de Ayuda Central · Atención Multi-Rol
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
            Soporte HQ y supervisión de chats
          </h1>
          <p className="text-sm text-muted-foreground max-w-2xl">
            Atiende tickets directos de clientes, talleres y técnicos por separado de los chats operativos de reparación.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Cambiar entre Mesa de Ayuda y Supervisión de Órdenes"
          className="inline-flex flex-wrap items-center gap-1 rounded-xl bg-muted/70 p-1 border border-border/60 w-fit shrink-0"
        >
          {(
            [
              {
                id: "HELPDESK",
                label: "Mesa de Ayuda (Tickets)",
                count: openTicketsCount,
                icon: Headphones,
              },
              {
                id: "ORDENES",
                label: "Supervisión de Órdenes",
                count: initialThreads.length,
                icon: MessageSquare,
              },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(item.id)}
                className={cn(
                  "relative h-9 px-3.5 rounded-lg text-xs font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer",
                  active ? "text-foreground" : "text-muted-foreground hover:text-foreground"
                )}
              >
                {active && (
                  <motion.span
                    layoutId="admin-support-mode-pill"
                    transition={{ type: "spring", stiffness: 420, damping: 34 }}
                    aria-hidden="true"
                    className="absolute inset-0 rounded-lg bg-card border border-border shadow-2xs"
                  />
                )}
                <Icon className="w-3.5 h-3.5 relative z-10 text-primary" aria-hidden="true" />
                <span className="relative z-10">{item.label}</span>
                <span className="relative z-10 rounded-md bg-muted px-1.5 py-0.5 font-mono text-[10px] tabular-nums">
                  {item.count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {tab === "HELPDESK" ? (
        <SupportDeskClient
          userRole="ADMIN"
          initialTickets={initialTickets}
          onOpenOrderChat={handleJumpToOrderChat}
        />
      ) : (
        <div className="space-y-4">
          <div className="rounded-2xl border border-amber-500/30 bg-amber-500/[0.06] px-4 py-3 flex items-start gap-2.5 text-xs">
            <ShieldAlert
              className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <p className="text-foreground/90 leading-relaxed">
              <strong className="font-semibold">Modo Supervisión de Órdenes:</strong>{" "}
              estos son los chats operativos directos entre <strong>Cliente ↔ Técnico</strong> sobre cada reparación. Intervén aquí únicamente para auditoría o mediación de disputas; los tickets formales de soporte se gestionan en la pestaña <strong>Mesa de Ayuda</strong>.
            </p>
          </div>
          <MessagingWorkspaceClient
            userRole="ADMIN"
            initialThreads={initialThreads}
          />
        </div>
      )}
    </div>
  );
}
