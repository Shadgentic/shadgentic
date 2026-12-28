// Evidence labels (ADR S4-31, S5-1): every specification claim says what supports it, in plain words
// and without claiming more than was checked.

import { Badge } from "@/components/ui/badge"

export type EvidenceKind = "generated" | "static" | "deviation" | "live" | "browser"

const LABELS: Record<EvidenceKind, { label: string; description: string; variant: "secondary" | "outline" }> = {
  generated: { label: "From the specification", description: "Generated from the component's contract: the one definition Figma and code both follow.", variant: "secondary" },
  static: { label: "Checked in the code", description: "Compared with the code by reading it, without running it.", variant: "outline" },
  deviation: { label: "Documented difference", description: "A difference from the specification, reviewed and approved.", variant: "outline" },
  live: { label: "Live", description: "The installed component, rendered on this page: try it.", variant: "outline" },
  browser: { label: "Checked in browsers", description: "This page's examples get automated accessibility checks (axe, WCAG 2.1 A and AA) in light and dark mode.", variant: "outline" },
}

export function EvidenceBadge({ kind }: { kind: EvidenceKind }) {
  const l = LABELS[kind]
  return (
    <Badge variant={l.variant} title={l.description}>
      {l.label}
    </Badge>
  )
}

export function EvidenceLegend() {
  return (
    <dl className="grid gap-3 sm:grid-cols-2">
      {(Object.keys(LABELS) as EvidenceKind[]).map((k) => (
        <div key={k} className="flex flex-col gap-1">
          <dt>
            <EvidenceBadge kind={k} />
          </dt>
          <dd className="text-sm text-muted-foreground">{LABELS[k].description}</dd>
        </div>
      ))}
    </dl>
  )
}
