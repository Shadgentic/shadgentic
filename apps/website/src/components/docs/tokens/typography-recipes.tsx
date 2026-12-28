// Typography foundation recipes (Step 6h-3, docs/specs/typography-vocabulary.md §14): rendered from
// the generated dataset only. Each value is the token the recipe names and its resolved value, or
// the reason no token represents it. Server-rendered; no client code.

import { cssFontFamily, cssLetterSpacing } from "@shadgentic/explorer"

import { Badge } from "@/components/ui/badge"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import type { Obj, RecipeValue, TypographyFoundation } from "@/lib/docs/types"

const COLUMNS = ["font-family", "font-size", "line-height", "font-weight", "letter-spacing"] as const

function display(v: RecipeValue): string {
  const x = v.value as Obj | string | null | undefined
  if (typeof x === "string") return x
  if (!x) return v.figma
  if (x.type === "fontFamily") return cssFontFamily(x.fontFamily)
  if (x.type === "fontWeight") return String(x.fontWeight)
  if (x.type === "dimension") return v.property === "letter-spacing" ? cssLetterSpacing({ value: x.value, unit: x.unit }) : `${x.value}${x.unit}`
  return v.figma
}

function Value({ v }: { v: RecipeValue }) {
  return (
    <div className="flex flex-col gap-0.5" title={v.note}>
      <span className="font-mono text-xs">{display(v)}</span>
      {v.token ? <span className="font-mono text-[0.6875rem] text-muted-foreground">{v.token.replace(/^sg\.token\./, "")}</span> : null}
      {v.status === "matched" || v.status === "unrepresented" ? (
        <Badge variant={v.status === "matched" ? "secondary" : "outline"} className="w-fit">
          {v.status === "matched" ? "unbound in Figma, matched" : "no token"}
        </Badge>
      ) : null}
    </div>
  )
}

export function TypographyRecipes({ foundation }: { foundation: TypographyFoundation }) {
  return (
    <section aria-labelledby="typography-recipes" className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <h2 id="typography-recipes" className="text-2xl font-normal tracking-tight">
          Typography recipes
        </h2>
        <p className="max-w-232 text-muted-foreground">
          One recipe per Figma text style, derived from the captured styles through the Figma library binding and resolved by the token engine (canonical
          configuration, light mode).
        </p>
        <ul className="list-disc pl-5 text-sm text-muted-foreground">
          {foundation.notes.map((n) => (
            <li key={n}>{n}</li>
          ))}
        </ul>
      </div>
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Style</TableHead>
              {COLUMNS.map((c) => (
                <TableHead key={c}>{c}</TableHead>
              ))}
              <TableHead>Limits</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {foundation.recipes.map((r) => (
              <TableRow key={r.style} className="align-top">
                <TableCell className="font-medium">{r.style}</TableCell>
                {COLUMNS.map((c) => {
                  const v = r.values.find((x) => x.property === c)
                  return <TableCell key={c}>{v ? <Value v={v} /> : null}</TableCell>
                })}
                <TableCell className="text-xs text-muted-foreground">{r.limitations.join(" ")}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </section>
  )
}
