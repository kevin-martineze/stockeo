"use client";

import {
  Bell,
  Boxes,
  ChartNoAxesColumn,
  CirclePlus,
  EllipsisVertical,
  LogOut,
  Plus,
  ReceiptText,
  Users,
} from "lucide-react";
import Link from "next/link";
import { Fragment } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { logoutAction } from "@/actions/auth";
import { usePush } from "@/components/app/push";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Separator } from "@/components/ui/separator";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar";
import { APP_NAME, STATUSES, type ProductStatus } from "@/lib/constants";
import { initials } from "@/lib/format";
import type { CurrentUser } from "@/lib/server/session";
import { cn } from "@/lib/utils";

const ITEMS = [
  { href: "/inventario", label: "Inventario", icon: Boxes },
  { href: "/ventas", label: "Ventas", icon: ReceiptText },
  { href: "/resumen", label: "Resumen", icon: ChartNoAxesColumn },
  { href: "/miembros", label: "Miembros", icon: Users },
] as const;

const STATUS_DOT: Record<ProductStatus, string> = {
  disponible: "bg-st-disponible",
  apartado: "bg-st-apartado",
  reparacion: "bg-st-reparacion",
  vendido: "bg-st-vendido",
};

export type StatusCounts = Record<ProductStatus, number>;

function useIsActive() {
  const pathname = usePathname();
  return (href: string) =>
    pathname === href ||
    pathname.startsWith(`${href}/`) ||
    (href === "/inventario" && pathname.startsWith("/productos"));
}

function Wordmark() {
  return (
    <span className="flex items-center gap-2">
      <span
        aria-hidden
        className="bg-tag text-tag-ink flex size-6 -rotate-6 items-center justify-center rounded-[0.4rem] text-[0.8rem] font-black"
      >
        S
      </span>
      <span className="font-condensed text-lg font-extrabold tracking-tight">{APP_NAME}</span>
    </span>
  );
}

