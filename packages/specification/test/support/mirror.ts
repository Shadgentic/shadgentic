// Test support for the evidence-cache tests: private mirrors of every input the parity engines and
// their keys read. Each test file passes its own list of created directories and removes them
// itself (removeLater), so no state is shared between files.

import { spawn } from "node:child_process"
import { cpSync, mkdtempSync, readFileSync, symlinkSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { fileURLToPath } from "node:url"

export const repo = join(fileURLToPath(new URL("../..", import.meta.url)), "../..")
export const temp = (name: string) => mkdtempSync(join(tmpdir(), `sg-${name}-`))

/**
 * Removes a file's temporary directories without making the test run wait: dozens of mirrors take
 * longer to delete than a hook may run on a busy CI runner. Unique temporary names, so nothing
 * depends on the deletion finishing.
 */
export function removeLater(dirs: readonly string[]): void {
  if (dirs.length) spawn("rm", ["-rf", ...dirs], { detached: true, stdio: "ignore" }).unref()
}

/** A private copy of every file the parity engines and their keys read; mutations stay here. */
export function mirror(created: string[]): { spec: string; repo: string } {
  const m = temp("mirror")
  created.push(m)
  const copy = (p: string) => cpSync(join(repo, p), join(m, p), { recursive: true })
  for (const p of ["packages/specification/contracts", "packages/specification/bindings", "packages/specification/evidence", "packages/specification/src", "packages/tokens/src", "packages/upstream/src", "packages/contracts/src", "packages/validation/src", "packages/contracts/vocabularies", "packages/contracts/schemas", "apps/website/src/components/ui/button.tsx", "apps/website/src/components/ui/separator.tsx", "apps/website/src/components/ui/label.tsx", "apps/website/src/components/ui/badge.tsx", "apps/website/src/components/ui/kbd.tsx", "apps/website/src/components/ui/skeleton.tsx", "apps/website/src/components/ui/spinner.tsx", "apps/website/src/components/ui/alert.tsx", "apps/website/src/components/ui/card.tsx", "apps/website/src/components/ui/avatar.tsx", "apps/website/src/components/ui/aspect-ratio.tsx", "apps/website/src/components/ui/empty.tsx", "apps/website/src/components/ui/item.tsx", "apps/website/src/components/ui/input.tsx", "apps/website/src/components/ui/textarea.tsx", "apps/website/src/components/ui/checkbox.tsx", "apps/website/src/components/ui/switch.tsx", "apps/website/src/components/ui/radio-group.tsx", "apps/website/src/components/ui/slider.tsx", "apps/website/src/components/ui/progress.tsx", "apps/website/src/components/ui/toggle.tsx", "apps/website/src/components/ui/toggle-group.tsx", "apps/website/src/components/ui/field.tsx", "apps/website/src/components/ui/input-group.tsx", "apps/website/src/components/ui/button-group.tsx", "apps/website/src/components/ui/native-select.tsx", "apps/website/src/components/ui/input-otp.tsx", "apps/website/src/components/ui/collapsible.tsx", "apps/website/src/components/ui/accordion.tsx", "apps/website/src/components/ui/tabs.tsx", "apps/website/src/components/ui/breadcrumb.tsx", "apps/website/src/components/ui/pagination.tsx", "apps/website/src/components/ui/table.tsx", "apps/website/src/components/ui/scroll-area.tsx", "apps/website/src/components/ui/calendar.tsx", "apps/website/src/components/ui/resizable.tsx", "apps/website/src/components/ui/carousel.tsx", "apps/website/src/components/ui/tooltip.tsx", "apps/website/src/components/ui/popover.tsx", "apps/website/src/components/ui/hover-card.tsx", "apps/website/src/components/ui/dialog.tsx", "apps/website/src/components/ui/alert-dialog.tsx", "apps/website/src/components/ui/sheet.tsx", "apps/website/src/components/ui/drawer.tsx", "apps/website/src/components/ui/dropdown-menu.tsx", "apps/website/src/components/ui/context-menu.tsx", "apps/website/src/components/ui/menubar.tsx", "apps/website/src/components/ui/select.tsx", "apps/website/src/components/ui/combobox.tsx", "apps/website/src/components/ui/command.tsx", "apps/website/src/components/ui/navigation-menu.tsx", "apps/website/src/components/ui/toast.tsx", "apps/website/src/components/ui/sonner.tsx", "apps/website/src/components/ui/message.tsx", "apps/website/src/components/ui/bubble.tsx", "apps/website/src/components/ui/marker.tsx", "apps/website/src/components/ui/attachment.tsx", "apps/website/src/components/ui/trace.tsx", "apps/website/src/components/ui/code-block.tsx", "apps/website/src/components/ui/questionnaire.tsx", "apps/website/src/components/ui/message-scroller.tsx", "apps/website/src/components/ui/chart.tsx", "apps/website/src/components/ui/sidebar.tsx", "apps/website/src/hooks/use-mobile.ts", "apps/website/src/lib/highlighter.tsx", "apps/website/src/app/globals.css"]) copy(p)
  symlinkSync(join(repo, "apps/website/node_modules"), join(m, "apps/website/node_modules"))
  return { spec: join(m, "packages/specification"), repo: m }
}

export const editJson = (path: string, change: (d: Record<string, any>) => void) => {
  const d = JSON.parse(readFileSync(path, "utf8"))
  change(d)
  writeFileSync(path, JSON.stringify(d, null, 2) + "\n")
}
