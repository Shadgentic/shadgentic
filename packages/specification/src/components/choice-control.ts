// Shared adapter pieces of the Base UI choice controls (Checkbox, Switch, RadioGroupItem): their
// roots are spans, so state reaches styles through the attributes Base UI renders (data-checked
// or data-unchecked, data-indeterminate, data-disabled, aria-checked), never through :disabled.

import { readFileSync } from "node:fs"
import { join } from "node:path"
import type { CanonicalAssignment } from "../parity/enumeration.ts"

/** The state attributes Base UI renders for an assignment (checkbox mapping: indeterminate wins). */
export function choiceAttributes(a: CanonicalAssignment, options: { indeterminate?: boolean } = {}): Record<string, string> {
  const checked = a.variables.get("state:state.checked") === true
  const indeterminate = options.indeterminate === true && a.variables.get("prop:prop.indeterminate") === true
  const disabled = a.variables.get("prop:prop.disabled") === true
  return {
    ...(indeterminate ? { "data-indeterminate": "", "aria-checked": "mixed" } : checked ? { "data-checked": "", "aria-checked": "true" } : { "data-unchecked": "", "aria-checked": "false" }),
    ...(disabled ? { "data-disabled": "", "aria-disabled": "true" } : {}),
  }
}

/** The class list of one JSX element's className (string literal) or cn("…", className) call, by data-slot. */
export function slotClasses(repo: string, source: string, slot: string): string[] {
  const text = readFileSync(join(repo, source), "utf8")
  const at = text.indexOf(`data-slot="${slot}"`)
  if (at < 0) throw new Error(`${source}: no element with data-slot="${slot}".`)
  const m = /className=(?:\{cn\(\s*)?"([^"]+)"/.exec(text.slice(at))
  if (!m) throw new Error(`${source}: data-slot="${slot}" has no static class list.`)
  return m[1]!.split(/\s+/).filter(Boolean)
}
