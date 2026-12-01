"use client";

import {
  ArrowLeft,
  Clapperboard,
  Gamepad2,
  Grid3x3,
  LayoutDashboard,
  Library,
  LogOut,
  Moon,
  Music,
  Search,
  ScrollText,
  Sun,
  Users,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useState, type ReactNode } from "react";
import { logout } from "@/app/admin/actions";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarRail,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Logo } from "@/components/Logo";
import { useMounted } from "@/lib/hooks";
import { applySettings, loadSettings, saveSettings } from "@/lib/storage";

type NavItem = { title: string; href: string; icon: LucideIcon; exact?: boolean };

export const navigation: { label: string; items: NavItem[] }[] = [
  { label: "Przegląd", items: [{ title: "Pulpit", href: "/admin", icon: LayoutDashboard, exact: true }] },
  {
    label: "Zagadki",
    items: [
      { title: "Filmy", href: "/admin/puzzles/movies", icon: Clapperboard },
      { title: "Obsada", href: "/admin/puzzles/cast", icon: Users },
      { title: "Fabuła", href: "/admin/puzzles/plot", icon: ScrollText },
      { title: "Gry", href: "/admin/puzzles/games", icon: Gamepad2 },
      { title: "Muzyka", href: "/admin/puzzles/music", icon: Music },
      { title: "Detektyw", href: "/admin/detective", icon: Search },
      { title: "Siatka", href: "/admin/grid", icon: Grid3x3 },
    ],
  },
  {
    label: "Baza tytułów",
    items: [
      { title: "Tytuły filmów", href: "/admin/titles/movies", icon: Library },
      { title: "Tytuły gier", href: "/admin/titles/games", icon: Library },
      { title: "Piosenki", href: "/admin/titles/music", icon: Library },
    ],
  },
];

export function isActive(pathname: string, item: NavItem) {
  return item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`);
}

export function sectionTitle(pathname: string) {
  for (const group of navigation) {
    for (const item of group.items) if (isActive(pathname, item)) return item.title;
  }
  return "Panel";
}

function ThemeToggle() {
  const [theme, setTheme] = useState(() => loadSettings().theme);
  const mounted = useMounted();
  const dark = !mounted || theme !== "light";
  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label={dark ? "Włącz jasny motyw" : "Włącz ciemny motyw"}
      onClick={() => {
        const next = { ...loadSettings(), theme: dark ? ("light" as const) : ("dark" as const) };
        saveSettings(next);
        applySettings(next);
        setTheme(next.theme);
      }}
    >
      {dark ? <Sun /> : <Moon />}
    </Button>
  );
}

function NavLinks({ items, pathname }: { items: NavItem[]; pathname: string | null }) {
  return items.map((item) => (
    <SidebarMenuItem key={item.href}>
      <SidebarMenuButton asChild isActive={pathname ? isActive(pathname, item) : false} tooltip={item.title}>
        <Link href={item.href}>
          <item.icon aria-hidden="true" />
          <span>{item.title}</span>
        </Link>
      </SidebarMenuButton>
    </SidebarMenuItem>
  ));
}

function ActiveNavLinks({ items }: { items: NavItem[] }) {
  return <NavLinks items={items} pathname={usePathname()} />;
}

function SectionTitle() {
  return <>{sectionTitle(usePathname())}</>;
}

export function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <TooltipProvider delayDuration={300}>
      <SidebarProvider className="admin-shell bg-background font-sans text-foreground">
        <Sidebar collapsible="icon" aria-label="Nawigacja panelu">
          <SidebarHeader className="h-14 justify-center border-b border-sidebar-border py-0">
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton
                  size="lg"
                  asChild
                  tooltip="pojednej.com"
                  className="hover:bg-transparent active:bg-transparent group-data-[collapsible=icon]:justify-center"
                >
                  <Link href="/admin" aria-label="pojednej.com, panel administratora">
                    <span className="group-data-[collapsible=icon]:hidden">
                      <Logo className="text-[1.5rem]" />
                    </span>
                    <span className="hidden group-data-[collapsible=icon]:block">
                      <Logo short className="text-[1.375rem]" />
                    </span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarHeader>

          <SidebarContent>
            {navigation.map((group) => (
              <SidebarGroup key={group.label}>
                <SidebarGroupLabel>{group.label}</SidebarGroupLabel>
                <SidebarGroupContent>
                  <SidebarMenu>
                    <Suspense fallback={<NavLinks items={group.items} pathname={null} />}>
                      <ActiveNavLinks items={group.items} />
                    </Suspense>
                  </SidebarMenu>
                </SidebarGroupContent>
              </SidebarGroup>
            ))}
          </SidebarContent>

          <SidebarFooter className="border-t border-sidebar-border">
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton asChild tooltip="Wróć do gry">
                  <Link href="/">
                    <ArrowLeft aria-hidden="true" />
                    <span>Wróć do gry</span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
              <SidebarMenuItem>
                <form action={logout}>
                  <SidebarMenuButton type="submit" tooltip="Wyloguj">
                    <LogOut aria-hidden="true" />
                    <span>Wyloguj</span>
                  </SidebarMenuButton>
                </form>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarFooter>
          <SidebarRail />
        </Sidebar>

        <SidebarInset className="min-w-0">
          <header className="sticky top-0 z-10 flex h-14 shrink-0 items-center gap-2 border-b bg-background/95 px-4 backdrop-blur supports-[backdrop-filter]:bg-background/80">
            <SidebarTrigger aria-label="Przełącz nawigację" />
            <Separator orientation="vertical" className="mr-1 data-[orientation=vertical]:h-4" />
            <p className="truncate text-sm font-medium" aria-live="polite">
              <Suspense fallback="Panel">
                <SectionTitle />
              </Suspense>
            </p>
            <div className="ml-auto">
              <ThemeToggle />
            </div>
          </header>
          <div className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 md:px-8 md:py-8">{children}</div>
        </SidebarInset>
      </SidebarProvider>
    </TooltipProvider>
  );
}
