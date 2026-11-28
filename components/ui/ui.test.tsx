import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useIsMobile } from "@/hooks/use-mobile";
import { Card, CardAction, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "./card";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupAction,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInput,
  SidebarInset,
  SidebarMenu,
  SidebarMenuAction,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSkeleton,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  SidebarProvider,
  SidebarRail,
  SidebarSeparator,
  SidebarTrigger,
  useSidebar,
} from "./sidebar";
import { Table, TableBody, TableCaption, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "./table";
import { TooltipProvider } from "./tooltip";

function setWidth(width: number) {
  Object.defineProperty(window, "innerWidth", { value: width, configurable: true });
  const listeners: (() => void)[] = [];
  window.matchMedia = vi.fn().mockReturnValue({
    matches: width < 768,
    addEventListener: (_type: string, cb: () => void) => listeners.push(cb),
    removeEventListener: vi.fn(),
  }) as unknown as typeof window.matchMedia;
  return listeners;
}

function State() {
  const { state, open } = useSidebar();
  return (
    <p>
      stan {state} {open ? "otwarty" : "zamknięty"}
    </p>
  );
}

function FullSidebar() {
  return (
    <TooltipProvider>
      <SidebarProvider>
        <Sidebar collapsible="icon">
          <SidebarHeader>
            <SidebarInput aria-label="Szukaj w menu" />
          </SidebarHeader>
          <SidebarSeparator />
          <SidebarContent>
            <SidebarGroup>
              <SidebarGroupLabel>Grupa</SidebarGroupLabel>
              <SidebarGroupAction aria-label="Akcja grupy" />
              <SidebarGroupContent>
                <SidebarMenu>
                  <SidebarMenuItem>
                    <SidebarMenuButton tooltip="Pozycja" isActive>
                      Pozycja
                    </SidebarMenuButton>
                    <SidebarMenuAction aria-label="Akcja pozycji" showOnHover />
                    <SidebarMenuBadge>3</SidebarMenuBadge>
                    <SidebarMenuSub>
                      <SidebarMenuSubItem>
                        <SidebarMenuSubButton href="#a" isActive size="sm">
                          Podpozycja
                        </SidebarMenuSubButton>
                      </SidebarMenuSubItem>
                    </SidebarMenuSub>
                  </SidebarMenuItem>
                  <SidebarMenuSkeleton showIcon />
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          </SidebarContent>
          <SidebarFooter />
          <SidebarRail />
        </Sidebar>
        <SidebarInset>
          <SidebarTrigger aria-label="Przełącz nawigację" />
          <State />
        </SidebarInset>
      </SidebarProvider>
    </TooltipProvider>
  );
}

afterEach(() => {
  document.cookie = "sidebar_state=; max-age=0";
});

describe("sidebar", () => {
  it("collapses on desktop with the trigger, the rail and the keyboard shortcut", async () => {
    setWidth(1440);
    const user = userEvent.setup();
    render(<FullSidebar />);
    expect(screen.getByText("stan expanded otwarty")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Przełącz nawigację" }));
    expect(screen.getByText("stan collapsed zamknięty")).toBeInTheDocument();
    expect(document.cookie).toContain("sidebar_state=false");
    await user.click(screen.getByRole("button", { name: "Toggle Sidebar" }));
    expect(screen.getByText("stan expanded otwarty")).toBeInTheDocument();
    fireEvent.keyDown(window, { key: "b", ctrlKey: true });
    expect(screen.getByText("stan collapsed zamknięty")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Podpozycja" })).toHaveAttribute("data-active", "true");
  });

  it("opens as a sheet on phones", async () => {
    setWidth(390);
    const user = userEvent.setup();
    render(<FullSidebar />);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Przełącz nawigację" }));
    expect(await screen.findByRole("dialog")).toHaveTextContent("Pozycja");
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("throws outside the provider and renders a fixed sidebar", () => {
    setWidth(1440);
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(() => render(<State />)).toThrow("useSidebar must be used within a SidebarProvider.");
    error.mockRestore();
    render(
      <SidebarProvider open={false} onOpenChange={() => {}}>
        <Sidebar collapsible="none">stałe menu</Sidebar>
        <Sidebar side="right" variant="floating">
          prawe menu
        </Sidebar>
      </SidebarProvider>,
    );
    expect(screen.getByText("stałe menu")).toBeInTheDocument();
    expect(screen.getByText("prawe menu")).toBeInTheDocument();
  });
});

describe("useIsMobile", () => {
  it("follows the viewport width", () => {
    const listeners = setWidth(500);
    function Probe() {
      return <p>{useIsMobile() ? "telefon" : "komputer"}</p>;
    }
    render(<Probe />);
    expect(screen.getByText("telefon")).toBeInTheDocument();
    Object.defineProperty(window, "innerWidth", { value: 1200, configurable: true });
    act(() => listeners.forEach((listener) => listener()));
    expect(screen.getByText("komputer")).toBeInTheDocument();
  });
});

describe("card and table", () => {
  it("render every part", () => {
    render(
      <>
        <Card>
          <CardHeader>
            <CardTitle>Tytuł karty</CardTitle>
            <CardDescription>Opis</CardDescription>
            <CardAction>Akcja</CardAction>
          </CardHeader>
          <CardContent>Treść</CardContent>
          <CardFooter>Stopka</CardFooter>
        </Card>
        <Table>
          <TableCaption>Podpis</TableCaption>
          <TableHeader>
            <TableRow>
              <TableHead>Kolumna</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow>
              <TableCell>Wartość</TableCell>
            </TableRow>
          </TableBody>
          <TableFooter>
            <TableRow>
              <TableCell>Suma</TableCell>
            </TableRow>
          </TableFooter>
        </Table>
      </>,
    );
    for (const text of ["Tytuł karty", "Akcja", "Stopka", "Podpis", "Suma"]) {
      expect(screen.getByText(text)).toBeInTheDocument();
    }
  });
});
