// What an app needs to use Shadgentic's components, besides the design system itself: the shadcn CLI's
// components.json pointing at the registry, a `cn` helper, the packages the stylesheet imports, and the
// stylesheet imported into the app's global CSS. Computed from the app's files, so `init`, `add` and
// Studio's setup pull request write the same thing. A file the app already has is only ever added to
// (the registry, missing packages, one import line); the one replaced is create-next-app's untouched
// globals.css.

import { existsSync, readFileSync } from "node:fs"
import { join, posix } from "node:path"
import { DEFAULT_CONFIG } from "@shadgentic/sync"

export type Style = "radix-nova" | "base-nova"
export const STYLES: Style[] = ["radix-nova", "base-nova"]
export const REGISTRY = { "@shadgentic": "https://shadgentic.com/r/{style}/{name}.json" }
/** Where the app files can be: Studio's setup pull request may write exactly these (and the init files). */
export const APP_PATHS = ["components.json", "src/lib/utils.ts", "lib/utils.ts", "src/app/globals.css", "app/globals.css", "package.json"]
/** The components a new app starts with: the ones its starter page uses. */
export const STARTER = ["button", "card", "badge", "input", "label", "separator"]

// The packages the stylesheet and `cn` import. Components bring their own (shadcn installs them).
const DEPENDENCIES: Record<string, string> = {
  "class-variance-authority": "^0.7.1",
  clsx: "^2.1.1",
  "lucide-react": "^1.78.0",
  shadcn: "^4.23.0",
  "tailwind-merge": "^3.7.1",
  "tw-animate-css": "^1.4.0",
}

const UTILS = `import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}
`

// create-next-app's globals.css, as it writes it: only this one is replaced whole.
const NEXT_DEFAULT_CSS = `@import "tailwindcss";
:root { --background: #ffffff; --foreground: #171717; }
@theme inline { --color-background: var(--background); --color-foreground: var(--foreground); --font-sans: var(--font-geist-sans); --font-mono: var(--font-geist-mono); }
@media (prefers-color-scheme: dark) { :root { --background: #0a0a0a; --foreground: #ededed; } }
body { background: var(--background); color: var(--foreground); font-family: Arial, Helvetica, sans-serif; }`
const squash = (css: string) => css.replace(/\s+/g, "").replace(/;}/g, "}")
export const isNextDefaultCss = (css: string) => squash(css) === squash(NEXT_DEFAULT_CSS)

/** The global CSS for a new app, importing the stylesheet from `stylesheet` (relative to the CSS file). Keeps create-next-app's fonts. */
export const appCss = (stylesheet: string) => `@import "tailwindcss";
@import "tw-animate-css";
@import "shadcn/tailwind.css";
@import "${stylesheet}";

@custom-variant dark (&:is(.dark *));

@theme inline {
  --font-sans: var(--font-geist-sans);
  --font-mono: var(--font-geist-mono);
}

@layer base {
  * { @apply border-border outline-ring/50; }
  body { @apply bg-background text-foreground; }
}
`

/** What to remove by hand from a global CSS file that isn't create-next-app's. */
export const REMOVE_NOTE =
  "In your global CSS, delete what `shadcn init` wrote and Shadgentic now provides: the :root and .dark blocks of colour and radius values, and the --color-* and --radius-* lines in @theme inline. Left in place, they would override the tokens. Keep your fonts and any styles of your own."

const read = (root: string, path: string) => (existsSync(join(root, path)) ? readFileSync(join(root, path), "utf8") : undefined)

/** The app's global CSS file: the one components.json names, or create-next-app's. */
function cssPath(root: string, components: Record<string, any> | undefined): string | undefined {
  const named = components?.tailwind?.css
  if (typeof named === "string" && named && existsSync(join(root, named))) return named
  return ["src/app/globals.css", "app/globals.css"].find((p) => existsSync(join(root, p)))
}

/** components.json with the Shadgentic registry: written new, or the registry added to the app's own (its keys kept in order). */
export function componentsJson(root: string, style: Style = "radix-nova"): { path: string; content: string } | undefined {
  const own = read(root, "components.json")
  if (own !== undefined) {
    const json = JSON.parse(own) as Record<string, any>
    if (json.registries?.["@shadgentic"]) return undefined
    json.registries = { ...json.registries, ...REGISTRY }
    return { path: "components.json", content: `${JSON.stringify(json, null, 2)}\n` }
  }
  const css = cssPath(root, undefined) ?? "src/app/globals.css"
  const json = {
    $schema: "https://ui.shadcn.com/schema.json",
    style,
    rsc: true,
    tsx: true,
    tailwind: { config: "", css, baseColor: "neutral", cssVariables: true, prefix: "" },
    iconLibrary: "lucide",
    aliases: { components: "@/components", utils: "@/lib/utils", ui: "@/components/ui", lib: "@/lib", hooks: "@/hooks" },
    registries: REGISTRY,
  }
  return { path: "components.json", content: `${JSON.stringify(json, null, 2)}\n` }
}

