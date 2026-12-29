// How a project adds one component: the shadcn CLI command for the Shadgentic registry, or the packages
// and source to add by hand. Read from the same registry items scripts/registry.ts builds, at
// prerender, so the section always matches what the registry ships, for Base UI and for Radix UI.

import { readFileSync } from "node:fs"
import { basename, join } from "node:path"
import Link from "next/link"

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { NAMESPACE, registryItems, type RegistryItem, type Style } from "@/lib/registry"

import { CopyableCode } from "./code"
import { ForLibrary } from "./library"
import { DocSection } from "./section"

const link = "underline underline-offset-4"
const MANAGERS = ["pnpm", "npm", "yarn", "bun"] as const
type Manager = (typeof MANAGERS)[number]
// The same commands shadcn's documentation shows.
export const addCommand: Record<Manager, string> = { pnpm: "pnpm dlx shadcn@latest add", npm: "npx shadcn@latest add", yarn: "yarn shadcn@latest add", bun: "bunx --bun shadcn@latest add" }
export const installCommand: Record<Manager, string> = { pnpm: "pnpm add", npm: "npm install", yarn: "yarn add", bun: "bun add" }

/** One command per package manager, a tab each. */
export function ManagerTabs({ command, args }: { command: Record<Manager, string>; args: string }) {
  return (
    <Tabs defaultValue="pnpm" className="flex flex-col gap-2">
      <TabsList variant="line">
        {MANAGERS.map((m) => (
          <TabsTrigger key={m} value={m}>
            {m}
          </TabsTrigger>
        ))}
      </TabsList>
      {MANAGERS.map((m) => (
        <TabsContent key={m} value={m}>
          <CopyableCode code={`${command[m]} ${args}`} language="bash" />
        </TabsContent>
      ))}
    </Tabs>
  )
}
// Where the shadcn CLI puts each kind of file in a project.
const FOLDER: Record<RegistryItem["type"], string> = { "registry:ui": "components/ui", "registry:lib": "lib", "registry:hook": "hooks" }

/** Everything a component needs in one style, its registry dependencies' files and packages included. */
export function needs(slug: string, style: Style) {
  const site = /* turbopackIgnore: true */ process.cwd()
  const items = new Map(registryItems(site, style).map((i) => [`${NAMESPACE}/${i.name}`, i]))
  if (!items.has(`${NAMESPACE}/${slug}`)) return undefined
  const needed = new Map<string, RegistryItem>()
  const visit = (name: string) => {
    const i = items.get(name)
    if (!i || needed.has(name)) return
    needed.set(name, i)
    i.registryDependencies.forEach(visit)
  }
  visit(`${NAMESPACE}/${slug}`)
  return {
    packages: [...new Set([...needed.values()].flatMap((i) => i.dependencies))].sort(),
    files: [...needed.values()].flatMap((i) => i.files.map((f) => ({ path: `${FOLDER[f.type]}/${basename(f.path)}`, code: readFileSync(join(/* turbopackIgnore: true */ site, f.path), "utf8") }))),
  }
}

function Install({ slug, style }: { slug: string; style: Style }) {
  const need = needs(slug, style)
  if (!need) return <p className="text-muted-foreground">This component isn&apos;t in the Radix UI registry yet. Use the Base UI version.</p>
  return (
    <Tabs defaultValue="command" className="flex flex-col gap-4">
      <TabsList variant="line">
        <TabsTrigger value="command">Command</TabsTrigger>
        <TabsTrigger value="manual">Manual</TabsTrigger>
      </TabsList>
      <TabsContent value="command" className="flex flex-col gap-3">
        <ManagerTabs command={addCommand} args={`${NAMESPACE}/${slug}`} />
        <p className="text-sm text-muted-foreground">
          The CLI adds the {style === "base-nova" ? "Base UI" : "Radix UI"} version when your <code>components.json</code> style is{" "}
          <code>{style}</code>. See <Link href="/docs/installation" className={link}>Installation</Link>.
        </p>
      </TabsContent>
      <TabsContent value="manual" className="flex flex-col gap-4 text-sm">
        {need.packages.length ? (
          <>
            <p>Install the following dependencies:</p>
            <ManagerTabs command={installCommand} args={need.packages.join(" ")} />
          </>
        ) : null}
        <p>Copy and paste the following code into your project.</p>
        {need.files.map((f) => (
          <div key={f.path} className="flex flex-col gap-2">
            <p className="font-mono text-muted-foreground">{f.path}</p>
            <div className="max-h-96 overflow-y-auto rounded-lg">
              <CopyableCode code={f.code} language="tsx" />
            </div>
          </div>
        ))}
        <p>
          Update the import paths to match your project setup. The components read their values from the Shadgentic stylesheet: see{" "}
          <Link href="/docs/installation" className={link}>Installation</Link>.
        </p>
      </TabsContent>
    </Tabs>
  )
}

/** The registry items among these component slugs: what `shadcn add` fetches for a composition. */
export function composedItems(slugs: readonly string[]): string[] {
  const names = new Set(registryItems(/* turbopackIgnore: true */ process.cwd(), "base-nova").map((i) => i.name))
  return slugs.filter((s) => names.has(s))
}

/** How a project adds a composition (a pattern or an AI Element): the components it composes, in one command. */
export function ComposedInstallationSection({ slugs }: { slugs: readonly string[] }) {
  const items = composedItems(slugs)
  if (!items.length) return null
  return (
    <DocSection id="installation" title="Installation" description="Add the components it composes to a project set up as in Installation, then copy an example above and adapt it. The CLI adds the Base UI or the Radix UI version, following the style in components.json.">
      <ManagerTabs command={addCommand} args={items.map((s) => `${NAMESPACE}/${s}`).join(" ")} />
    </DocSection>
  )
}

export function InstallationSection({ slug }: { slug: string }) {
  // test/registry.test.ts requires an item for every documented component; fixtures have none.
  if (!needs(slug, "base-nova")) return null
  return (
    <DocSection id="installation" title="Installation" description="Add the component to a project set up as in Installation. It reads its tokens from the Shadgentic stylesheet.">
      <ForLibrary library="base">
        <Install slug={slug} style="base-nova" />
      </ForLibrary>
      <ForLibrary library="radix">
        <Install slug={slug} style="radix-nova" />
      </ForLibrary>
    </DocSection>
  )
}
