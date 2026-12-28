// Alert parity adapters: the pinned upstream alert.tsx (alertVariants on the root, static class
// lists on AlertTitle, AlertDescription and AlertAction) and the read-only Figma Alert set. Alert
// is a multi-element component: the root's styling depends on which children are present
// (has-[>svg], has-data-[slot=alert-action]) and styles its children (*:[svg], *:data-[slot=…]),
// so each assignment is evaluated as an element tree. Visual severity (the variant) is distinct
// from the static role="alert"; live-region behavior is runtime and deferred.

import { readFileSync } from "node:fs"
import { join } from "node:path"
import { extractCvaConfigs } from "@shadgentic/upstream"
import { codeTools, componentCode, type ComponentCode, type ElementSpec } from "../code/component-code.ts"
import type { CanonicalAssignment } from "../parity/enumeration.ts"
import type { FigmaParityAdapter } from "../parity/figma/figma-parity.ts"
import { figmaValue } from "../parity/figma/values.ts"
import { codeParityReport, figmaParityReport, staticClasses, type ComponentInputs } from "./shared.ts"

export const ALERT_SOURCE = "apps/website/src/components/ui/alert.tsx"
const ROOT = ["background-color", "border-color", "border-width", "radius", "padding-inline-start", "padding-inline-end", "padding-block", "gap"]
const TEXT = ["foreground-color", "font-size", "line-height", "font-weight"]
const PROPERTIES: [string, string][] = [
  ...ROOT.map((p) => ["part.root", p] as [string, string]),
  ...TEXT.map((p) => ["part.title", p] as [string, string]),
  // Description font weight is the document's (inherited, not set by Alert): not compared.
  ...TEXT.filter((p) => p !== "font-weight").map((p) => ["part.description", p] as [string, string]),
  ["part.icon", "icon-size"],
]

export interface AlertCode extends ComponentCode {
  root: (variant: string) => string[]
  title: string[]
  description: string[]
  action: string[]
  variants: string[]
}

/** Each export's class list: alertVariants per variant, and one cn("…", className) per subcomponent. */
export async function loadAlertCode(repo: string): Promise<AlertCode> {
  const source = readFileSync(join(repo, ALERT_SOURCE), "utf8")
  const config = extractCvaConfigs(ALERT_SOURCE, source)?.find((c) => c.name === "alertVariants")
  if (!config) throw new Error("alertVariants cannot be read statically from the pinned source")
  const { cva, cn } = codeTools(repo)
  const build = cva(config.base, { variants: config.variants, defaultVariants: config.defaultVariants })
  const roots = new Map(Object.keys(config.variants.variant!).map((v) => [v, cn(build({ variant: v })).split(/\s+/).filter(Boolean)]))
  const fn = (name: string) => {
    const start = source.indexOf(`function ${name}(`)
    const end = source.indexOf("\nfunction ", start + 1)
    return staticClasses(source.slice(start, end < 0 ? undefined : end), `${ALERT_SOURCE} ${name}`)
  }
  const [title, description, action] = [fn("AlertTitle"), fn("AlertDescription"), fn("AlertAction")]
  const code = await componentCode(repo, [...roots.values(), title, description, action])
  return { ...code, root: (v) => roots.get(v)!, title, description, action, variants: [...roots.keys()] }
}

/** The rendered tree of an assignment: present parts in source order (icon first, as upstream documents). */
export function alertTree(code: AlertCode, a: CanonicalAssignment): ElementSpec {
  const present = (p: string) => a.variables.get(`part:${p}`) === true
  const children: ElementSpec[] = []
  if (present("part.icon")) children.push({ part: "part.icon", tag: "svg", classes: [] })
  if (present("part.title")) children.push({ part: "part.title", tag: "div", classes: code.title, attrs: { "data-slot": "alert-title" } })
  if (present("part.description")) children.push({ part: "part.description", tag: "div", classes: code.description, attrs: { "data-slot": "alert-description" } })
  if (present("part.action")) children.push({ tag: "div", classes: code.action, attrs: { "data-slot": "alert-action" } })
  return { part: "part.root", tag: "div", classes: code.root(a.props.get("prop.variant")!), attrs: { "data-slot": "alert", role: "alert" }, children }
}

/** The root gap is the icon column gap: without an icon the grid has one column and no gap applies. */
const applies = (a: CanonicalAssignment, part: string, property: string) => !(part === "part.root" && property === "gap" && a.variables.get("part:part.icon") !== true)

export function alertCodeReport(input: Pick<ComponentInputs, "configuration" | "tokenSets" | "component" | "codeBinding">, code: AlertCode, options: { memoize?: boolean } = {}) {
  return codeParityReport(
    input,
    code,
    { properties: PROPERTIES, labels: { noParts: "container", noStates: "rest" }, classes: () => [], tree: (a) => alertTree(code, a), applies, expectedFlags: ["dark"] },
    {
      scope: "Static code parity (Tailwind compilation of the pinned upstream alert.tsx), evaluated per element tree. Not browser-rendered conformance and not accessibility conformance.",
      assumptions: ["Canonical configuration; 16 px root font size.", "Browser supports color-mix(): the @supports branches apply.", "The icon is a direct svg child without a size class; title, description and action are direct children."],
      deferred: [{ context: "role=alert live region", note: "Announcement behavior of the static role=alert is runtime and assistive-technology dependent (Step 7)." }],
      notes: [
        "Title and description inherit color and typography from the root where they set none (CSS inheritance in the element tree).",
        "Grid layout (grid-cols, row-span, col-start), the icon's translate and the row gap between title and description are layout, not canonical properties (unrepresented).",
        "Consumer content rules ([&_a]:…, [&_p:not(:last-child)]:mb-4, md:text-pretty) style arbitrary content and are not evaluated.",
      ],
      expectedScope: { fixedContexts: [], assumedPresent: [] },
    },
    options,
  )
}

export const alertFigmaAdapter: FigmaParityAdapter = {
  properties: PROPERTIES,
  unsupported: {},
  labels: { noParts: "container", noStates: "rest" },
  observe: (o, part, property) => figmaValue(o, part, property, { framePadding: true }),
  applicability: (o, part, property) => (!applies(o.assignment, part, property) || (part !== "part.root" && !o.assignment.variables.get(`part:${part}`)) ? "skip" : "compare"),
}

export const alertFigmaReport = (input: ComponentInputs) => figmaParityReport(input, alertFigmaAdapter)