/**
 * The files to write so the app at `root` can add Shadgentic's components, with notes for what's left
 * to do by hand. Nothing for a folder that isn't an app (no package.json or no global CSS file): a
 * repository that only holds the design system.
 */
export function appFiles(root: string, o: { style?: Style; cliVersion: string }): { files: { path: string; content: string }[]; notes: string[] } {
  const manifest = read(root, "package.json")
  const ownComponents = read(root, "components.json")
  const css = cssPath(root, ownComponents === undefined ? undefined : JSON.parse(ownComponents))
  if (manifest === undefined || !css) return { files: [], notes: [] }
  const files: { path: string; content: string }[] = []
  const notes: string[] = []

  const components = componentsJson(root, o.style)
  if (components) files.push(components)
  const style = (JSON.parse(components?.content ?? ownComponents!) as { style?: string }).style
  if (!STYLES.includes(style as Style)) notes.push(`components.json uses the style "${style}": Shadgentic's components come in radix-nova and base-nova.`)

  // Beside the app folder: src/lib for an app in src/, lib otherwise (where @/lib points).
  const utils = css.startsWith("src/") ? "src/lib/utils.ts" : "lib/utils.ts"
  if (read(root, utils) === undefined) files.push({ path: utils, content: UTILS })

  const pkg = JSON.parse(manifest) as Record<string, any>
  const has = (n: string) => pkg.dependencies?.[n] || pkg.devDependencies?.[n]
  const missing = Object.entries(DEPENDENCIES).filter(([n]) => !has(n))
  if (missing.length || !has("shadgentic")) {
    pkg.dependencies = { ...pkg.dependencies, ...Object.fromEntries(missing) }
    if (!has("shadgentic")) pkg.devDependencies = { ...pkg.devDependencies, shadgentic: o.cliVersion }
    files.push({ path: "package.json", content: `${JSON.stringify(pkg, null, 2)}\n` })
  }

  const text = read(root, css)!
  const sheet = posix.relative(posix.dirname(css), DEFAULT_CONFIG.stylesheet)
  const rel = sheet.startsWith(".") ? sheet : `./${sheet}`
  const tailwind = /^@import\s+["']tailwindcss["'];?[^\n]*\n?/m
  if (isNextDefaultCss(text)) files.push({ path: css, content: appCss(rel) })
  else if (!text.includes("shadgentic.css")) {
    if (tailwind.test(text)) {
      files.push({ path: css, content: text.replace(tailwind, (line) => `${line.trimEnd()}\n@import "${rel}";\n`) })
      notes.push(REMOVE_NOTE)
    } else notes.push(`${css} doesn't import Tailwind CSS v4 (@import "tailwindcss"): add it, then @import "${rel}"; right after. ${REMOVE_NOTE}`)
  }
  return { files, notes }
}

/** The shadcn CLI arguments that add Shadgentic components: names with or without the @shadgentic/ prefix. */
export function addArgs(names: string[], o: { yes?: boolean } = {}): string[] {
  const items = names.map((n) => n.trim()).filter(Boolean).map((n) => (n.startsWith("@") ? n : `@shadgentic/${n}`))
  if (!items.length) throw new Error("Name the components to add: shadgentic add button card")
  for (const i of items) if (!/^@shadgentic\/[a-z0-9-]+$/.test(i)) throw new Error(`"${i}" is not a component name`)
  return ["--yes", "shadcn@latest", "add", ...items, ...(o.yes ? ["--yes"] : [])]
}

/** A new app's home page, in place of create-next-app's: built only from the starter components. */
export const STARTER_PAGE = `import { Badge } from "@/components/ui/badge"
import { buttonVariants } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Separator } from "@/components/ui/separator"

export default function Home() {
  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <Card className="w-full max-w-lg">
        <CardHeader>
          <Badge variant="secondary">Shadgentic</Badge>
          <CardTitle>Your app runs on your design system</CardTitle>
          <CardDescription>
            Every colour, size and space on this page comes from your design system. Change one in Figma or in code, approve it in
            Studio, and your app and your Figma library follow.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <p className="text-sm text-muted-foreground">
            This page is made of Shadgentic components: a card, a badge, buttons, an input, a label and a separator. Add the others
            as your screens need them.
          </p>
          <div className="flex flex-col gap-2">
            <Label htmlFor="add-component">Add a component</Label>
            <Input id="add-component" readOnly value="npx shadgentic add dialog" />
          </div>
          <Separator />
          <p className="text-sm text-muted-foreground">Start building in src/app/page.tsx.</p>
        </CardContent>
        <CardFooter className="flex flex-wrap gap-2">
          <a className={buttonVariants()} href="https://shadgentic.com/docs">
            Read the docs
          </a>
          <a className={buttonVariants({ variant: "outline" })} href="https://studio.shadgentic.com">
            Open Studio
          </a>
        </CardFooter>
      </Card>
    </main>
  )
}
`
