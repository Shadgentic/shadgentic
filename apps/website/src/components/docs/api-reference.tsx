// API Reference: the primitives a component is built on, read from its source in each registry, linked
// to Base UI's or Radix UI's own documentation for their props. Components built without a primitive
// have no section.

import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"

import { ForLibrary } from "./library"
import { DocSection } from "./section"

const link = "underline underline-offset-4"
// Helpers, not components: their documentation isn't an API reference for the component.
const BASE_UTILITIES = new Set(["merge-props", "use-render", "direction-provider"])
const RADIX_UTILITIES = new Set(["Slot", "Direction"])
const kebab = (name: string) => name.replace(/([a-z])([A-Z])/g, "$1-$2").toLowerCase()
const words = (slug: string) => slug.split("-").map((w) => w[0]!.toUpperCase() + w.slice(1)).join(" ")

type Primitive = { name: string; href: string }

function source(file: string): string | undefined {
  const path = join(/* turbopackIgnore: true */ process.cwd(), file)
  return existsSync(path) ? readFileSync(path, "utf8") : undefined
}

export function basePrimitives(slug: string): Primitive[] {
  const code = source(`src/components/ui/${slug}.tsx`) ?? ""
  const names = [...new Set([...code.matchAll(/from "@base-ui\/react\/([a-z-]+)"/g)].map((m) => m[1]!))].filter((n) => !BASE_UTILITIES.has(n))
  return names.map((n) => ({ name: words(n), href: `https://base-ui.com/react/components/${n}` }))
}

export function radixPrimitives(slug: string): Primitive[] {
  const code = source(`registry/radix-nova/ui/${slug}.tsx`) ?? ""
  const names = [...code.matchAll(/import \{([^}]*)\} from "radix-ui"/g)].flatMap((m) => m[1]!.split(",").map((s) => s.trim().split(/\s+as\s+/)[0]!)).filter((n) => n && !RADIX_UTILITIES.has(n))
  return [...new Set(names)].map((n) => ({ name: words(kebab(n)), href: `https://www.radix-ui.com/primitives/docs/components/${kebab(n)}` }))
}

function Links({ library, primitives, missing }: { library: string; primitives: Primitive[]; missing?: boolean }) {
  if (missing) return <p>This component isn&apos;t in the {library} registry yet.</p>
  if (!primitives.length) return <p>The {library} version is built without a {library} primitive: its props are the ones on this page.</p>
  return (
    <p>
      Built on {library}&apos;s{" "}
      {primitives.map((p, i) => (
        <span key={p.href}>
          {i ? (i === primitives.length - 1 ? " and " : ", ") : null}
          <a href={p.href} className={link}>
            {p.name}
          </a>
        </span>
      ))}
      . See {primitives.length > 1 ? "their" : "its"} API reference for every prop.
    </p>
  )
}

export function ApiReferenceSection({ slug }: { slug: string }) {
  const base = basePrimitives(slug)
  const radix = radixPrimitives(slug)
  if (!base.length && !radix.length) return null
  return (
    <DocSection id="api-reference" title="API Reference">
      <ForLibrary library="base">
        <Links library="Base UI" primitives={base} />
      </ForLibrary>
      <ForLibrary library="radix">
        <Links library="Radix UI" primitives={radix} missing={source(`registry/radix-nova/ui/${slug}.tsx`) === undefined} />
      </ForLibrary>
    </DocSection>
  )
}

export const hasApiReference = (slug: string) => basePrimitives(slug).length > 0 || radixPrimitives(slug).length > 0
