// Button preview adapter: how to render the installed Button for values the contract defines.
// Which variants, sizes, states and parts exist always comes from the contract.

import { ArrowRightIcon, PlusIcon } from "lucide-react"

import type { PreviewAdapter } from "@/components/docs/previews"
import { Button } from "@/components/ui/button"

/** A live preview for one variant and size, with the optional icon parts asked for. */
function Preview({ variant, size, parts = [] }: { variant: string; size: string; parts?: readonly string[] }) {
  const iconOnly = size.startsWith("icon")
  return (
    <Button variant={variant as never} size={size as never} aria-label={iconOnly ? `${variant} ${size}` : undefined}>
      {iconOnly ? (
        <PlusIcon />
      ) : (
        <>
          {parts.includes("part.icon-start") ? <PlusIcon data-icon="inline-start" /> : null}
          Button
          {parts.includes("part.icon-end") ? <ArrowRightIcon data-icon="inline-end" /> : null}
        </>
      )}
    </Button>
  )
}

export const buttonPreview: PreviewAdapter = {
  component: "button",
  matrix: { rows: "prop.variant", columns: "prop.size", render: (v, parts) => <Preview variant={v["prop.variant"]!} size={v["prop.size"]!} parts={parts} /> },
  // Attribute-driven states can be shown statically; interaction states are only live.
  states: {
    across: "prop.variant",
    render: {
      "state.disabled": (v) => <Button variant={v as never} disabled>Disabled</Button>,
      "state.invalid": (v) => <Button variant={v as never} aria-invalid>Invalid</Button>,
      "state.expanded": (v) => <Button variant={v as never} aria-expanded>Expanded</Button>,
      "state.popup-trigger": (v) => <Button variant={v as never} aria-haspopup="menu">Opens a menu</Button>,
    },
  },
  anatomy: {
    parts: ["part.icon-start", "part.label", "part.icon-end"],
    render: () => (
      <Button variant="outline">
        <PlusIcon data-icon="inline-start" />
        Label
        <ArrowRightIcon data-icon="inline-end" />
      </Button>
    ),
  },
  sample: () => (
    <>
      <Button>Default</Button>
      <Button variant="secondary">Secondary</Button>
      <Button variant="outline">Outline</Button>
      <Button variant="ghost">Ghost</Button>
      <Button variant="destructive">Destructive</Button>
      <Button variant="link">Link</Button>
      <Button size="sm">
        <PlusIcon data-icon="inline-start" />
        Small
      </Button>
      <Button size="lg">
        Large
        <ArrowRightIcon data-icon="inline-end" />
      </Button>
      <Button size="icon" variant="outline" aria-label="Add">
        <PlusIcon />
      </Button>
    </>
  ),
}
