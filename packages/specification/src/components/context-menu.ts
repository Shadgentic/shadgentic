// Context Menu parity adapters: the pinned upstream context-menu.tsx (Base UI ContextMenu: its own
// Root, Trigger and Positioner; Menu's Popup, Group, GroupLabel, items, indicators, Separator and
// submenu parts) over the shared menu tree (menu.ts). The trigger is the consumer's area
// (select-none); the menu opens at the pointer. ContextMenuSubContent renders ContextMenuContent
// with shadow-lg.

import type { CanonicalAssignment } from "../parity/enumeration.ts"
import { loadMenuCode, MENU_DEFERRED, MENU_FIXED_PARTS, MENU_NOTES, MENU_PROPERTIES, menuScenarios, menuShapeOf, menuTree, type MenuCode } from "./menu.ts"
import { codeParityReport, type ComponentInputs } from "./shared.ts"

export const CONTEXT_MENU_SOURCE = "apps/website/src/components/ui/context-menu.tsx"

export const loadContextMenuCode = (repo: string): Promise<MenuCode> =>
  loadMenuCode(repo, CONTEXT_MENU_SOURCE, "context-menu", (text) => {
    const sub = /data-slot="context-menu-sub-content"\s+className="([^"]+)"/.exec(text)?.[1]
    if (!sub) throw new Error(`${CONTEXT_MENU_SOURCE}: no sub-content class list.`)
    return sub.split(/\s+/)
  })

export function contextMenuCodeReport(input: Pick<ComponentInputs, "configuration" | "tokenSets" | "component" | "codeBinding">, code: MenuCode, options: { memoize?: boolean } = {}) {
  return codeParityReport(input, code, { properties: MENU_PROPERTIES, labels: { noParts: "content", noStates: "closed" }, classes: () => [], tree: (a: CanonicalAssignment) => menuTree(code, menuShapeOf(a)), expectedFlags: ["dark", "disabled"] }, {
    scope: "Static code parity (Tailwind compilation of the pinned upstream context-menu.tsx) of the menu popup, its label, item (default or destructive) with icon and shortcut, separator, checkbox and radio items with their indicators, the sub-trigger with its chevron and the submenu popup, as a composed tree that keeps both portal boundaries, over every requested side and alignment, item variant, open and closing, highlighted, disabled, checked and submenu-open combination, in both color modes and directions, at the canonical Menu (Default) and Menu Accent (Subtle) configuration. Invocation at the pointer, interaction, selection and positioning are Base UI runtime. Not accessibility conformance.",
    assumptions: ["Canonical configuration; 16 px root font size; Menu Default and Menu Accent Subtle (the only configuration the pinned code realizes, DSC-114).", "Base UI 1.9.0 ContextMenu and Menu attributes, identical in 1.6.0 (DSC-006, OI-011); the highlighted item holds focus (:focus).", "The resolved side and align equal the requested ones unless a scenario says otherwise; the anchor is the pointer."],
    deferred: [...MENU_DEFERRED, { context: "invocation", note: "The contextmenu event, long press on touch devices and pointer anchoring are Base UI runtime (Step 7)." }],
    notes: MENU_NOTES,
    expectedScope: { fixedContexts: [], assumedPresent: ["part.item-icon", "part.checkbox-indicator", "part.radio-indicator", "part.sub-chevron"] },
    representative: menuScenarios(code),
    fixedParts: MENU_FIXED_PARTS,
  }, options)
}