/** Barra lateral (escritorio), con la estructura del bloque dashboard-01 de shadcn. */
export function AppSidebar({
  user,
  counts,
  ...props
}: React.ComponentProps<typeof Sidebar> & { user: CurrentUser; counts: StatusCounts }) {
  const isActive = useIsActive();
  const pathname = usePathname();
  const params = useSearchParams();
  const { setOpenMobile } = useSidebar();
  const close = () => setOpenMobile(false);

  return (
    <Sidebar collapsible="offcanvas" {...props}>
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton asChild className="data-[slot=sidebar-menu-button]:p-1.5!">
              <Link href="/inventario" onClick={close}>
                <Wordmark />
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent className="flex flex-col gap-2">
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton
                  asChild
                  tooltip="Agregar producto"
                  className="bg-primary text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground active:bg-primary/90 active:text-primary-foreground min-w-8 duration-200 ease-linear"
                >
                  <Link href="/productos/nuevo" onClick={close}>
                    <CirclePlus aria-hidden />
                    <span>Agregar producto</span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
            <SidebarMenu>
              {ITEMS.map(({ href, label, icon: Icon }) => (
                <SidebarMenuItem key={href}>
                  <SidebarMenuButton asChild tooltip={label} isActive={isActive(href)}>
                    <Link href={href} onClick={close}>
                      <Icon aria-hidden />
                      <span>{label}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <SidebarGroup className="group-data-[collapsible=icon]:hidden">
          <SidebarGroupLabel>Por estado</SidebarGroupLabel>
          <SidebarMenu>
            {STATUSES.map((s) => (
              <SidebarMenuItem key={s.value}>
                <SidebarMenuButton
                  asChild
                  isActive={pathname === "/inventario" && params.get("ver") === s.value}
                >
                  <Link href={`/inventario?ver=${s.value}`} onClick={close}>
                    <span aria-hidden className={cn("size-2 rounded-full", STATUS_DOT[s.value])} />
                    <span>{s.value === "vendido" ? "Vendidos" : s.label}</span>
                  </Link>
                </SidebarMenuButton>
                <SidebarMenuBadge>{counts[s.value]}</SidebarMenuBadge>
              </SidebarMenuItem>
            ))}
          </SidebarMenu>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter>
        <NavUser user={user} />
      </SidebarFooter>
    </Sidebar>
  );
}

function Avatar({ name, className }: { name: string; className?: string }) {
  return (
    <span
      className={cn(
        "bg-muted text-foreground flex size-8 shrink-0 items-center justify-center rounded-lg text-xs font-bold",
        className,
      )}
    >
      {initials(name)}
    </span>
  );
}

function AccountMenuContent({
  user,
  side,
  align,
}: {
  user: CurrentUser;
  side?: "bottom" | "right";
  align: "start" | "end";
}) {
  const { openSettings, state } = usePush();
  return (
    <DropdownMenuContent side={side} align={align} sideOffset={4} className="min-w-56 rounded-lg">
      <DropdownMenuLabel className="p-0 font-normal">
        <div className="flex items-center gap-2 px-1 py-1.5 text-left text-sm">
          <Avatar name={user.name} />
          <div className="grid flex-1 leading-tight">
            <span className="truncate font-medium">{user.name}</span>
            <span className="text-muted-foreground truncate text-xs">
              @{user.username}
              {user.role === "admin" ? ", admin" : ""}
            </span>
          </div>
        </div>
      </DropdownMenuLabel>
      <DropdownMenuSeparator />
      <DropdownMenuItem onSelect={openSettings}>
        <Bell aria-hidden />
        Notificaciones
        {state === "on" && <span className="text-muted-foreground ml-auto text-xs">Activas</span>}
      </DropdownMenuItem>
      <DropdownMenuItem onSelect={() => logoutAction()}>
        <LogOut aria-hidden />
        Cerrar sesión
      </DropdownMenuItem>
    </DropdownMenuContent>
  );
}

function NavUser({ user }: { user: CurrentUser }) {
  const { isMobile } = useSidebar();
  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <SidebarMenuButton
              size="lg"
              aria-label={`Cuenta de ${user.name}`}
              className="data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground"
            >
              <Avatar name={user.name} />
              <div className="grid flex-1 text-left text-sm leading-tight">
                <span className="truncate font-medium">{user.name}</span>
                <span className="text-muted-foreground truncate text-xs">@{user.username}</span>
              </div>
              <EllipsisVertical className="ml-auto size-4" aria-hidden />
            </SidebarMenuButton>
          </DropdownMenuTrigger>
          <AccountMenuContent user={user} side={isMobile ? "bottom" : "right"} align="end" />
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}

const CRUMBS: Record<string, string> = {
  inventario: "Inventario",
  ventas: "Ventas",
  resumen: "Resumen",
  miembros: "Miembros",
};

function crumbsFor(pathname: string): { label: string; href?: string }[] {
  const [first, second, third] = pathname.split("/").filter(Boolean);
  if (first === "productos") {
    const base = { label: "Inventario", href: "/inventario" };
    if (second === "nuevo") return [base, { label: "Agregar producto" }];
    if (third === "editar") {
      return [base, { label: "Producto", href: `/productos/${second}` }, { label: "Editar" }];
    }
    return [base, { label: "Producto" }];
  }
  return [{ label: CRUMBS[first] ?? APP_NAME }];
}

/** Encabezado del área de contenido: botón de la barra lateral y ruta actual. */
export function SiteHeader({ user }: { user: CurrentUser }) {
  const pathname = usePathname();
  const crumbs = crumbsFor(pathname);
  return (
    <header className="bg-background/95 sticky top-0 z-30 flex h-(--header-height) shrink-0 items-center gap-2 border-b backdrop-blur md:rounded-t-xl">
      <div className="flex w-full items-center gap-1 px-4 lg:gap-2 lg:px-6">
        <SidebarTrigger className="-ml-1 hidden md:inline-flex" />
        <Link href="/inventario" className="mr-1 shrink-0 md:hidden" aria-label={`${APP_NAME}, ir al inventario`}>
          <Wordmark />
        </Link>
        <Separator
          orientation="vertical"
          className={cn("mx-2 data-[orientation=vertical]:h-4", crumbs.length === 1 && "max-md:hidden")}
        />
        <Breadcrumb className={cn("min-w-0 flex-1", crumbs.length === 1 && "max-md:hidden")}>
          <BreadcrumbList className="flex-nowrap">
            {crumbs.map((c, i) => {
              const last = i === crumbs.length - 1;
              return last || !c.href ? (
                <BreadcrumbItem key={c.label} className="min-w-0">
                  <BreadcrumbPage className="block truncate font-medium">{c.label}</BreadcrumbPage>
                </BreadcrumbItem>
              ) : (
                <Fragment key={c.label}>
                  <BreadcrumbItem className="shrink-0">
                    <BreadcrumbLink asChild>
                      <Link href={c.href}>{c.label}</Link>
                    </BreadcrumbLink>
                  </BreadcrumbItem>
                  <BreadcrumbSeparator />
                </Fragment>
              );
            })}
          </BreadcrumbList>
        </Breadcrumb>
        <div className="ml-auto shrink-0 pl-2 md:hidden">
          <DropdownMenu>
            <DropdownMenuTrigger
              aria-label={`Cuenta de ${user.name}`}
              className="hover:bg-accent rounded-full p-0.5"
            >
              <Avatar name={user.name} className="bg-primary text-primary-foreground rounded-full" />
            </DropdownMenuTrigger>
            <AccountMenuContent user={user} align="end" />
          </DropdownMenu>
        </div>
      </div>
    </header>
  );
}

function NavTab({ item, active }: { item: (typeof ITEMS)[number]; active: boolean }) {
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      className="text-muted-foreground aria-[current=page]:text-foreground flex flex-1 flex-col items-center justify-center gap-0.5 text-[0.7rem] font-medium aria-[current=page]:font-bold"
    >
      <Icon className="size-5" aria-hidden />
      {item.label}
    </Link>
  );
}

/** Navegación inferior (móvil). "Agregar" va al centro porque es la acción más frecuente. */
export function BottomNav() {
  const isActive = useIsActive();
  const [first, second, third, fourth] = ITEMS;
  return (
    <nav
      aria-label="Principal"
      className="bg-background fixed inset-x-0 bottom-0 z-30 flex items-stretch border-t pb-[env(safe-area-inset-bottom)] md:hidden"
      style={{ height: "calc(4rem + env(safe-area-inset-bottom))" }}
    >
      <NavTab item={first} active={isActive(first.href)} />
      <NavTab item={second} active={isActive(second.href)} />
      <div className="flex flex-1 items-center justify-center">
        <Link
          href="/productos/nuevo"
          aria-label="Agregar producto"
          className="bg-primary text-primary-foreground flex size-11 items-center justify-center rounded-xl"
        >
          <Plus className="size-6" aria-hidden />
        </Link>
      </div>
      <NavTab item={third} active={isActive(third.href)} />
      <NavTab item={fourth} active={isActive(fourth.href)} />
    </nav>
  );
}
