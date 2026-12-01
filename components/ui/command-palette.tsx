"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { Dialog as DialogPrimitive } from "radix-ui";
import {
  CalendarClock,
  CheckCircle2,
  Cpu,
  FileText,
  LayoutDashboard,
  LifeBuoy,
  MapPin,
  Megaphone,
  MessageSquare,
  Moon,
  Package,
  Palette,
  Plus,
  QrCode,
  Radio,
  Receipt,
  Search,
  Settings,
  ShieldCheck,
  Star,
  Store,
  Sun,
  UserCircle,
  Users,
  Wrench,
} from "lucide-react";
import { useToast } from "@/components/ui/ToastProvider";
import { APP_THEMES, applyThemeToDom } from "@/lib/themes";
import { cn } from "@/lib/utils";

interface CommandItem {
  id: string;
  group: string;
  label: string;
  hint?: string;
  keywords?: string;
  icon: typeof Search;
  action: () => void;
}

const ROW = 44;
const HEAD = 32;

/**
 * Global Cmd/Ctrl+K Command Palette adapted from 21st.dev (sarmaasis/command-palette, id: 47235).
 * Features gliding arithmetic row highlight, combobox/listbox ARIA, frosted backdrop,
 * role-aware navigation, and instant order/QR lookup.
 */
