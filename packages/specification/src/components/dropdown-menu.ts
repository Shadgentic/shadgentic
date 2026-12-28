// Dropdown Menu parity adapters: the pinned upstream dropdown-menu.tsx (Base UI Menu: Root, Trigger,
// Portal, Positioner, Popup, Group, GroupLabel, Item, CheckboxItem, RadioGroup, RadioItem, their
// indicators, Separator, SubmenuRoot and SubmenuTrigger) over the shared menu tree (menu.ts).
// DropdownMenuSubContent renders DropdownMenuContent with its own classes.

import type { CanonicalAssignment } from "../parity/enumeration.ts"
import { loadMenuCode, MENU_DEFERRED, MENU_FIXED_PARTS, MENU_NOTES, MENU_PROPERTIES, menuScenarios, menuShapeOf, menuTree, type MenuCode } from "./menu.ts"
import { codeParityReport, slotLiterals, type ComponentInputs } from "./shared.ts"

export const DROPDOWN_MENU_SOURCE = "apps/website/src/components/ui/dropdown-menu.tsx"

export const loadDropdownMenuCode = (repo: string): Promise<MenuCode> => loadMenuCode(repo, DROPDOWN_MENU_SOURCE, "dropdown-menu", (text) => slotLiterals(text, DROPDOWN_MENU_SOURCE, "dropdown-menu-sub-content"))

export function dropdownMenuCodeReport(input: Pick<ComponentInputs, "configuration" | "tokenSets" | "component" | "codeBinding">, code: MenuCode, options: { memoize?: boolean } = {}) {
  return codeParityReport(input, code, { properties: MENU_PROPERTIES, labels: { noParts: "content", noStates: "closed" }, classes: () => [], tree: (a: CanonicalAssignment) => menuTree(code, menuShapeOf(a)), expectedFlags: ["dark", "disabled"] }, {
    scope: "Static code parity (Tailwind compilation of the pinned upstream dropdown-menu.tsx) of the menu popup, its label, item (default or destructive) with icon and shortcut, separator, checkbox and radio items with their indicators, the sub-trigger with its chevron and the submenu popup, as a composed tree that keeps both portal boundaries, over every requested side and alignment, item variant, open and closing, highlighted, disabled, checked and submenu-open combination, in both color modes and directions, at the canonical Menu (Default) and Menu Accent (Subtle) configuration. Interaction, selection and positioning are Base UI runtime. Not accessibility conformance.",
    assumptions: ["Canonical configuration; 16 px root font size; Menu Default and Menu Accent Subtle (the only configuration the pinned code realizes, DSC-114).", "Base UI 1.9.0 Menu attributes, identical in 1.6.0 (DSC-006, OI-011); the highlighted item holds focus (:focus).", "The resolved side and align equal the requested ones unless a scenario says otherwise."],
    deferred: MENU_DEFERRED,
    notes: MENU_NOTES,
    expectedScope: { fixedContexts: [], assumedPresent: ["part.item-icon", "part.sub-chevron"] },
    representative: menuScenarios(code),
    fixedParts: [...MENU_FIXED_PARTS, ...["part.checkbox-indicator", "part.radio-indicator"].map((id) => ({ id, reason: MENU_FIXED_PARTS[0]!.reason }))],
  }, options)
}
