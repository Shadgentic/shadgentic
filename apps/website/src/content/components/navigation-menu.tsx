// Authored guidance for Navigation Menu. Explanations and recommendations only: specification facts come from
// the contract through the documentation dataset and are never restated here.

export default function NavigationMenuGuidance() {
  return (
    <div className="flex flex-col gap-3 text-muted-foreground">
      <p>Use Navigation Menu for a site&apos;s main links, grouped into panels that open from the bar. For menus of commands in an application, use Menubar or Dropdown Menu; to switch between views of the same page, use Tabs.</p>
      <p>Give the menu an accessible name when the page has more than one navigation landmark, and mark the link to the current page as active. A disabled trigger is not visibly dimmed and links inside a panel show only a background change on focus, so check that focus stays visible in your theme.</p>
    </div>
  )
}