export function CommandPaletteModal({
  open,
  onOpenChange,
  userRole,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  userRole: string;
}) {
  const router = useRouter();
  const toast = useToast();
  const { setTheme } = useTheme();
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  // Atajo global Cmd+K / Ctrl+K
  useEffect(() => {
    const onGlobalKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        onOpenChange(!open);
      }
    };
    window.addEventListener("keydown", onGlobalKey);
    return () => window.removeEventListener("keydown", onGlobalKey);
  }, [open, onOpenChange]);

  const navigate = (href: string) => {
    onOpenChange(false);
    setQuery("");
    setActive(0);
    router.push(href);
  };

  const baseCommands = useMemo<CommandItem[]>(() => {
    const roleItems: CommandItem[] =
      userRole === "ADMIN"
        ? [
            {
              id: "adm-home",
              group: "Operación Admin",
              label: "Panel de Despacho y Kanban",
              hint: "G D",
              keywords: "admin despacho ordenes kanban",
              icon: LayoutDashboard,
              action: () => navigate("/admin"),
            },
            {
              id: "adm-subs",
              group: "Operación Admin",
              label: "Suscripciones, MRR y Moderación de Anuncios",
              keywords: "suscripciones planes mrr ingresos anuncios moderacion pro partner",
              icon: Receipt,
              action: () => navigate("/admin/suscripciones"),
            },
            {
              id: "adm-audit",
              group: "Operación Admin",
              label: "Auditoría, Reseñas y Garantías",
              keywords: "auditoria bitacora resenas calidad garantias alertas stock",
              icon: ShieldCheck,
              action: () => navigate("/admin/auditoria"),
            },
            {
              id: "adm-msg",
              group: "Operación Admin",
              label: "Mesa de Ayuda (Tickets) y Supervisión de Chats",
              keywords: "soporte helpdesk tickets chat mensajes mediacion",
              icon: LifeBuoy,
              action: () => navigate("/admin/mensajes"),
            },
            {
              id: "adm-tec",
              group: "Operación Admin",
              label: "Plantilla Técnica",
              keywords: "tecnicos especialistas",
              icon: Wrench,
              action: () => navigate("/admin/tecnicos"),
            },
            {
              id: "adm-eq",
              group: "Operación Admin",
              label: "Inventario Tech y QR",
              keywords: "equipos inventario qr",
              icon: Cpu,
              action: () => navigate("/admin/equipos"),
            },
            {
              id: "adm-usr",
              group: "Red y Control",
              label: "Directorio de Usuarios",
              keywords: "usuarios clientes cuentas",
              icon: Users,
              action: () => navigate("/admin/usuarios"),
            },
            {
              id: "adm-tal",
              group: "Red y Control",
              label: "Centros LinkFix (Mapa y KYB)",
              keywords: "talleres sucursales mapa kyb rfc alta",
              icon: Store,
              action: () => navigate("/admin/talleres"),
            },
            {
              id: "adm-cfg",
              group: "Red y Control",
              label: "Ajustes de Plataforma y Temas",
              keywords: "configuracion ajustes garantia sla comisiones tema",
              icon: Settings,
              action: () => navigate("/admin/configuracion"),
            },
          ]
        : userRole === "TALLER"
          ? [
              {
                id: "tal-home",
                group: "Gestión del Taller",
                label: "Resumen y Órdenes del Taller",
                hint: "G T",
                keywords: "taller resumen ordenes asignar",
                icon: LayoutDashboard,
                action: () => navigate("/taller"),
              },
              {
                id: "tal-ads",
                group: "Crecimiento y Visibilidad",
                label: "Anuncios y Promociones (Estudio)",
                hint: "A",
                keywords: "anuncios publicidad promociones ofertas",
                icon: Megaphone,
                action: () => navigate("/taller/anuncios"),
              },
              {
                id: "tal-sub",
                group: "Crecimiento y Visibilidad",
                label: "Suscripción y Plan (Pro / Partner)",
                keywords: "suscripcion plan pro partner",
                icon: Receipt,
                action: () => navigate("/taller/suscripcion"),
              },
              {
                id: "tal-fac",
                group: "Crecimiento y Visibilidad",
                label: "Pagos y Facturación del Taller",
                keywords: "pagos facturacion recibo cfdi tarjeta renovacion",
                icon: Receipt,
                action: () => navigate("/taller/facturacion"),
              },
              {
                id: "tal-agenda",
                group: "Operación del Taller",
                label: "Agenda y Citas del Taller (Calendario)",
                keywords: "agenda calendario citas horarios tecnicos",
                icon: CalendarClock,
                action: () => navigate("/taller/agenda"),
              },
              {
                id: "tal-inv",
                group: "Operación del Taller",
                label: "Inventario y Refacciones (Almacén)",
                keywords: "inventario refacciones piezas stock sku almacen",
                icon: Package,
                action: () => navigate("/taller/inventario"),
              },
              {
                id: "tal-tec",
                group: "Gestión del Taller",
                label: "Mis Técnicos, Solicitudes y Código de Invitación",
                keywords: "tecnicos equipo solicitudes codigo invitacion",
                icon: Wrench,
                action: () => navigate("/taller/tecnicos"),
              },
              {
                id: "tal-cli",
                group: "Gestión del Taller",
                label: "Mis Clientes y Reseñas",
                keywords: "clientes resenas calificaciones historial",
                icon: Users,
                action: () => navigate("/taller/clientes"),
              },
              {
                id: "tal-val",
                group: "Gestión del Taller",
                label: "Valoraciones y Estrellas del Taller",
                keywords: "valoraciones estrellas resenas calificacion reputacion",
                icon: Star,
                action: () => navigate("/taller/valoraciones"),
              },
              {
                id: "tal-sup",
                group: "Gestión del Taller",
                label: "Soporte LinkFix HQ (Tickets)",
                keywords: "soporte ayuda tickets kyb facturacion reclamo",
                icon: LifeBuoy,
                action: () => navigate("/taller/soporte"),
              },
              {
                id: "tal-cfg",
                group: "Gestión del Taller",
                label: "Configuración de Mi Local",
                keywords: "local horario direccion telefono especialidades",
                icon: Store,
                action: () => navigate("/taller/configuracion"),
              },
            ]
        : userRole === "TECNICO"
          ? [
              {
                id: "tec-home",
                group: "Operación Diaria",
                label: "Ruta de Servicios y Cola del Taller",
                hint: "G R",
                keywords: "ruta ordenes pendientes cola tomar",
                icon: LayoutDashboard,
                action: () => navigate("/tecnico"),
              },
              {
                id: "tec-agenda",
                group: "Operación Diaria",
                label: "Agenda y Horarios del Día",
                keywords: "agenda calendario citas visitas gps ruta",
                icon: CalendarClock,
                action: () => navigate("/tecnico/agenda"),
              },
              {
                id: "tec-parts",
                group: "Operación Diaria",
                label: "Refacciones y Stock de Sucursal",
                keywords: "refacciones piezas stock inventario repuestos",
                icon: Package,
                action: () => navigate("/tecnico/refacciones"),
              },
              {
                id: "tec-msg",
                group: "Operación Diaria",
                label: "Centro de Mensajes",
                keywords: "chat clientes fotos",
                icon: MessageSquare,
                action: () => navigate("/tecnico/mensajes"),
              },
              {
                id: "tec-hist",
                group: "Rendimiento y Taller",
                label: "Mis Reparaciones y Comisiones (CSV)",
                keywords: "historial entregadas ingresos comisiones csv liquidaciones",
                icon: CheckCircle2,
                action: () => navigate("/tecnico/historial"),
              },
              {
                id: "tec-toggle-shift",
                group: "Acciones Rápidas",
                label: "Alternar disponibilidad de turno (En turno / Ocupado)",
                hint: "D",
                keywords: "turno disponible ocupado pausa disponibilidad",
                icon: Radio,
                action: async () => {
                  onOpenChange(false);
                  try {
                    const res = await fetch("/api/tecnico/perfil", {
                      method: "PATCH",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ action: "TOGGLE_DISPONIBILIDAD" }),
                    });
                    const data = await res.json();
                    if (res.ok && typeof data.disponible === "boolean") {
                      toast.info(
                        data.disponible
                          ? "Turno activo · Disponible"
                          : "Turno pausado · Ocupado",
                        data.disponible
                          ? "Ahora estás visible para nuevas asignaciones."
                          : "Tu estado cambió a ocupado / en laboratorio."
                      );
                      router.refresh();
                    }
                  } catch {
                    toast.error("Error de red", "No se pudo cambiar tu disponibilidad.");
                  }
                },
              },
              {
                id: "tec-sup",
                group: "Cuenta",
                label: "Soporte LinkFix HQ (Tickets)",
                keywords: "soporte ayuda tickets vinculacion comisiones pin",
                icon: LifeBuoy,
                action: () => navigate("/tecnico/soporte"),
              },
              {
                id: "tec-perf",
                group: "Cuenta",
                label: "Mi Perfil, Especialidades y Rating",
                keywords: "perfil calificacion rating disponibilidad turno password",
                icon: UserCircle,
                action: () => navigate("/tecnico/perfil"),
              },
            ]
          : [
              {
                id: "cli-new",
                group: "Acciones Rápidas",
                label: "Solicitar nueva reparación",
                hint: "N",
                keywords: "nueva solicitud cita reparar",
                icon: Plus,
                action: () => navigate("/nuevo-servicio"),
              },
              {
                id: "cli-home",
                group: "Portal Cliente",
                label: "Mis Órdenes y Acciones Pendientes",
                hint: "G O",
                keywords: "servicios ordenes inicio",
                icon: LayoutDashboard,
                action: () => navigate("/cliente"),
              },
              {
                id: "cli-msg",
                group: "Portal Cliente",
                label: "Mensajes con Técnico",
                keywords: "chat mensajes soporte",
                icon: MessageSquare,
                action: () => navigate("/cliente/mensajes"),
              },
              {
                id: "cli-tal",
                group: "Portal Cliente",
                label: "Explorar Talleres Cercanos",
                keywords: "mapa sucursales talleres",
                icon: MapPin,
                action: () => navigate("/cliente/talleres"),
              },
              {
                id: "cli-ads",
                group: "Portal Cliente",
                label: "Anuncios y Promociones de Talleres",
                keywords: "anuncios promociones ofertas descuentos publicidad talleres",
                icon: Megaphone,
                action: () => navigate("/cliente/anuncios"),
              },
              {
                id: "cli-eq",
                group: "Equipos y Cuenta",
                label: "Mis Equipos y Garantías (90 días)",
                keywords: "equipos boveda garantia qr",
                icon: ShieldCheck,
                action: () => navigate("/cliente/equipos"),
              },
              {
                id: "cli-pay",
                group: "Equipos y Cuenta",
                label: "Pagos y Facturas CFDI",
                keywords: "pagar recibos facturas cfdi transacciones",
                icon: Receipt,
                action: () => navigate("/cliente/transacciones"),
              },
              {
                id: "cli-cfdi",
                group: "Equipos y Cuenta",
                label: "Configurar Datos Fiscales (RFC)",
                keywords: "rfc sat fiscal factura",
                icon: FileText,
                action: () => navigate("/cliente/perfil?tab=fiscal"),
              },
              {
                id: "cli-sup",
                group: "Equipos y Cuenta",
                label: "Centro de Soporte LinkFix (Abrir Ticket)",
                keywords: "soporte ayuda ticket garantia factura reclamo queja",
                icon: LifeBuoy,
                action: () => navigate("/cliente/soporte"),
              },
              {
                id: "cli-perf",
                group: "Equipos y Cuenta",
                label: "Mi Cuenta, Direcciones y WhatsApp",
                keywords: "perfil direcciones alertas whatsapp",
                icon: UserCircle,
                action: () => navigate("/cliente/perfil"),
              },
            ];

    const appearanceHref =
      userRole === "CLIENTE"
        ? "/cliente/perfil?tab=apariencia"
        : userRole === "TECNICO"
          ? "/tecnico/perfil?tab=apariencia"
          : userRole === "TALLER"
            ? "/taller/configuracion"
            : "/admin/configuracion";

    const globalItems: CommandItem[] = [
      ...(appearanceHref
        ? [
            {
              id: "open-appearance",
              group: "Apariencia y Temas",
              label: "Personalizar tema visual, tipografía y animaciones",
              hint: "T",
              keywords: "tema apariencia oscuro claro arena bosque carbon oled fuente",
              icon: Palette,
              action: () => navigate(appearanceHref),
            },
          ]
        : []),
      ...APP_THEMES.filter((t) => t.id !== "system").map((t) => ({
        id: `theme-${t.id}`,
        group: "Apariencia y Temas",
        label: `Tema: ${t.label}`,
        keywords: `tema color ${t.id} ${t.label.toLowerCase()} ${t.category}`,
        icon: t.category === "dark" ? Moon : Sun,
        action: () => {
          applyThemeToDom(t.id);
          setTheme(t.id);
          toast.success(`Tema "${t.label}" aplicado`);
          onOpenChange(false);
        },
      })),
      {
        id: "verify-qr-demo",
        group: "Preferencias",
        label: "Abrir verificador público de QR / Folio",
        keywords: "verificar qr certificado garantia",
        icon: QrCode,
        action: () => navigate("/verificar/LFX-EQ-0001-DELLATI-5019"),
      },
    ];

    return [...roleItems, ...globalItems];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userRole]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = baseCommands.filter(
      (c) =>
        !q ||
        c.label.toLowerCase().includes(q) ||
        c.group.toLowerCase().includes(q) ||
        (c.keywords || "").toLowerCase().includes(q)
    );

    // Si escribe un folio numérico (#101 o 101) o código QR (LFX-...), ofrecer salto directo
    const cleanedCode = query.trim().replace(/^#/, "");
    if (/^\d{2,6}$/.test(cleanedCode)) {
      const dynamicItems: CommandItem[] = [];
      if (userRole === "CLIENTE") {
        dynamicItems.push({
          id: `jump-order-${cleanedCode}`,
          group: "Ir directo",
          label: `Abrir Orden #${cleanedCode}`,
          hint: "↵",
          icon: LayoutDashboard,
          action: () => navigate(`/cliente/servicio/${cleanedCode}`),
        });
      } else if (userRole === "TECNICO") {
        dynamicItems.push({
          id: `jump-tech-order-${cleanedCode}`,
          group: "Ir directo",
          label: `Abrir Expediente #${cleanedCode}`,
          hint: "↵",
          icon: Wrench,
          action: () => navigate(`/tecnico/servicio/${cleanedCode}`),
        });
      }
      dynamicItems.push({
        id: `verify-order-${cleanedCode}`,
        group: "Ir directo",
        label: `Verificar certificado público #${cleanedCode}`,
        icon: QrCode,
        action: () => navigate(`/verificar/${encodeURIComponent(cleanedCode)}`),
      });
      return [...dynamicItems, ...filtered];
    }
    if (/^LFX-/i.test(cleanedCode)) {
      return [
        {
          id: `verify-qr-${cleanedCode}`,
          group: "Ir directo",
          label: `Validar código QR ${cleanedCode.toUpperCase()}`,
          hint: "↵",
          icon: QrCode,
          action: () => navigate(`/verificar/${encodeURIComponent(cleanedCode)}`),
        },
        ...filtered,
      ];
    }

    return filtered;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [baseCommands, query, userRole]);

  const layout = useMemo(() => {
    let y = 0;
    let last = "";
    return results.map((c) => {
      if (c.group !== last) {
        last = c.group;
        y += HEAD;
      }
      const top = y;
      y += ROW;
      return { ...c, top, header: top - HEAD };
    });
  }, [results]);

  const total = layout.length ? layout[layout.length - 1].top + ROW : 0;
  const safe = Math.min(active, Math.max(0, results.length - 1));
  const current = layout[safe];

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (!results.length) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((safe + 1) % results.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((safe - 1 + results.length) % results.length);
    } else if (e.key === "Enter") {
      e.preventDefault();
      results[safe]?.action();
    }
  };

  return (
    <DialogPrimitive.Root
      open={open}
      onOpenChange={(next) => {
        onOpenChange(next);
        if (!next) {
          setQuery("");
          setActive(0);
        }
      }}
    >
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-slate-950/55 backdrop-blur-xs" />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            inputRef.current?.focus();
          }}
          className="fixed left-1/2 top-[14vh] z-50 w-[min(580px,92vw)] -translate-x-1/2 overflow-hidden rounded-2xl border border-border bg-popover/95 shadow-2xl ring-1 ring-foreground/5 backdrop-blur-xl outline-none"
        >
          <DialogPrimitive.Title className="sr-only">
            Paleta de comandos y búsqueda rápida LinkFix
          </DialogPrimitive.Title>

          {/* Barra de búsqueda */}
          <div className="flex items-center gap-3 border-b border-border px-4">
            <Search className="size-[18px] text-muted-foreground shrink-0" aria-hidden="true" />
            <input
              ref={inputRef}
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setActive(0);
              }}
              onKeyDown={onKeyDown}
              placeholder={
                userRole === "TECNICO"
                  ? "Buscar apartado, #expediente o acción (ej. #101, turno, historial)..."
                  : userRole === "TALLER"
                    ? "Buscar módulo del taller (anuncios, suscripción, técnicos, local)..."
                    : "Buscar apartado, acción o folio (ej. #101, anuncios, facturas, talleres)..."
              }
              aria-label="Buscar comandos o folios"
              role="combobox"
              aria-expanded="true"
              aria-controls="linkfix-cmd-list"
              aria-activedescendant={current ? `linkfix-cmd-${safe}` : undefined}
              className="h-14 w-full bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
            />
            <kbd className="rounded-md border border-border bg-muted px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground shrink-0">
              ESC
            </kbd>
          </div>

          {/* Lista con highlight animado deslizante */}
          <div
            id="linkfix-cmd-list"
            role="listbox"
            aria-label="Resultados de comandos"
            className="relative max-h-[340px] overflow-y-auto p-2"
          >
            {results.length === 0 ? (
              <div className="px-4 py-12 text-center text-sm text-muted-foreground">
                Sin coincidencias para{" "}
                <span className="font-semibold text-foreground">&ldquo;{query}&rdquo;</span>
              </div>
            ) : (
              <div className="relative" style={{ height: total }}>
                {current ? (
                  <div
                    aria-hidden="true"
                    className="absolute inset-x-0 rounded-xl bg-primary/10 border border-primary/20 transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
                    style={{
                      height: ROW - 4,
                      transform: `translateY(${current.top + 2}px)`,
                    }}
                  />
                ) : null}
                {layout.map((c, i) => {
                  const Icon = c.icon;
                  return (
                    <div key={c.id}>
                      {i === 0 || layout[i - 1].group !== c.group ? (
                        <div
                          className="absolute inset-x-3 flex items-end pb-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-muted-foreground"
                          style={{ top: c.header, height: HEAD }}
                        >
                          {c.group}
                        </div>
                      ) : null}
                      <div
                        id={`linkfix-cmd-${i}`}
                        role="option"
                        aria-selected={i === safe}
                        onMouseMove={() => setActive(i)}
                        onClick={() => c.action()}
                        className="absolute inset-x-0 flex cursor-pointer items-center gap-3 rounded-xl px-3 text-sm"
                        style={{ top: c.top, height: ROW }}
                      >
                        <span
                          className={cn(
                            "grid size-7 place-items-center rounded-lg border border-border bg-background transition-colors shrink-0",
                            i === safe ? "text-primary border-primary/30" : "text-muted-foreground"
                          )}
                        >
                          <Icon className="size-3.5" aria-hidden="true" />
                        </span>
                        <span
                          className={cn(
                            "flex-1 truncate font-medium",
                            i === safe ? "text-foreground" : "text-foreground/85"
                          )}
                        >
                          {c.label}
                        </span>
                        {c.hint ? (
                          <kbd className="rounded-md border border-border bg-background px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground shrink-0">
                            {c.hint}
                          </kbd>
                        ) : null}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Footer de teclado */}
          <div className="flex items-center justify-between border-t border-border bg-muted/40 px-4 py-2.5 text-[11px] text-muted-foreground">
            <div className="flex items-center gap-3">
              <span className="flex items-center gap-1">
                <kbd className="rounded border border-border bg-background px-1 font-mono">&uarr;</kbd>
                <kbd className="rounded border border-border bg-background px-1 font-mono">&darr;</kbd>
                navegar
              </span>
              <span className="flex items-center gap-1">
                <kbd className="rounded border border-border bg-background px-1 font-mono">&crarr;</kbd>
                abrir
              </span>
            </div>
            <span className="font-mono text-[10px] uppercase tracking-wider text-primary">
              LinkFix Command · ⌘K
            </span>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
