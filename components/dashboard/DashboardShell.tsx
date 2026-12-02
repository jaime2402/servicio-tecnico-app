"use client";

import { useState, useEffect, useRef, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import { Dialog as DialogPrimitive } from "radix-ui";
import { motion } from "framer-motion";
import {
  CalendarClock,
  CheckCircle2,
  Cpu,
  Crown,
  Globe,
  LayoutDashboard,
  LifeBuoy,
  Lock,
  LogOut,
  MapPin,
  Megaphone,
  Menu,
  MessageSquare,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Receipt,
  Search,
  Settings,
  ShieldCheck,
  Star,
  Store,
  UserCircle,
  Users,
  Wrench,
  X,
} from "lucide-react";
import NotificationHub from "@/components/ui/NotificationHub";
import PlugConnectedIcon from "@/components/ui/plug-connected-icon";
import { CommandPaletteModal } from "@/components/ui/command-palette";
import RouteTransition from "@/components/dashboard/RouteTransition";
import { cn } from "@/lib/utils";

interface NavItem {
  href: string;
  label: string;
  icon: typeof LayoutDashboard;
  badge?: string;
  locked?: boolean;
}

interface NavGroup {
  label: string;
  items: NavItem[];
}

interface DashboardShellProps {
  userRole: string;
  userName: string;
  userEmail: string;
  pendingOrdersCount?: number;
  unreadMessagesCount?: number;
  activeAdsCount?: number;
  pendingTechRequestsCount?: number;
  techWorkshopName?: string | null;
  techIsLinked?: boolean;
  techAgendaCount?: number;
  techLowStockCount?: number;
  tallerPlanLabel?: string | null;
  tallerVisibilidadActiva?: boolean;
  openSupportCount?: number;
  globalNotice?: string | null;
  children: ReactNode;
}

function getNavGroups(
  role: string,
  pendingOrdersCount?: number,
  unreadMessagesCount?: number,
  activeAdsCount?: number,
  pendingTechRequestsCount?: number,
  techIsLinked = true,
  techAgendaCount?: number,
  techLowStockCount?: number,
  tallerPlanLabel?: string | null,
  openSupportCount?: number
): NavGroup[] {
  if (role === "ADMIN") {
    return [
      {
        label: "Operación Central",
        items: [
          {
            href: "/admin",
            label: "Panel Principal",
            icon: LayoutDashboard,
            badge: pendingOrdersCount ? String(pendingOrdersCount) : undefined,
          },
          {
            href: "/admin/suscripciones",
            label: "Suscripciones y Anuncios",
            icon: Crown,
            badge: activeAdsCount ? String(activeAdsCount) : undefined,
          },
          {
            href: "/admin/auditoria",
            label: "Auditoría y Calidad",
            icon: ShieldCheck,
            badge: techLowStockCount ? String(techLowStockCount) : undefined,
          },
          {
            href: "/admin/mensajes",
            label: "Soporte HQ y Chats",
            icon: LifeBuoy,
            badge: openSupportCount
              ? String(openSupportCount)
              : unreadMessagesCount
                ? String(unreadMessagesCount)
                : undefined,
          },
        ],
      },
      {
        label: "Red y Directorios",
        items: [
          { href: "/admin/talleres", label: "Centros LinkFix", icon: Store },
          {
            href: "/admin/tecnicos",
            label: "Plantilla Técnica",
            icon: Wrench,
            badge: pendingTechRequestsCount ? String(pendingTechRequestsCount) : undefined,
          },
          { href: "/admin/usuarios", label: "Usuarios y Roles", icon: Users },
          { href: "/admin/equipos", label: "Inventario Tech QR", icon: Cpu },
          { href: "/admin/configuracion", label: "Ajustes y Temas", icon: Settings },
        ],
      },
    ];
  }

  if (role === "TALLER") {
    return [
      {
        label: "Crecimiento y Visibilidad",
        items: [
          {
            href: "/taller/anuncios",
            label: "Anuncios y Promos",
            icon: Megaphone,
            badge: activeAdsCount ? String(activeAdsCount) : undefined,
          },
          {
            href: "/taller/suscripcion",
            label: "Suscripción y Plan",
            icon: Crown,
            badge: tallerPlanLabel || undefined,
          },
          {
            href: "/taller/facturacion",
            label: "Pagos y Facturación",
            icon: Receipt,
          },
        ],
      },
      {
        label: "Operación del Taller",
        items: [
          {
            href: "/taller",
            label: "Resumen y Órdenes",
            icon: LayoutDashboard,
            badge: pendingOrdersCount ? String(pendingOrdersCount) : undefined,
          },
          {
            href: "/taller/agenda",
            label: "Agenda y Citas",
            icon: CalendarClock,
            badge: techAgendaCount ? String(techAgendaCount) : undefined,
          },
          {
            href: "/taller/inventario",
            label: "Inventario y Piezas",
            icon: Package,
            badge: techLowStockCount ? String(techLowStockCount) : undefined,
          },
          {
            href: "/taller/tecnicos",
            label: "Mis Técnicos",
            icon: Wrench,
            badge: pendingTechRequestsCount ? String(pendingTechRequestsCount) : undefined,
          },
          {
            href: "/taller/clientes",
            label: "Mis Clientes",
            icon: Users,
          },
          {
            href: "/taller/valoraciones",
            label: "Valoraciones",
            icon: Star,
          },
          {
            href: "/taller/soporte",
            label: "Soporte LinkFix",
            icon: LifeBuoy,
            badge: openSupportCount ? String(openSupportCount) : undefined,
          },
          {
            href: "/taller/configuracion",
            label: "Mi Local y Temas",
            icon: Store,
          },
        ],
      },
    ];
  }

  if (role === "TECNICO") {
    if (!techIsLinked) {
      return [
        {
          label: "Vinculación Requerida",
          items: [
            {
              href: "/tecnico/vincular",
              label: "Elegir Sucursal",
              icon: Store,
              badge: pendingTechRequestsCount ? "Espera" : "Paso 1",
            },
            {
              href: "/tecnico/soporte",
              label: "Soporte LinkFix",
              icon: LifeBuoy,
              badge: openSupportCount ? String(openSupportCount) : undefined,
            },
            { href: "/tecnico/perfil", label: "Mi Perfil y Temas", icon: UserCircle },
          ],
        },
        {
          label: "Se desbloquea al aprobar",
          items: [
            { href: "/tecnico/vincular", label: "Ruta de Servicios", icon: LayoutDashboard, locked: true },
            { href: "/tecnico/vincular", label: "Agenda y Horarios", icon: CalendarClock, locked: true },
            { href: "/tecnico/vincular", label: "Centro de Mensajes", icon: MessageSquare, locked: true },
            { href: "/tecnico/vincular", label: "Refacciones y Stock", icon: Package, locked: true },
          ],
        },
      ];
    }

    return [
      {
        label: "Operación Diaria",
        items: [
          {
            href: "/tecnico",
            label: "Ruta de Servicios",
            icon: LayoutDashboard,
            badge: pendingOrdersCount ? String(pendingOrdersCount) : undefined,
          },
          {
            href: "/tecnico/agenda",
            label: "Agenda y Horarios",
            icon: CalendarClock,
            badge: techAgendaCount ? String(techAgendaCount) : undefined,
          },
          {
            href: "/tecnico/mensajes",
            label: "Centro de Mensajes",
            icon: MessageSquare,
            badge: unreadMessagesCount ? String(unreadMessagesCount) : undefined,
          },
          {
            href: "/tecnico/refacciones",
            label: "Refacciones y Stock",
            icon: Package,
            badge: techLowStockCount ? String(techLowStockCount) : undefined,
          },
        ],
      },
      {
        label: "Rendimiento y Taller",
        items: [
          { href: "/tecnico/historial", label: "Mis Reparaciones", icon: CheckCircle2 },
          { href: "/tecnico/garantias", label: "Garantías y Reclamos", icon: ShieldCheck },
          {
            href: "/tecnico/soporte",
            label: "Soporte LinkFix",
            icon: LifeBuoy,
            badge: openSupportCount ? String(openSupportCount) : undefined,
          },
          { href: "/tecnico/perfil", label: "Mi Perfil y Sucursal", icon: UserCircle },
        ],
      },
    ];
  }

  return [
    {
      label: "Portal Cliente",
      items: [
        {
          href: "/cliente/anuncios",
          label: "Anuncios y Promos",
          icon: Megaphone,
          badge: activeAdsCount ? String(activeAdsCount) : undefined,
        },
        {
          href: "/cliente",
          label: "Mis Órdenes",
          icon: LayoutDashboard,
          badge: pendingOrdersCount ? String(pendingOrdersCount) : undefined,
        },
        { href: "/nuevo-servicio", label: "Solicitar Reparación", icon: Plus },
        {
          href: "/cliente/mensajes",
          label: "Mensajes",
          icon: MessageSquare,
          badge: unreadMessagesCount ? String(unreadMessagesCount) : undefined,
        },
        { href: "/cliente/talleres", label: "Talleres Cercanos", icon: MapPin },
      ],
    },
    {
      label: "Equipos y Cuenta",
      items: [
        { href: "/cliente/equipos", label: "Equipos y Garantías", icon: ShieldCheck },
        { href: "/cliente/transacciones", label: "Pagos y Facturas", icon: Receipt },
        {
          href: "/cliente/soporte",
          label: "Centro de Soporte",
          icon: LifeBuoy,
          badge: openSupportCount ? String(openSupportCount) : undefined,
        },
        { href: "/cliente/perfil", label: "Mi Cuenta", icon: UserCircle },
      ],
    },
  ];
}

function formatRoleLabel(role: string) {
  if (role === "TECNICO") return "TÉCNICO";
  if (role === "TALLER") return "TALLER";
  if (role === "ADMIN") return "ADMIN";
  return "CLIENTE";
}

function getInitials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "LF";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

function buildBreadcrumbs(
  pathname: string,
  activeItem?: NavItem
): { label: string; href?: string }[] {
  const ordenMatch = pathname.match(/^\/cliente\/servicio\/(\d+)/);
  if (ordenMatch) {
    return [
      { label: "Mis Órdenes", href: "/cliente" },
      { label: `Orden #${ordenMatch[1]}` },
    ];
  }

  const tecOrdenMatch = pathname.match(/^\/tecnico\/servicio\/(\d+)/);
  if (tecOrdenMatch) {
    return [
      { label: "Ruta de Servicios", href: "/tecnico" },
      { label: `Expediente #${tecOrdenMatch[1]}` },
    ];
  }

  if (pathname.startsWith("/cliente/solicitar")) {
    return [
      { label: "Talleres Cercanos", href: "/cliente/talleres" },
      { label: "Solicitar Reparación" },
    ];
  }

  const cliTecMatch = pathname.match(/^\/cliente\/tecnico\/(\d+)/);
  if (cliTecMatch) {
    return [
      { label: "Mis Órdenes", href: "/cliente" },
      { label: `Especialista #${cliTecMatch[1]}` },
    ];
  }

  const admTecMatch = pathname.match(/^\/admin\/tecnicos\/(\d+)/);
  if (admTecMatch) {
    return [
      { label: "Plantilla Técnica", href: "/admin/tecnicos" },
      { label: `Especialista #${admTecMatch[1]}` },
    ];
  }

  if (pathname === "/tecnico/vincular") {
    return [{ label: "Elegir Sucursal" }];
  }

  if (pathname === "/tecnico/agenda") {
    return [
      { label: "Ruta de Servicios", href: "/tecnico" },
      { label: "Agenda y Horarios" },
    ];
  }

  if (pathname === "/tecnico/refacciones") {
    return [
      { label: "Ruta de Servicios", href: "/tecnico" },
      { label: "Refacciones y Stock" },
    ];
  }

  if (pathname === "/taller/suscripcion") {
    return [
      { label: "Resumen y Órdenes", href: "/taller" },
      { label: "Suscripción y Plan" },
    ];
  }

  if (pathname === "/taller/agenda") {
    return [
      { label: "Resumen y Órdenes", href: "/taller" },
      { label: "Agenda y Citas" },
    ];
  }

  if (pathname === "/taller/inventario") {
    return [
      { label: "Resumen y Órdenes", href: "/taller" },
      { label: "Inventario y Piezas" },
    ];
  }

  const adminSubpages: Record<string, string> = {
    "/admin/suscripciones": "Suscripciones y Anuncios",
    "/admin/auditoria": "Auditoría y Calidad",
    "/admin/configuracion": "Ajustes y Temas",
    "/admin/talleres": "Centros LinkFix",
    "/admin/usuarios": "Usuarios y Roles",
    "/admin/mensajes": "Soporte HQ y Chats",
  };
  if (adminSubpages[pathname]) {
    return [
      { label: "Panel Principal", href: "/admin" },
      { label: adminSubpages[pathname] },
    ];
  }

  if (pathname === "/cliente/soporte") {
    return [
      { label: "Mis Órdenes", href: "/cliente" },
      { label: "Centro de Soporte" },
    ];
  }
  if (pathname === "/tecnico/soporte") {
    return [
      { label: "Ruta de Servicios", href: "/tecnico" },
      { label: "Soporte LinkFix" },
    ];
  }
  if (pathname === "/taller/soporte") {
    return [
      { label: "Resumen y Órdenes", href: "/taller" },
      { label: "Soporte LinkFix" },
    ];
  }

  return [{ label: activeItem?.label ?? "Panel" }];
}

export default function DashboardShell({
  userRole,
  userName,
  userEmail,
  pendingOrdersCount,
  unreadMessagesCount,
  activeAdsCount,
  pendingTechRequestsCount,
  techWorkshopName = null,
  techIsLinked = true,
  techAgendaCount,
  techLowStockCount,
  tallerPlanLabel = null,
  tallerVisibilidadActiva = false,
  openSupportCount,
  globalNotice = null,
  children,
}: DashboardShellProps) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [sidebarTooltip, setSidebarTooltip] = useState<{
    label: string;
    badge?: string;
    top: number;
    left: number;
  } | null>(null);
  const [drawerPath, setDrawerPath] = useState<string | null>(null);
  const drawerOpen = drawerPath === pathname;
  const setDrawerOpen = (open: boolean) => setDrawerPath(open ? pathname : null);
  const mainScrollRef = useRef<HTMLElement>(null);

  const navGroups = getNavGroups(
    userRole,
    pendingOrdersCount,
    unreadMessagesCount,
    activeAdsCount,
    pendingTechRequestsCount,
    techIsLinked,
    techAgendaCount,
    techLowStockCount,
    tallerPlanLabel,
    openSupportCount
  );
  const allItems = navGroups.flatMap((g) => g.items).filter((i) => !i.locked);

  const activeItem =
    allItems.find((item) => pathname === item.href) ??
    allItems.find(
      (item) =>
        item.href !== "/admin" &&
        item.href !== "/cliente" &&
        item.href !== "/tecnico" &&
        item.href !== "/taller" &&
        pathname.startsWith(item.href)
    ) ??
    allItems[0];

  useEffect(() => {
    if (mainScrollRef.current) {
      mainScrollRef.current.scrollTop = 0;
    }
  }, [pathname]);

  const handleSafeSignOut = async () => {
    try {
      await signOut({ redirect: false });
    } finally {
      window.location.assign("/login");
    }
  };

  const showTooltip = (
    el: HTMLElement | null,
    label: string,
    badge?: string
  ) => {
    if (!el || !collapsed) return;
    const rect = el.getBoundingClientRect();
    setSidebarTooltip({
      label,
      badge,
      top: rect.top + rect.height / 2,
      left: rect.right + 10,
    });
  };
  const hideTooltip = () => setSidebarTooltip(null);

  const renderSidebarBody = (mode: "rail" | "drawer") => {
    const isCollapsed = mode === "rail" && collapsed;

    return (
      <div className="flex h-full flex-col bg-sidebar text-sidebar-foreground">
        {/* Header de Workspace */}
        <div
          className={cn(
            "flex h-14 shrink-0 items-center border-b border-sidebar-border",
            isCollapsed ? "justify-center px-2" : "justify-between px-4"
          )}
        >
          <Link
            href={
              userRole === "ADMIN"
                ? "/admin"
                : userRole === "TECNICO"
                  ? techIsLinked
                    ? "/tecnico"
                    : "/tecnico/vincular"
                  : userRole === "TALLER"
                    ? "/taller/anuncios"
                    : "/cliente/anuncios"
            }
            className="flex items-center gap-2.5 min-w-0 min-h-11 lg:min-h-0"
            title={isCollapsed ? "LinkFix" : undefined}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/logo-linkfix.png"
              alt="LinkFix"
              className="size-8 shrink-0 rounded-lg object-contain"
            />
            {!isCollapsed && (
              <div className="min-w-0">
                <span className="block truncate text-sm font-bold tracking-tight text-sidebar-foreground leading-none">
                  LINK<span className="text-primary">FIX</span>
                </span>
                <span className="block truncate font-mono text-[10px] uppercase tracking-wider text-muted-foreground mt-1">
                  {formatRoleLabel(userRole)} · Suite
                </span>
              </div>
            )}
          </Link>

          {mode === "drawer" && (
            <DialogPrimitive.Close asChild>
              <button
                type="button"
                aria-label="Cerrar menú"
                className="inline-flex items-center justify-center size-11 rounded-xl text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </DialogPrimitive.Close>
          )}
        </div>

        {/* Pill de estado de suscripción para Taller */}
        {userRole === "TALLER" && !isCollapsed && (
          <div className="px-2.5 pt-3">
            <Link
              href="/taller/suscripcion"
              className={cn(
                "flex items-center gap-2 rounded-xl border px-3 py-2 text-xs transition-colors",
                tallerVisibilidadActiva
                  ? "border-emerald-500/30 bg-emerald-500/8 text-foreground hover:bg-emerald-500/12"
                  : "border-amber-500/35 bg-amber-500/10 text-amber-700 dark:text-amber-300 hover:bg-amber-500/15"
              )}
            >
              <span
                aria-hidden="true"
                className={cn(
                  "size-2 rounded-full shrink-0",
                  tallerVisibilidadActiva ? "bg-emerald-500" : "bg-amber-500 animate-pulse"
                )}
              />
              <div className="min-w-0 flex-1">
                <span className="block font-mono text-[9.5px] uppercase tracking-wider text-muted-foreground leading-none">
                  {tallerVisibilidadActiva ? "Visibilidad activa" : "Modo orgánico"}
                </span>
                <span className="block truncate font-semibold mt-0.5 leading-tight">
                  {tallerVisibilidadActiva
                    ? `Plan ${tallerPlanLabel || "PRO"}`
                    : "Activar Pro / Partner"}
                </span>
              </div>
              <Crown className="w-3.5 h-3.5 text-primary shrink-0" aria-hidden="true" />
            </Link>
          </div>
        )}

        {/* Pill de sucursal activa o pendiente para Técnico */}
        {userRole === "TECNICO" && !isCollapsed && (
          <div className="px-2.5 pt-3">
            <Link
              href={techIsLinked ? "/tecnico/perfil?tab=taller" : "/tecnico/vincular"}
              className={cn(
                "flex items-center gap-2 rounded-xl border px-3 py-2 text-xs transition-colors",
                techIsLinked
                  ? "border-emerald-500/30 bg-emerald-500/8 text-foreground hover:bg-emerald-500/12"
                  : "border-amber-500/35 bg-amber-500/10 text-amber-700 dark:text-amber-300 hover:bg-amber-500/15"
              )}
            >
              <span
                aria-hidden="true"
                className={cn(
                  "size-2 rounded-full shrink-0",
                  techIsLinked ? "bg-emerald-500" : "bg-amber-500 animate-pulse"
                )}
              />
              <div className="min-w-0 flex-1">
                <span className="block font-mono text-[9.5px] uppercase tracking-wider text-muted-foreground leading-none">
                  {techIsLinked ? "Sucursal vinculada" : "Vinculación pendiente"}
                </span>
                <span className="block truncate font-semibold mt-0.5 leading-tight">
                  {techIsLinked ? techWorkshopName : "Elegir o esperar aprobación"}
                </span>
              </div>
              <Store className="w-3.5 h-3.5 text-primary shrink-0" aria-hidden="true" />
            </Link>
          </div>
        )}

        {/* Navegación agrupada */}
        <nav
          aria-label="Navegación del panel"
          className="hide-scrollbar flex-1 overflow-y-auto overscroll-contain py-3 px-2.5 space-y-4"
        >
          {navGroups.map((group, gi) => (
            <div key={group.label}>
              {isCollapsed ? (
                gi > 0 && <div className="mx-auto my-2 h-px w-6 bg-sidebar-border" />
              ) : (
                <p className="mb-1 px-2.5 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                  {group.label}
                </p>
              )}

              <ul className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const isActive =
                    !item.locked &&
                    (pathname === item.href ||
                      (item.href !== "/admin" &&
                        item.href !== "/cliente" &&
                        item.href !== "/tecnico" &&
                        item.href !== "/taller" &&
                        pathname.startsWith(item.href)));

                  if (item.locked) {
                    return (
                      <li key={`${group.label}-${item.label}`}>
                        <Link
                          href={item.href}
                          aria-label={isCollapsed ? item.label : undefined}
                          onMouseEnter={(e) =>
                            isCollapsed &&
                            showTooltip(
                              e.currentTarget,
                              `${item.label} · Se desbloquea al ser aceptado`
                            )
                          }
                          onMouseLeave={hideTooltip}
                          onFocus={(e) =>
                            isCollapsed &&
                            showTooltip(
                              e.currentTarget,
                              `${item.label} · Se desbloquea al ser aceptado`
                            )
                          }
                          onBlur={hideTooltip}
                          className={cn(
                            "flex items-center gap-2.5 rounded-lg text-[13px] opacity-50 hover:opacity-75 transition-opacity",
                            mode === "drawer"
                              ? "h-10 px-3"
                              : isCollapsed
                                ? "h-9 justify-center px-0"
                                : "h-9 px-2.5"
                          )}
                        >
                          <Icon aria-hidden="true" className="size-[15px] shrink-0 text-muted-foreground" />
                          {!isCollapsed && (
                            <>
                              <span className="min-w-0 flex-1 truncate text-muted-foreground">
                                {item.label}
                              </span>
                              <Lock className="size-3 text-muted-foreground shrink-0" aria-hidden="true" />
                            </>
                          )}
                        </Link>
                      </li>
                    );
                  }

                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        aria-current={isActive ? "page" : undefined}
                        aria-label={isCollapsed ? item.label : undefined}
                        onMouseEnter={(e) =>
                          isCollapsed && showTooltip(e.currentTarget, item.label, item.badge)
                        }
                        onMouseLeave={hideTooltip}
                        onFocus={(e) =>
                          isCollapsed && showTooltip(e.currentTarget, item.label, item.badge)
                        }
                        onBlur={hideTooltip}
                        className={cn(
                          "group relative flex items-center gap-2.5 rounded-lg text-[13px] transition-colors duration-150",
                          mode === "drawer" ? "h-11 px-3" : isCollapsed ? "h-9 justify-center px-0" : "h-9 px-2.5",
                          isActive
                            ? "font-semibold text-sidebar-accent-foreground"
                            : "text-muted-foreground hover:bg-muted/70 hover:text-foreground"
                        )}
                      >
                        {isActive && (
                          <motion.span
                            layoutId={`sidebar-active-bg-${mode}`}
                            transition={{ type: "spring", stiffness: 420, damping: 34 }}
                            aria-hidden="true"
                            className="absolute inset-0 rounded-lg bg-sidebar-accent shadow-2xs"
                          />
                        )}
                        {isActive && (
                          <motion.span
                            layoutId={`sidebar-active-rail-${mode}`}
                            transition={{ type: "spring", stiffness: 420, damping: 34 }}
                            aria-hidden="true"
                            className="absolute -left-2.5 top-2 h-5 w-[3px] rounded-r-full bg-primary z-10"
                          />
                        )}
                        <Icon
                          aria-hidden="true"
                          className={cn(
                            "relative z-10 size-[16px] shrink-0 transition-transform duration-150 group-hover:scale-105",
                            isActive
                              ? "text-primary"
                              : "text-muted-foreground group-hover:text-foreground"
                          )}
                        />
                        {isCollapsed ? (
                          <span className="sr-only">{item.label}</span>
                        ) : (
                          <>
                            <span className="relative z-10 min-w-0 flex-1 truncate">{item.label}</span>
                            {item.badge && (
                              <span className="relative z-10 rounded-md bg-primary/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold tabular-nums text-primary">
                                {item.badge}
                              </span>
                            )}
                          </>
                        )}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        {/* Footer compacto de sidebar */}
        <div className="shrink-0 border-t border-sidebar-border p-2.5 space-y-1.5">
          {!isCollapsed && (
            <div className="flex items-center justify-between rounded-lg border border-sidebar-border bg-card px-2.5 py-1.5">
              <div className="flex items-center gap-2 min-w-0">
                <PlugConnectedIcon size={14} className="text-emerald-500 shrink-0" />
                <span className="text-[11px] font-medium text-muted-foreground truncate">
                  Sistema en línea
                </span>
              </div>
              <Link
                href="/"
                title="Ir a la página pública"
                aria-label="Ir a la página pública de LinkFix"
                className="inline-flex items-center justify-center size-11 lg:size-8 text-muted-foreground hover:text-primary hover:bg-muted transition-colors rounded-lg shrink-0"
              >
                <Globe className="w-4 h-4 lg:w-3.5 lg:h-3.5" aria-hidden="true" />
              </Link>
            </div>
          )}

          <div className={cn("flex items-center gap-1.5", isCollapsed ? "flex-col" : "")}>
            <Link
              href={
                userRole === "CLIENTE"
                  ? "/cliente/perfil"
                  : userRole === "TECNICO"
                    ? "/tecnico/perfil"
                    : userRole === "TALLER"
                      ? "/taller/configuracion"
                      : "/admin/configuracion"
              }
              aria-label="Configuración de cuenta y temas"
              onMouseEnter={(e) =>
                isCollapsed && showTooltip(e.currentTarget, "Configuración de cuenta y temas")
              }
              onMouseLeave={hideTooltip}
              onFocus={(e) =>
                isCollapsed && showTooltip(e.currentTarget, "Configuración de cuenta y temas")
              }
              onBlur={hideTooltip}
              className={cn(
                "flex min-w-0 items-center gap-2 rounded-lg p-1 hover:bg-muted/70 transition-colors",
                isCollapsed ? "justify-center" : "flex-1"
              )}
            >
              <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-primary/15 text-primary text-[11px] font-bold">
                {getInitials(userName)}
              </span>
              {!isCollapsed && (
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-semibold text-foreground leading-tight">
                    {userName}
                  </p>
                  <p className="truncate text-[10px] text-muted-foreground leading-tight mt-0.5">
                    {userEmail}
                  </p>
                </div>
              )}
            </Link>

            {mode === "rail" && (
              <button
                type="button"
                onClick={() => {
                  setSidebarTooltip(null);
                  setCollapsed((v) => !v);
                }}
                aria-label={isCollapsed ? "Expandir barra lateral" : "Colapsar barra lateral"}
                aria-expanded={!collapsed}
                className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer shrink-0"
              >
                {isCollapsed ? (
                  <PanelLeftOpen className="w-4 h-4" />
                ) : (
                  <PanelLeftClose className="w-4 h-4" />
                )}
              </button>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="flex h-dvh max-h-dvh w-full max-w-full overflow-hidden overscroll-none bg-background text-foreground transition-colors duration-300">
      {/* Skip-to-content para usuarios de teclado (WCAG 2.4.1) */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[200] focus:rounded-xl focus:bg-primary focus:px-4 focus:py-2.5 focus:text-xs focus:font-semibold focus:text-primary-foreground focus:shadow-lg"
      >
        Saltar al contenido principal
      </a>

      {/* Sidebar Desktop colapsable: borde fijo bloqueado sin rebote */}
      <aside
        aria-label="Barra lateral"
        className={cn(
          "hidden lg:flex shrink-0 flex-col border-r border-sidebar-border h-full z-30 overflow-hidden transition-[width] duration-200 ease-out",
          collapsed ? "w-[68px]" : "w-[244px]"
        )}
      >
        {renderSidebarBody("rail")}
      </aside>

      {/* Drawer Móvil y Tablet accesible con Radix Dialog (Focus Trap + Escape + Inert) */}
      <DialogPrimitive.Root open={drawerOpen} onOpenChange={setDrawerOpen}>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className="lg:hidden fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs" />
          <DialogPrimitive.Content
            aria-describedby={undefined}
            className="lg:hidden fixed inset-y-0 left-0 z-50 w-[272px] max-w-[85vw] h-dvh max-h-dvh overflow-hidden shadow-2xl border-r border-sidebar-border overscroll-contain outline-none"
          >
            <DialogPrimitive.Title className="sr-only">
              Menú de navegación principal
            </DialogPrimitive.Title>
            {renderSidebarBody("drawer")}
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>

      {/* Columna Principal con cabecera fija y contenedor de scroll independiente */}
      <div className="flex min-w-0 flex-1 flex-col h-full overflow-hidden">
        <header className="z-20 flex h-14 w-full shrink-0 items-center justify-between gap-2 border-b border-border bg-card/90 backdrop-blur-md px-3.5 sm:px-5 md:px-6">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Abrir navegación"
              className="lg:hidden inline-flex items-center justify-center size-11 sm:size-9 -ml-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer shrink-0"
            >
              <Menu className="w-5 h-5" aria-hidden="true" />
            </button>

            <nav aria-label="Ruta actual" className="min-w-0">
              <ol className="flex items-center gap-1.5 text-xs min-w-0">
                <li className="hidden sm:block font-mono uppercase tracking-wider text-muted-foreground shrink-0">
                  {formatRoleLabel(userRole)}
                </li>
                {buildBreadcrumbs(pathname, activeItem).map((crumb, idx, arr) => {
                  const isLast = idx === arr.length - 1;
                  return (
                    <li key={crumb.label} className="flex items-center gap-1.5 min-w-0">
                      <span
                        aria-hidden="true"
                        className={cn(
                          "text-border shrink-0",
                          idx === 0 && "hidden sm:inline"
                        )}
                      >
                        /
                      </span>
                      {crumb.href && !isLast ? (
                        <Link
                          href={crumb.href}
                          className="truncate text-xs sm:text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
                        >
                          {crumb.label}
                        </Link>
                      ) : (
                        <span
                          aria-current="page"
                          className="truncate text-sm font-semibold text-foreground"
                        >
                          {crumb.label}
                        </span>
                      )}
                    </li>
                  );
                })}
              </ol>
            </nav>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setCmdOpen(true)}
              aria-label="Abrir búsqueda rápida (Ctrl+K)"
              className="inline-flex items-center justify-center gap-2 h-11 min-w-11 sm:h-9 sm:min-w-9 px-2.5 md:px-3 rounded-lg border border-border bg-background hover:bg-muted text-xs text-muted-foreground hover:text-foreground transition-colors cursor-pointer shrink-0"
            >
              <Search className="w-4 h-4 sm:w-3.5 sm:h-3.5 text-primary shrink-0" aria-hidden="true" />
              <span className="hidden md:inline font-medium">Buscar...</span>
              <kbd className="hidden md:inline-flex items-center rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
                Ctrl K
              </kbd>
            </button>
            <NotificationHub />
            <div className="hidden sm:block h-5 w-px bg-border mx-0.5" />
            <button
              type="button"
              onClick={handleSafeSignOut}
              aria-label="Cerrar sesión"
              title="Cerrar sesión"
              className="inline-flex items-center justify-center gap-1.5 h-11 min-w-11 sm:h-9 sm:min-w-9 px-2.5 sm:px-3 rounded-lg border border-border bg-background hover:bg-destructive/10 hover:text-destructive hover:border-destructive/30 text-xs font-semibold text-muted-foreground transition-colors cursor-pointer shrink-0"
            >
              <LogOut className="w-4 h-4 sm:w-3.5 sm:h-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">Salir</span>
            </button>
          </div>
        </header>

        {/* Tooltip propio adaptado al tema activo cuando la barra lateral está colapsada */}
        {collapsed && sidebarTooltip && (
          <div
            role="tooltip"
            style={{ top: sidebarTooltip.top, left: sidebarTooltip.left }}
            className="hidden lg:flex fixed z-50 -translate-y-1/2 items-center gap-2 rounded-xl border border-border bg-popover px-3 py-1.5 text-xs font-semibold text-popover-foreground shadow-lg pointer-events-none whitespace-nowrap animate-in fade-in-0 zoom-in-95 duration-150"
          >
            <span>{sidebarTooltip.label}</span>
            {sidebarTooltip.badge && (
              <span className="rounded-full bg-primary/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-primary">
                {sidebarTooltip.badge}
              </span>
            )}
          </div>
        )}

        <CommandPaletteModal
          open={cmdOpen}
          onOpenChange={setCmdOpen}
          userRole={userRole}
        />

        <main
          id="main-content"
          tabIndex={-1}
          ref={mainScrollRef}
          data-scroll-root="true"
          className="flex-1 min-h-0 min-w-0 overflow-y-auto overflow-x-hidden overscroll-y-none outline-none"
        >
          <div className="w-full px-3.5 py-5 sm:px-5 md:px-6 md:py-6 pb-[max(1.75rem,env(safe-area-inset-bottom))]">
            {globalNotice && (
              <div
                role="status"
                className="mb-4 flex items-start gap-2 rounded-xl border border-primary/25 bg-primary/8 px-3.5 py-2.5 text-xs font-medium text-foreground"
              >
                <Megaphone className="w-4 h-4 text-primary shrink-0 mt-px" aria-hidden="true" />
                <span>{globalNotice}</span>
              </div>
            )}
            <RouteTransition>{children}</RouteTransition>
          </div>
        </main>
      </div>
    </div>
  );
}
