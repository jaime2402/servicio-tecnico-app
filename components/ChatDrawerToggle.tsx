"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { ArrowRight, MessageSquare } from "lucide-react";

export default function ChatDrawerToggle({
  idServicio,
  remitenteTipo,
}: {
  idServicio: number;
  nombreContraparte: string;
  remitenteTipo: "CLIENTE" | "TECNICO";
}) {
  const fullHubHref =
    remitenteTipo === "TECNICO"
      ? `/tecnico/mensajes?orden=${idServicio}`
      : `/cliente/mensajes?orden=${idServicio}`;

  return (
    <Button
      asChild
      variant="outline"
      className="w-full sm:w-auto h-11 sm:h-10 px-4 rounded-xl border-primary/30 bg-primary/10 text-primary hover:bg-primary hover:text-primary-foreground font-semibold text-xs transition-all shrink-0 group"
    >
      <Link href={fullHubHref}>
        <MessageSquare className="w-4 h-4 mr-1.5" aria-hidden="true" />
        Abrir chat
        <ArrowRight
          className="w-3.5 h-3.5 ml-1.5 transition-transform group-hover:translate-x-0.5"
          aria-hidden="true"
        />
      </Link>
    </Button>
  );
}
