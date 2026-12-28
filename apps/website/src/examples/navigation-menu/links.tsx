import { NavigationMenu, NavigationMenuContent, NavigationMenuItem, NavigationMenuLink, NavigationMenuList, NavigationMenuTrigger } from "@/components/ui/navigation-menu"

const links = [
  { href: "#alert", title: "Alert", description: "Displays a callout for user attention." },
  { href: "#dialog", title: "Dialog", description: "A window overlaid on the page." },
  { href: "#progress", title: "Progress", description: "Shows the completion of a task." },
  { href: "#tabs", title: "Tabs", description: "Layered sections shown one at a time." },
]

export default function NavigationMenuLinks() {
  return (
    <NavigationMenu aria-label="Components">
      <NavigationMenuList>
        <NavigationMenuItem>
          <NavigationMenuTrigger>Components</NavigationMenuTrigger>
          <NavigationMenuContent>
            <ul className="grid w-[28rem] grid-cols-2 gap-1">
              {links.map((l) => (
                <li key={l.href}>
                  <NavigationMenuLink href={l.href} className="flex-col items-start gap-1">
                    <span className="font-medium">{l.title}</span>
                    <span className="text-muted-foreground">{l.description}</span>
                  </NavigationMenuLink>
                </li>
              ))}
            </ul>
          </NavigationMenuContent>
        </NavigationMenuItem>
      </NavigationMenuList>
    </NavigationMenu>
  )
}
