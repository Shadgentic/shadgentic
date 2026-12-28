"use client"

// The primitive library a component page shows (Base UI or Radix UI): chosen once with the tabs under
// the page title and remembered across pages. The server renders both versions; only the chosen one shows.

import { useSyncExternalStore, type ReactNode } from "react"

import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"

export type Library = "base" | "radix"
const KEY = "shadgentic-library"
const listeners = new Set<() => void>()
const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}
const read = (): Library => (localStorage.getItem(KEY) === "radix" ? "radix" : "base")
const useLibrary = () => useSyncExternalStore(subscribe, read, () => "base" as Library)
const choose = (library: Library) => {
  localStorage.setItem(KEY, library)
  listeners.forEach((l) => l())
}

export function LibrarySwitch() {
  return (
    <Tabs value={useLibrary()} onValueChange={(v) => choose(v as Library)}>
      <TabsList aria-label="Primitive library">
        <TabsTrigger value="base">Base UI</TabsTrigger>
        <TabsTrigger value="radix">Radix UI</TabsTrigger>
      </TabsList>
    </Tabs>
  )
}

export function ForLibrary({ library, children }: { library: Library; children: ReactNode }) {
  return <div hidden={useLibrary() !== library}>{children}</div>
}
