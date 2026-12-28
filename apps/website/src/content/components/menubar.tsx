// Authored guidance for Menubar. Explanations and recommendations only: specification facts come from
// the contract through the documentation dataset and are never restated here.

export default function MenubarGuidance() {
  return (
    <div className="flex flex-col gap-3 text-muted-foreground">
      <p>Use Menubar for the persistent top-level menus of an application-like interface, such as File, Edit and View in an editor.</p>
      <p>Keep the number of menus small and their names short. On ordinary pages, prefer navigation links or a Dropdown Menu: a menubar implies desktop-application keyboard conventions that people may not expect.</p>
    </div>
  )
}
