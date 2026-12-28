// The rsc example's loading skeleton picks a random width (upstream SidebarMenuSkeleton), which a
// prerendered page can't hold; the documentation renders this one demo at request time instead.

import { connection } from "next/server"
import { Suspense } from "react"

import SidebarRsc from "./rsc"

async function AtRequest() {
  await connection()
  return <SidebarRsc />
}

export default function SidebarRscAtRequest() {
  return (
    <Suspense fallback={null}>
      <AtRequest />
    </Suspense>
  )
}
