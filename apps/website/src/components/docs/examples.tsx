// Usage examples: the real component rendered by the example module, and that module's own
// source as copyable code, one tab each, so a page shows every example in the space of one.
// Every panel stays in the page (hidden until chosen), so a link to an example and the browser
// checks find it.

import { readFileSync } from "node:fs"
import { join } from "node:path"
import type { ComponentType } from "react"

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import type { Example } from "@/examples"

import { CopyableCode } from "./code"
import { DocSection } from "./section"

export function ExamplesSection({ ids, modules, demos, description }: { ids: string[]; modules: Record<string, Example>; demos: Record<string, ComponentType>; description?: string }) {
  if (!ids.length) return null
  const shown = ids.map((id) => {
    const e = modules[id]
    if (!e) throw new Error(`Contract example "${id}" has no example module.`)
    const Demo = demos[id]
    if (!Demo) throw new Error(`Contract example "${id}" has no loaded demo.`)
    // Not traced into the build output: example sources are read at prerender only.
    return { id, anchor: id.replace(/^example\./, "example-"), e, Demo, code: readFileSync(join(/* turbopackIgnore: true */ process.cwd(), e.file), "utf8") }
  })
  return (
    <DocSection id="examples" title="Examples" description={description}>
      <Tabs defaultValue={shown[0]!.anchor} className="flex flex-col gap-4">
        <TabsList variant="line" className="w-full flex-wrap justify-start gap-x-2">
          {shown.map((x) => (
            <TabsTrigger key={x.anchor} value={x.anchor} data-example-tab={x.anchor} className="flex-none">
              {x.e.title}
            </TabsTrigger>
          ))}
        </TabsList>
        {shown.map(({ anchor, e, Demo, code }) => (
          <TabsContent key={anchor} value={anchor} keepMounted id={anchor} className="flex flex-col gap-3">
            <p className="text-sm text-muted-foreground">{e.description}</p>
            <div data-example-preview="" className="flex min-h-24 items-center justify-center rounded-lg border p-6">
              <Demo />
            </div>
            <CopyableCode code={code} language="tsx" />
          </TabsContent>
        ))}
      </Tabs>
    </DocSection>
  )
}
