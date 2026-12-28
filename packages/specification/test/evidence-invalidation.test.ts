import { appendFileSync, mkdirSync, readdirSync, symlinkSync, unlinkSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { afterAll, describe, expect, it } from "vitest"
import { keyOf } from "../src/evidence-cache.ts"
import { EVIDENCE_REGISTRY, parityManifests as manifestsByKind } from "../src/parity-evidence.ts"
import { editJson, mirror as createMirror, repo, removeLater } from "./support/mirror.ts"

// Invalidation of every registered component except Button (moved from evidence-cache.test.ts so
// that Vitest can schedule it beside the execution passes, R2). Each case edits its own private
// mirror; the shared baseline keys are computed once in this file (R1).
const root = fileURLToPath(new URL("..", import.meta.url))
const created: string[] = []
afterAll(() => {
  removeLater(created)
})
const mirror = () => createMirror(created)

describe("parity evidence cache: invalidation of every registered component except Button", () => {
  // Each case runs alone on a fresh mirror (a private copy of every input, mutated once), so the
  // key comparisons are separate sequential tests rather than one long one.
  const keys = (spec: string) => Object.fromEntries(Object.entries(manifestsByKind(spec)).map(([k, m]) => [k, keyOf(m)]))
  // The keys before any edit are the same for every case, so they are computed once, on an
  // untouched mirror of their own, by whichever test needs them first (no order dependency), and
  // frozen. Keys that depended on the mirror's location would differ from this baseline everywhere
  // and fail every case instead of passing.
  let baseline: Readonly<Record<string, string>> | undefined
  const baselineKeys = () => (baseline ??= Object.freeze(keys(mirror().spec)))
  const changes = (edit: (m: { spec: string; repo: string }) => void) => {
    const m = mirror()
    const before = baselineKeys()
    edit(m)
    const after = keys(m.spec)
    // An edit never adds or removes a manifest.
    expect(Object.keys(after).sort()).toEqual(Object.keys(before).sort())
    return Object.keys(before).filter((k) => before[k] !== after[k]).sort()
  }

  it("computes the shared baseline keys on an untouched mirror: every registered manifest, equal to the repository's own keys", () => {
    const b = baselineKeys()
    expect(Object.isFrozen(b)).toBe(true)
    expect(Object.keys(b).sort()).toEqual(EVIDENCE_REGISTRY.adapters.map((a) => a.kind).sort())
    expect(b).toEqual(keys(root))
  })
  const ui = (name: string) => (m: { repo: string }) => appendFileSync(join(m.repo, `apps/website/src/components/ui/${name}.tsx`), "\n")
  const snapshot = (name: string) => (m: { spec: string }) => appendFileSync(join(m.spec, `evidence/figma/components/${name}.snapshot.json`), "\n")
  // The mirror's website gets its own node_modules: every entry links to the installed one except
  // `name`, replaced by another version of it without dependencies.
  const installed = (name: string) => (m: { repo: string }) => {
    const real = join(repo, "apps/website/node_modules")
    const modules = join(m.repo, "apps/website/node_modules")
    const link = (from: string, to: string, except: string) => {
      mkdirSync(to)
      for (const e of readdirSync(from)) if (e !== except) symlinkSync(join(from, e), join(to, e))
    }
    const [scope, pkg] = name.startsWith("@") ? name.split("/") as [string, string] : [undefined, name]
    unlinkSync(modules)
    link(real, modules, scope ?? pkg)
    if (scope) link(join(real, scope), join(modules, scope), pkg)
    mkdirSync(join(modules, scope ?? "", pkg))
    writeFileSync(join(modules, scope ?? "", pkg, "package.json"), JSON.stringify({ name, version: "0.0.0-test" }))
  }
  const allCode = EVIDENCE_REGISTRY.adapters.filter((a) => a.platform === "code").map((a) => a.kind).sort()
  it.each<[string, (m: { spec: string; repo: string }) => void, string[], ((k: string) => boolean)?]>([
    // Field, Button Group and Sidebar render the Separator component.
    ["separator.tsx", ui("separator"), ["button-group-code-parity-core", "field-code-parity-core", "separator-code-parity-core", "sidebar-code-parity-core"]],
    ["the Badge snapshot", snapshot("badge"), ["badge-figma-parity"]],
    ["the Label contract", (m) => editJson(join(m.spec, "contracts/components/label.json"), (d) => (d.tokenBindings[0].priority += 1)), ["label-code-parity-core", "label-figma-parity"]],
    // Toggle Group's code evidence also reads toggle.tsx (toggleVariants).
    ["toggle.tsx", ui("toggle"), ["toggle-code-parity-core", "toggle-group-code-parity-core"]],
    // Composed children: Field's scenarios read the controls; Input Group renders Input, Textarea and Button; Button Group, Button.
    ["checkbox.tsx", ui("checkbox"), ["checkbox-code-parity-core", "field-code-parity-core"]],
    ["input.tsx", ui("input"), ["combobox-code-parity-core", "command-code-parity-core", "input-code-parity-core", "input-group-code-parity-core", "questionnaire-code-parity-core", "sidebar-code-parity-core"]],
    // Pagination, Calendar, Carousel, Dialog, Alert Dialog, Sheet, Toast (its action and close), Attachment (its action) and Code Block (its copy button) render the Button component too, Questionnaire styles its actions with buttonVariants, Message Scroller's buttons render Button, and Sidebar's trigger renders Button.
    ["button.tsx", ui("button"), ["alert-dialog-code-parity-core", "attachment-code-parity-core", "button-group-code-parity-core", "calendar-code-parity-core", "carousel-code-parity-core", "code-block-code-parity-core", "combobox-code-parity-core", "command-code-parity-core", "dialog-code-parity-core", "input-group-code-parity-core", "message-scroller-code-parity-core", "pagination-code-parity-core", "questionnaire-code-parity-core", "sheet-code-parity-core", "sidebar-code-parity-core", "toast-code-parity-core"], (k) => !k.startsWith("button-") || k.startsWith("button-group")],
    ["input-otp.tsx", ui("input-otp"), ["input-otp-code-parity-core"]],
    ["the InputOTP snapshot", snapshot("inputotp"), ["input-otp-figma-parity"]],
    ["accordion.tsx", ui("accordion"), ["accordion-code-parity-core"]],
    ["the TabsTrigger snapshot", snapshot("tabstrigger"), ["tabs-figma-parity"]],
    ["calendar.tsx", ui("calendar"), ["calendar-code-parity-core"]],
    ["the CalendarDayButton snapshot", snapshot("calendardaybutton"), ["calendar-figma-parity"]],
    ["resizable.tsx", ui("resizable"), ["resizable-code-parity-core"]],
    ["the ResizableHandle snapshot", snapshot("resizablehandle"), ["resizable-figma-parity"]],
    ["carousel.tsx", ui("carousel"), ["carousel-code-parity-core"]],
    ["the CarouselPrevious snapshot", snapshot("carouselprevious"), ["carousel-figma-parity"]],
    // Tooltip reads the Kbd it may hold.
    ["kbd.tsx", ui("kbd"), ["kbd-code-parity-core", "tooltip-code-parity-core"]],
    ["popover.tsx", ui("popover"), ["popover-code-parity-core"]],
    ["the HoverCardContent snapshot", snapshot("hovercardcontent"), ["hover-card-figma-parity"]],
    ["drawer.tsx", ui("drawer"), ["drawer-code-parity-core"]],
    ["sheet.tsx", ui("sheet"), ["sheet-code-parity-core", "sidebar-code-parity-core"]],
    ["the AlertDialogMedia snapshot", snapshot("alertdialogmedia"), ["alert-dialog-figma-parity"]],
    // Dropdown Menu and Context Menu are independent wrappers: each reads only its own file and sets.
    // Menubar renders the Dropdown Menu parts (its classes merged in).
    ["dropdown-menu.tsx", ui("dropdown-menu"), ["dropdown-menu-code-parity-core", "menubar-code-parity-core"]],
    ["menubar.tsx", ui("menubar"), ["menubar-code-parity-core"]],
    ["the MenubarTrigger snapshot", snapshot("menubartrigger"), ["menubar-figma-parity"]],
    ["context-menu.tsx", ui("context-menu"), ["context-menu-code-parity-core"]],
    ["the ContextMenuSubTrigger snapshot", snapshot("contextmenusubtrigger"), ["context-menu-figma-parity"]],
    // Select's Field context scenario reads field.tsx.
    ["field.tsx", ui("field"), ["field-code-parity-core", "select-code-parity-core"]],
    ["select.tsx", ui("select"), ["select-code-parity-core"]],
    ["the SelectItem snapshot", snapshot("selectitem"), ["select-figma-parity"]],
    // Combobox renders Input Group (with Input and Button) and Button.
    ["input-group.tsx", ui("input-group"), ["combobox-code-parity-core", "command-code-parity-core", "input-group-code-parity-core"]],
    ["combobox.tsx", ui("combobox"), ["combobox-code-parity-core"]],
    ["the ComboboxItem snapshot", snapshot("comboboxitem"), ["combobox-figma-parity"]],
    // Command renders Dialog and Input Group (with Input and Button).
    ["dialog.tsx", ui("dialog"), ["command-code-parity-core", "dialog-code-parity-core"]],
    ["command.tsx", ui("command"), ["command-code-parity-core"]],
    ["the CommandItem snapshot", snapshot("commanditem"), ["command-figma-parity"]],
    ["navigation-menu.tsx", ui("navigation-menu"), ["navigation-menu-code-parity-core"]],
    ["the NavigationMenuTrigger snapshot", snapshot("navigationmenutrigger"), ["navigation-menu-figma-parity"]],
    ["toast.tsx", ui("toast"), ["toast-code-parity-core"]],
    ["the ToastContent snapshot", snapshot("toastcontent"), ["toast-figma-parity"]],
    // Sonner and Toast are independent implementations; Sonner has code evidence only (DSC-001).
    ["sonner.tsx", ui("sonner"), ["sonner-code-parity-core"]],
    ["message.tsx", ui("message"), ["message-code-parity-core", "message-scroller-code-parity-core"]],
    ["the MessageContent snapshot", snapshot("messagecontent"), ["message-figma-parity"]],
    // Message's composition scenario reads the ghost Bubble: bubble.tsx is in both cache keys. Message
    // Scroller's representative transcript holds Message and Bubble (both in its key).
    ["bubble.tsx", ui("bubble"), ["bubble-code-parity-core", "message-code-parity-core", "message-scroller-code-parity-core"]],
    ["the Bubble snapshot", snapshot("bubble"), ["bubble-figma-parity"]],
    ["marker.tsx", ui("marker"), ["marker-code-parity-core"]],
    ["the MarkerIcon snapshot", snapshot("markericon"), ["marker-figma-parity"]],
    ["attachment.tsx", ui("attachment"), ["attachment-code-parity-core"]],
    ["the AttachmentMedia snapshot", snapshot("attachmentmedia"), ["attachment-figma-parity"]],
    ["trace.tsx", ui("trace"), ["trace-code-parity-core"]],
    // Trace's collapsible renders the Collapsible component.
    ["collapsible.tsx", ui("collapsible"), ["collapsible-code-parity-core", "trace-code-parity-core"]],
    ["the TraceLine snapshot", snapshot("traceline"), ["trace-figma-parity"]],
    ["code-block.tsx", ui("code-block"), ["code-block-code-parity-core"]],
    // Code Block's token spans are the highlighter's (lib/highlighter.tsx): in its key only.
    ["lib/highlighter.tsx", (m) => appendFileSync(join(m.repo, "apps/website/src/lib/highlighter.tsx"), "\n"), ["code-block-code-parity-core"]],
    ["the CodeBlockLine snapshot", snapshot("codeblockline"), ["code-block-figma-parity"]],
    ["questionnaire.tsx", ui("questionnaire"), ["questionnaire-code-parity-core"]],
    ["the QuestionnaireChoice snapshot", snapshot("questionnairechoice"), ["questionnaire-figma-parity"]],
    ["message-scroller.tsx", ui("message-scroller"), ["message-scroller-code-parity-core"]],
    ["the MessageScrollerButton snapshot", snapshot("messagescrollerbutton"), ["message-scroller-figma-parity"]],
    ["chart.tsx", ui("chart"), ["chart-code-parity-core"]],
    ["the ChartTooltipItem snapshot", snapshot("charttooltipitem"), ["chart-figma-parity"]],
    // Sidebar renders Button, Input, Separator and Skeleton, Sheet on mobile and Tooltip on a collapsed
    // menu button, and reads the use-mobile hook: each source is in its key.
    ["sidebar.tsx", ui("sidebar"), ["sidebar-code-parity-core"]],
    ["skeleton.tsx", ui("skeleton"), ["sidebar-code-parity-core", "skeleton-code-parity-core"]],
    ["tooltip.tsx", ui("tooltip"), ["sidebar-code-parity-core", "tooltip-code-parity-core"]],
    ["hooks/use-mobile.ts", (m) => appendFileSync(join(m.repo, "apps/website/src/hooks/use-mobile.ts"), "\n"), ["sidebar-code-parity-core"]],
    ["the SidebarMenuButton snapshot", snapshot("sidebarmenubutton"), ["sidebar-figma-parity"]],
    // Installed packages: a toolchain or platform root is in every code key; a component's own
    // package only in that component's.
    ["the installed tailwindcss version", installed("tailwindcss"), allCode],
    ["the installed @base-ui/react version", installed("@base-ui/react"), allCode],
    ["the installed input-otp version", installed("input-otp"), ["input-otp-code-parity-core"]],
    // Questionnaire and Message Scroller render the @shadcn/react primitives: its version is in their keys only.
    ["the installed @shadcn/react version", installed("@shadcn/react"), ["message-scroller-code-parity-core", "questionnaire-code-parity-core"]],
    // Chart renders recharts: its version is in Chart's key only.
    ["the installed recharts version", installed("recharts"), ["chart-code-parity-core"]],
  ])("invalidates only the evidence of the component whose inputs change: %s", (_, edit, expected, filter) => {
    const changed = changes(edit)
    expect(filter ? changed.filter(filter) : changed).toEqual(expected)
  })
})
