// Specification sections. Every fact comes from the documentation dataset; nothing here
// restates or derives specification data on its own. Live previews come from the component's
// preview adapter, for the values the contract defines; without one, the page says so.

import { Badge } from "@/components/ui/badge"
import { colorCss, formatCondition, shortDigest, slugOf, valueText } from "@/lib/docs/format"
import type { DocsDataset, Obj, ProjectedDocument } from "@/lib/docs/types"

import known from "../../../e2e/a11y.known.json"
import { EvidenceLegend } from "./evidence"
import { PlatformMappingsSection } from "./mappings"
import { contractParts, enumValues, type PreviewAdapter } from "./previews"
import { Code, DocSection, Table } from "./section"

export interface SectionProps {
  component: ProjectedDocument
  dataset: DocsDataset
  /** The registered preview adapter, if any. */
  preview?: PreviewAdapter
}

const local = (id: string) => id.replace(/^(prop|state|part|a11y|rule|binding|example)\./, "")

/** The contract's own description and identity: for engineers and agents, at the end of the page. */
export function OverviewSection({ component }: SectionProps) {
  const c = component.document
  return (
    <DocSection id="specification" title="Specification" evidence={["generated"]} description="The precise definition Figma, code and AI agents follow, and where it comes from.">
      {c.description ? <p className="max-w-232 text-sm">{c.description}</p> : null}
      <dl className="grid gap-x-8 gap-y-3 text-sm sm:grid-cols-2 lg:grid-cols-3">
        {[
          ["Contract", <Code key="c">{component.id}</Code>],
          ["Version and status", `${component.version} · ${component.status}`],
          ["Upstream", c.upstream ? `${c.upstream.registry} / ${c.upstream.item}` : "—"],
          ["API policy", c.apiPolicy ?? "—"],
          ["License", c.license?.spdx],
          ["Public digest", <Code key="d">{shortDigest(component.publicDigest)}</Code>],
        ].map(([k, v]) => (
          <div key={String(k)} className="flex flex-col gap-1">
            <dt className="text-muted-foreground">{k}</dt>
            <dd className="font-medium">{v}</dd>
          </div>
        ))}
      </dl>
      <EvidenceLegend />
    </DocSection>
  )
}

export function PropertiesSection({ component }: SectionProps) {
  return (
    <DocSection id="properties" title="Properties" evidence={["generated"]}>
      <Table
        head={["Property", "Type", "Values", "Default", "Origin"]}
        rows={((component.document.props ?? []) as Obj[]).map((p) => [
          <Code key="n">{local(p.id)}</Code>,
          p.type,
          p.values ? p.values.join(", ") : "—",
          p.default === undefined ? "—" : String(p.default),
          <span key="o">
            {p.origin}
            {p.description ? <span className="block text-muted-foreground">{p.description}</span> : null}
          </span>,
        ])}
      />
    </DocSection>
  )
}

/** Explicit absence of previews: the page shows contract data only and claims no rendering. */
export function NoPreviewSection({ component }: SectionProps) {
  return (
    <DocSection id="previews" title="Previews" evidence={["generated"]}>
      <p className="text-sm text-muted-foreground">
        No live preview is registered for {component.document.title ?? slugOf(component.id)}. Every section on this page comes from the contract; nothing here is
        rendered, and nothing is verified at runtime.
      </p>
    </DocSection>
  )
}

