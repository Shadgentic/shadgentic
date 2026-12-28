// Badge preview adapter: how to render the installed Badge for values the contract defines.
// Which variants, states and parts exist always comes from the contract.

import { ArrowRightIcon, CheckIcon } from "lucide-react"

import type { PreviewAdapter } from "@/components/docs/previews"
import { Badge } from "@/components/ui/badge"

export const badgePreview: PreviewAdapter = {
  component: "badge",
  matrix: {
    rows: "prop.variant",
    render: (v, parts = []) => (
      <Badge variant={v["prop.variant"] as never}>
        {parts.includes("part.icon-start") ? <CheckIcon data-icon="inline-start" /> : null}
        Badge
        {parts.includes("part.icon-end") ? <ArrowRightIcon data-icon="inline-end" /> : null}
      </Badge>
    ),
  },
  states: {
    across: "prop.variant",
    render: { "state.invalid": (v) => <Badge variant={v as never} aria-invalid>Invalid</Badge> },
  },
  anatomy: {
    parts: ["part.icon-start", "part.label", "part.icon-end"],
    render: () => (
      <Badge variant="outline">
        <CheckIcon data-icon="inline-start" />
        Label
        <ArrowRightIcon data-icon="inline-end" />
      </Badge>
    ),
  },
}
