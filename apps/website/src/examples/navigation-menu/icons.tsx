import { BookOpenIcon, CircleHelpIcon, LifeBuoyIcon } from "lucide-react"
import { NavigationMenu, NavigationMenuContent, NavigationMenuItem, NavigationMenuLink, NavigationMenuList, NavigationMenuTrigger } from "@/components/ui/navigation-menu"

export default function NavigationMenuIcons() {
  return (
    <NavigationMenu aria-label="Help">
      <NavigationMenuList>
        <NavigationMenuItem>
          <NavigationMenuTrigger>Help</NavigationMenuTrigger>
          <NavigationMenuContent>
            <ul className="grid w-52 gap-1">
              <li>
                <NavigationMenuLink href="#docs">
                  <BookOpenIcon />
                  Documentation
                </NavigationMenuLink>
              </li>
              <li>
                <NavigationMenuLink href="#faq">
                  <CircleHelpIcon />
                  Questions
                </NavigationMenuLink>
              </li>
              <li>
                <NavigationMenuLink href="#support">
                  <LifeBuoyIcon />
                  Support
                </NavigationMenuLink>
              </li>
            </ul>
          </NavigationMenuContent>
        </NavigationMenuItem>
      </NavigationMenuList>
    </NavigationMenu>
  )
}
