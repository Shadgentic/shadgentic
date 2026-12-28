// Authored guidance for Sidebar. Explanations and recommendations only: specification facts come from
// the contract through the documentation dataset and are never restated here.

export default function SidebarGuidance() {
  return (
    <div className="flex flex-col gap-3 text-muted-foreground">
      <p>Use Sidebar for an application&apos;s primary navigation beside the page: wrap the layout in SidebarProvider, put the page in SidebarInset and a SidebarTrigger where people expect to toggle it. Compose the content from groups and menus; render menu buttons as links when they navigate, wrap the menus in a nav landmark with a name, and mark the current page with aria-current, since isActive only changes its look.</p>
      <p>Choose icon collapse when people switch often between sections, and give every menu button a tooltip so its label stays available when only the icon shows. The provider stores the expanded state in a cookie but never reads it: restore it on the server through defaultOpen if you want it to persist. Its keyboard shortcut toggles the sidebar from anywhere on the page, including text fields.</p>
    </div>
  )
}
