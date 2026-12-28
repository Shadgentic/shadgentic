// Sidebar preview adapter: an inset layout with a header, a group of menu items (one active, one with a
// badge), a footer, the rail and a trigger in the page, each variant once, inside the documentation
// containment frame (the sidebar positions itself against the viewport). Collapsing, the tooltip and
// the mobile Sheet are runtime behavior, shown live only.

import { SidebarFrame } from "@/components/docs/sidebar-frame"
import type { PreviewAdapter } from "@/components/docs/previews"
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
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarRail,
  SidebarTrigger,
} from "@/components/ui/sidebar"
import { HomeIcon, InboxIcon, SettingsIcon } from "lucide-react"

function PreviewSidebar({ variant }: { variant: "sidebar" | "floating" | "inset" }) {
  return (
    <SidebarFrame className="h-96">
      <SidebarProvider>
        <Sidebar variant={variant} collapsible="icon">
          <SidebarHeader>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton size="lg">
                  <span className="font-semibold">Acme</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarHeader>
          <SidebarContent>
            <SidebarGroup>
              <SidebarGroupLabel>Workspace</SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  <SidebarMenuItem>
                    <SidebarMenuButton isActive tooltip="Home">
                      <HomeIcon />
                      <span>Home</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                  <SidebarMenuItem>
                    <SidebarMenuButton tooltip="Inbox">
                      <InboxIcon />
                      <span>Inbox</span>
                    </SidebarMenuButton>
                    <SidebarMenuBadge>12</SidebarMenuBadge>
                  </SidebarMenuItem>
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          </SidebarContent>
          <SidebarFooter>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton tooltip="Settings">
                  <SettingsIcon />
                  <span>Settings</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarFooter>
          <SidebarRail />
        </Sidebar>
        <SidebarInset>
          <header className="flex h-12 items-center gap-2 border-b px-4">
            <SidebarTrigger />
            <span className="text-sm font-medium">{variant}</span>
          </header>
        </SidebarInset>
      </SidebarProvider>
    </SidebarFrame>
  )
}

export const sidebarPreview: PreviewAdapter = {
  component: "sidebar",
  matrix: { rows: "prop.variant", render: (v) => <PreviewSidebar variant={v["prop.variant"] as "sidebar" | "floating" | "inset"} /> },
  anatomy: {
    parts: ["part.wrapper", "part.root", "part.header", "part.content", "part.group", "part.group-label", "part.menu", "part.menu-item", "part.menu-button", "part.menu-badge", "part.footer", "part.rail", "part.inset", "part.trigger"],
    render: () => <PreviewSidebar variant="inset" />,
  },
}