/** Live previews over the adapter's matrix, for every value the contract lists; or the explicit absence of previews. */
export function VariantsSection({ component, dataset, preview }: SectionProps) {
  if (!preview) return <NoPreviewSection component={component} dataset={dataset} />
  if (!preview.matrix) return null
  const slug = slugOf(component.id)
  const { rows, columns, render } = preview.matrix
  const rowValues = enumValues(component.document, rows, slug)
  const columnValues = columns ? enumValues(component.document, columns, slug) : [undefined]
  const names = [local(rows), ...(columns ? [local(columns)] : [])]
  const title = names.map((n, i) => (i ? `${n}s` : `${n[0]!.toUpperCase()}${n.slice(1)}s`)).join(" and ")
  return (
    <DocSection id="variants" title={title} evidence={["generated", "live"]} description={`Live previews of the installed component for every ${names.join(" and ")} in the contract.`}>
      <div className="overflow-x-auto rounded-lg border">
        <table className="text-sm">
          <thead className="bg-muted/50 text-muted-foreground">
            <tr>
              <th className="px-3 py-2 text-left font-medium">{local(rows)}</th>
              {columnValues.map((s) => (
                <th key={s ?? ""} className="px-3 py-2 text-left font-medium whitespace-nowrap">
                  {s}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rowValues.map((v) => (
              <tr key={v} className="border-t">
                <th className="px-3 py-3 text-left font-medium">{v}</th>
                {columnValues.map((s) => (
                  <td key={s ?? ""} className="px-3 py-3">
                    {render(columns ? { [rows]: v, [columns]: s! } : { [rows]: v })}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </DocSection>
  )
}

export function StatesSection({ component, preview }: SectionProps) {
  const states = (component.document.states ?? []) as Obj[]
  const shown = preview?.states?.render ?? {}
  const across = preview?.states?.across ? enumValues(component.document, preview.states.across, slugOf(component.id)) : [undefined]
  const demonstrated = states.filter((s) => shown[s.id])
  return (
    <DocSection
      id="states"
      title="States"
      evidence={["generated", "live"]}
      description={
        preview
          ? "Attribute-driven states are shown with the real component. Interaction states (hover, focus-visible, pressed) are only live: try them on any preview."
          : "States from the contract. No live preview is registered, so no state is demonstrated."
      }
    >
      <Table
        head={["State", "Kind", "Description"]}
        rows={states.map((s) => [
          <Code key="s">{local(s.id)}</Code>,
          s.kind + (s.derivedFrom ? ` (from ${local(s.derivedFrom.prop)})` : ""),
          s.description ?? (shown[s.id] ? "Shown below." : preview ? "Live only." : "Not demonstrated."),
        ])}
      />
      {demonstrated.length ? (
        <div className="overflow-x-auto rounded-lg border">
          <table className="text-sm">
            <tbody>
              {demonstrated.map((s) => (
                <tr key={s.id} className="border-t first:border-t-0">
                  <th className="px-3 py-3 text-left font-medium whitespace-nowrap">{local(s.id)}</th>
                  {across.map((v) => (
                    <td key={v ?? ""} className="px-3 py-3">
                      {shown[s.id]!(v)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
      {(component.document.exclusions as Obj[] | undefined)?.length ? (
        <p className="text-sm text-muted-foreground">
          Never active together:{" "}
          {(component.document.exclusions as Obj[]).map((e, i) => (
            <span key={i}>
              {i ? "; " : ""}
              {(e.states as string[]).map(local).join(" + ")} ({e.evidence.verification})
            </span>
          ))}
          .
        </p>
      ) : null}
    </DocSection>
  )
}

export function AnatomySection({ component, preview }: SectionProps) {
  const anatomy = preview?.anatomy
  const parts = anatomy ? contractParts(component.document, anatomy.parts, slugOf(component.id)) : []
  return (
    <DocSection id="anatomy" title="Anatomy" evidence={["generated"]} description="Parts and slots. Inline-start and inline-end are logical sides: they follow the reading direction.">
      <Table
        head={["Part", "Role", "Cardinality", "Description"]}
        rows={((component.document.parts ?? []) as Obj[]).map((p) => [<Code key="p">{local(p.id)}</Code>, p.role + (p.ariaRole ? ` (${p.ariaRole})` : ""), p.cardinality, p.description ?? "—"])}
      />
      {anatomy ? (
        <div className="flex flex-wrap items-center gap-3">
          {anatomy.render()}
          <span className="text-sm text-muted-foreground">{parts.map(local).join(" · ")}</span>
        </div>
      ) : null}
    </DocSection>
  )
}

const CHECKED_BY: Record<string, string> = { manual: "A person", automated: "Automated", "automated-and-manual": "Automated and a person" }

/** Known accessibility issues the browser checks found in this component's examples, by cause (e2e/a11y.known.json). */
function knownIssues(slug: string): string[] {
  const k = known as { causes: Record<string, string>; violations: Record<string, string> }
  const causes = new Set(Object.entries(k.violations).filter(([v]) => v.startsWith(`${slug} `)).map(([, c]) => c))
  return [...causes].map((c) => k.causes[c]!).filter(Boolean)
}

export function AccessibilitySection({ component }: SectionProps) {
  const rules = (component.document.rules as Obj[] | undefined) ?? []
  const issues = knownIssues(slugOf(component.id))
  return (
    <DocSection id="accessibility" title="Accessibility" evidence={["generated", "browser"]} description="What this component does so everyone can use it. Its examples are checked automatically in browsers; the requirements a machine can't judge are checked by a person.">
      <Table
        head={["Requirement", "WCAG", "Checked by"]}
        rows={((component.document.accessibility ?? []) as Obj[]).map((a) => [a.requirement, (a.wcag ?? []).join(", ") || "—", CHECKED_BY[a.verification] ?? a.verification])}
      />
      {issues.length ? (
        <div className="flex flex-col gap-1 text-sm">
          <h3 className="font-medium">Known issues</h3>
          <ul className="flex list-disc flex-col gap-1 pl-5 text-muted-foreground">
            {issues.map((i) => (
              <li key={i}>{i}</li>
            ))}
          </ul>
        </div>
      ) : null}
      {rules.length ? (
        <ul className="flex list-disc flex-col gap-1 pl-5 text-sm text-muted-foreground">
          {rules.map((r) => (
            <li key={r.id}>{r.description ?? local(r.id)}</li>
          ))}
        </ul>
      ) : null}
    </DocSection>
  )
}

export function TokenBindingsSection({ component, dataset }: SectionProps) {
  const tokens = new Map(dataset.tokens.map((t) => [t.id, t]))
  // Contract part order (root first), then property, then precedence.
  const partOrder = ((component.document.parts ?? []) as Obj[]).map((p) => p.id as string)
  const key = (b: Obj) => [partOrder.indexOf(b.part), b.property, b.priority] as const
  const bindings = [...((component.document.tokenBindings ?? []) as Obj[])].sort((a, b) => {
    const [x, y] = [key(a), key(b)]
    return x[0] - y[0] || (x[1] < y[1] ? -1 : x[1] > y[1] ? 1 : x[2] - y[2])
  })
  const resolved = (id: string, mode: "light" | "dark") => {
    const v = tokens.get(id)?.resolved?.[mode]
    const css = colorCss(v)
    return (
      <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
        {css ? <span className="inline-block size-3 rounded-sm border" style={{ background: css }} /> : null}
        <span className="font-mono text-xs">{v ? valueText(v) : "—"}</span>
      </span>
    )
  }
  return (
    <DocSection id="token-bindings" title="Token bindings" evidence={["generated"]} description="Which token styles each part and property, when, and with what precedence (higher priority wins). Inherit means the property follows the surrounding context. Values are resolved in the canonical configuration.">
      <Table
        head={["Part · property", "When", "Priority", "Token", "Light", "Dark"]}
        rows={bindings.map((b) => [
          <span key="p" className="whitespace-nowrap">
            {local(b.part)} · {b.property}
          </span>,
          <span key="w" className="inline-block min-w-56 text-muted-foreground">
            {formatCondition(b.when)}
          </span>,
          b.priority,
          b.token ? <Code key="t">{b.token}</Code> : <Badge key="k" variant="secondary">{b.keyword}</Badge>,
          b.token ? resolved(b.token, "light") : "—",
          b.token ? resolved(b.token, "dark") : "—",
        ])}
      />
    </DocSection>
  )
}

/** The order of specification sections. */
export const SPECIFICATION_SECTIONS = [PropertiesSection, VariantsSection, StatesSection, AnatomySection, AccessibilitySection, TokenBindingsSection, PlatformMappingsSection, OverviewSection]
