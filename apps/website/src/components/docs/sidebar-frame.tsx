// A documentation-site containment frame for Sidebar previews and examples. Sidebar positions its
// container against the viewport (fixed, h-svh) and its provider fills it (min-h-svh); inline on a
// documentation page they would cover the page. The frame's transform (transform-gpu) makes it the
// containing block of the fixed container, it clips what overflows, and the container and provider
// take the frame's height instead of the viewport's. The component itself is unchanged; the mobile
// Sheet still portals to the page (runtime, Step 7).

import type { ComponentType, ReactNode } from "react"

export function SidebarFrame({ children, className = "h-128" }: { children: ReactNode; className?: string }) {
  return (
    <div data-slot="sidebar-frame" className={`relative w-full overflow-hidden rounded-md border transform-gpu **:data-[slot=sidebar-container]:h-full **:data-[slot=sidebar-wrapper]:min-h-full ${className}`}>
      {children}
    </div>
  )
}

/** A demo rendered inside the frame (the example module itself is unchanged). */
export function framed(Demo: ComponentType): ComponentType {
  function Framed() {
    return (
      <SidebarFrame>
        <Demo />
      </SidebarFrame>
    )
  }
  Framed.displayName = `Framed(${Demo.displayName ?? Demo.name})`
  return Framed
}
