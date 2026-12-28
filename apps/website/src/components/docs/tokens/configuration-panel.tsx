"use client"

import { RotateCcwIcon } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import type { CombinationStatus, Explorer, Selection } from "@shadgentic/explorer"

import { Choice } from "./choice"

const STATUS_TEXT = {
  implementation: {
    supported: "Supported, by declared evidence: canonical static parity, or the code bindings' declared modes and platform.",
    "not-supported": "Not supported: a code binding declares a selected value not represented.",
    "not-established": "Not established: no declared evidence covers every changed value. Unknown, not absent.",
  },
  tokenPreview: {
    canonical: "The preview shows the canonical token values.",
    available: "The preview shows these token values through CSS variables. This is a token preview, not an implementation of the configuration.",
    partial: "Some changed values reach the preview through CSS variables; others do not.",
    unavailable: "No code-mapped CSS variable depends on the changed values; the preview cannot show them.",
  },
} as const

const LABEL = { supported: "Supported", "not-supported": "Not supported", "not-established": "Not established", canonical: "Canonical", available: "Available", partial: "Partial", unavailable: "Unavailable" } as const

/** Configuration controls generated from the dataset, with explicit status per dimension. */
export function ConfigurationPanel({ explorer, selection, onChange, onReset, status }: { explorer: Explorer; selection: Selection; onChange: (s: Selection) => void; onReset: () => void; status: CombinationStatus }) {
  const axes = explorer.axes.filter((a) => a.kind === "token-mode" || a.kind === "color-mode")
  return (
    <div className="flex flex-col gap-4 rounded-lg border p-4">
      <div className="flex flex-wrap items-end gap-3">
        {axes.map((a) => (
          <Choice
            key={a.id}
            label={a.title}
            value={selection[a.id] ?? explorer.canonical[a.id] ?? ""}
            options={a.values.map((v) => ({
              value: v.id,
              label: `${v.title}${v.id === explorer.canonical[a.id] ? " (canonical)" : ""}${v.disabled ? " · unconfigured" : ""}`,
              disabled: v.disabled,
            }))}
            onChange={(v) => onChange({ ...selection, [a.id]: v })}
          />
        ))}
        <Button variant="outline" onClick={onReset}>
          <RotateCcwIcon data-icon="inline-start" />
          Reset to canonical
        </Button>
      </div>
      <dl className="grid gap-3 text-sm md:grid-cols-2 xl:grid-cols-5">
        <div className="flex flex-col gap-1">
          <dt className="text-muted-foreground">Token resolution</dt>
          <dd>
            <Badge variant={status.resolution.status === "resolved" ? "secondary" : "destructive"}>
              {status.resolution.status === "resolved" ? `Resolved (${status.resolution.resolved})` : `${status.resolution.unresolved} unresolved`}
            </Badge>
          </dd>
        </div>
        <div className="flex flex-col gap-1">
          <dt className="text-muted-foreground">Implementation support</dt>
          <dd className="flex flex-col gap-1">
            <Badge variant="outline">{LABEL[status.implementation.status]}</Badge>
            <span className="text-xs text-muted-foreground">{STATUS_TEXT.implementation[status.implementation.status]}</span>
          </dd>
        </div>
        <div className="flex flex-col gap-1">
          <dt className="text-muted-foreground">Token preview</dt>
          <dd className="flex flex-col gap-1">
            <Badge variant="outline">{LABEL[status.tokenPreview.status]}</Badge>
            <span className="text-xs text-muted-foreground">{STATUS_TEXT.tokenPreview[status.tokenPreview.status]}</span>
          </dd>
        </div>
        <div className="flex flex-col gap-1">
          <dt className="text-muted-foreground">Static parity</dt>
          <dd className="flex flex-col gap-1">
            <Badge variant="outline">{status.staticParity.status === "none" ? "No evidence" : "Canonical configuration only"}</Badge>
            <span className="text-xs text-muted-foreground">{status.staticParity.basis}</span>
          </dd>
        </div>
        <div className="flex flex-col gap-1">
          <dt className="text-muted-foreground">Runtime verification</dt>
          <dd className="flex flex-col gap-1">
            <Badge variant="outline">Pending</Badge>
            <span className="text-xs text-muted-foreground">{status.runtime.basis}</span>
          </dd>
        </div>
      </dl>
      {status.resolution.diagnostics.length ? (
        <ul className="list-disc pl-5 text-sm text-destructive">
          {status.resolution.diagnostics.map((d, i) => (
            <li key={i}>
              {d.code} {d.message}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  )
}
