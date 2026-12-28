// Static parity evidence, built by the existing engines from the repository files, through the
// component–binding evidence registry (docs/specs/evidence-registry.md). Shared by the report
// scripts and the documentation generator, so both always see the same evidence. Button's React
// and Figma adapters are the registered evidence adapters.

import { readdirSync, readFileSync, realpathSync } from "node:fs"
import { join } from "node:path"
import { loadFigmaState, SNAPSHOT } from "./bootstrap.ts"
import { buildButtonParityCore, buttonParityImpact } from "./button-parity.ts"
import { loadButtonCode } from "./code/button-code.ts"
import { evidenceRegistry, registryManifests, registryProvider, type EvidenceAdapter, type EvidenceContext, type EvidenceRegistry, type ParityProviderOptions } from "./evidence/registry.ts"
import { sha256, type Manifest } from "./evidence-cache.ts"
import { BADGE_SOURCE, badgeCodeReport, badgeFigmaReport, loadBadgeCode } from "./components/badge.ts"
import { KBD_SOURCE, kbdCodeReport, kbdFigmaReport, loadKbdCode } from "./components/kbd.ts"
import { LABEL_SOURCE, labelCodeReport, labelFigmaReport, loadLabelCode } from "./components/label.ts"
import { SEPARATOR_SOURCE, loadSeparatorCode, separatorCodeReport, separatorFigmaReport } from "./components/separator.ts"
import { loadCodeInputs, loadComponentInputs, type ComponentInputs } from "./components/shared.ts"
import { ALERT_SOURCE, alertCodeReport, alertFigmaReport, loadAlertCode } from "./components/alert.ts"
import { ASPECT_RATIO_SOURCE, aspectRatioCodeReport, aspectRatioFigmaReport, loadAspectRatioCode } from "./components/aspect-ratio.ts"
import { EMPTY_SOURCE, emptyCodeReport, emptyFigmaReport, loadEmptyCode } from "./components/empty.ts"
import { ITEM_SOURCE, itemCodeReport, itemFigmaReport, loadItemCode } from "./components/item.ts"
import { CHECKBOX_SOURCE, checkboxCodeReport, checkboxFigmaReport, loadCheckboxCode } from "./components/checkbox.ts"
import { INPUT_SOURCE, inputCodeReport, inputFigmaReport, loadInputCode } from "./components/input.ts"
import { RADIO_GROUP_SOURCE, radioGroupCodeReport, radioGroupFigmaReport, loadRadioGroupCode } from "./components/radio-group.ts"
import { SWITCH_SOURCE, switchCodeReport, switchFigmaReport, loadSwitchCode } from "./components/switch.ts"
import { TEXTAREA_SOURCE, textareaCodeReport, textareaFigmaReport, loadTextareaCode } from "./components/textarea.ts"
import { loadProgressCode, PROGRESS_SOURCE, progressCodeReport, progressFigmaReport } from "./components/progress.ts"
import { loadSliderCode, SLIDER_SOURCE, sliderCodeReport, sliderFigmaReport } from "./components/slider.ts"
import { loadToggleGroupCode, TOGGLE_GROUP_SOURCE, toggleGroupCodeReport, toggleGroupFigmaReport } from "./components/toggle-group.ts"
import { loadToggleCode, TOGGLE_SOURCE, toggleCodeReport, toggleFigmaReport } from "./components/toggle.ts"
import { BUTTON_GROUP_SOURCE, BUTTON_GROUP_SOURCES, buttonGroupCodeReport, buttonGroupFigmaReport, loadButtonGroupCode } from "./components/button-group.ts"
import { FIELD_SOURCE, FIELD_SOURCES, fieldCodeReport, fieldFigmaReport, loadFieldCode } from "./components/field.ts"
import { INPUT_GROUP_SOURCE, INPUT_GROUP_SOURCES, inputGroupCodeReport, inputGroupFigmaReport, loadInputGroupCode } from "./components/input-group.ts"
import { loadNativeSelectCode, NATIVE_SELECT_SOURCE, nativeSelectCodeReport, nativeSelectFigmaReport } from "./components/native-select.ts"
import { COLLAPSIBLE_SOURCE, collapsibleCodeReport, collapsibleFigmaReport, loadCollapsibleCode } from "./components/collapsible.ts"
import { ACCORDION_SOURCE, accordionCodeReport, accordionFigmaReport, loadAccordionCode } from "./components/accordion.ts"
import { loadTabsCode, TABS_SOURCE, tabsCodeReport, tabsFigmaReport } from "./components/tabs.ts"
import { BREADCRUMB_SOURCE, breadcrumbCodeReport, breadcrumbFigmaReport, loadBreadcrumbCode } from "./components/breadcrumb.ts"
import { loadPaginationCode, PAGINATION_SOURCE, PAGINATION_SOURCES, paginationCodeReport, paginationFigmaReport } from "./components/pagination.ts"
import { loadTableCode, TABLE_SOURCE, tableCodeReport, tableFigmaReport } from "./components/table.ts"
import { loadScrollAreaCode, SCROLL_AREA_SOURCE, scrollAreaCodeReport, scrollAreaFigmaReport } from "./components/scroll-area.ts"
import { DIALOG_SOURCE, DIALOG_SOURCES, dialogCodeReport, dialogFigmaReport, loadDialogCode } from "./components/dialog.ts"
import { ALERT_DIALOG_SOURCE, ALERT_DIALOG_SOURCES, alertDialogCodeReport, alertDialogFigmaReport, loadAlertDialogCode } from "./components/alert-dialog.ts"
import { loadSheetCode, SHEET_SOURCE, SHEET_SOURCES, sheetCodeReport, sheetFigmaReport } from "./components/sheet.ts"
import { DRAWER_SOURCE, drawerCodeReport, drawerFigmaReport, loadDrawerCode } from "./components/drawer.ts"
import { CONTEXT_MENU_SOURCE, contextMenuCodeReport, loadContextMenuCode } from "./components/context-menu.ts"
import { DROPDOWN_MENU_SOURCE, dropdownMenuCodeReport, loadDropdownMenuCode } from "./components/dropdown-menu.ts"
import { menuFigmaReport } from "./components/menu.ts"
import { loadMenubarCode, MENUBAR_SOURCE, MENUBAR_SOURCES, menubarCodeReport, menubarFigmaReport } from "./components/menubar.ts"
import { loadSelectCode, SELECT_SOURCE, SELECT_SOURCES, selectCodeReport, selectFigmaReport } from "./components/select.ts"
import { COMBOBOX_SOURCE, COMBOBOX_SOURCES, comboboxCodeReport, comboboxFigmaReport, loadComboboxCode } from "./components/combobox.ts"
import { COMMAND_SOURCE, COMMAND_SOURCES, commandCodeReport, commandFigmaReport, loadCommandCode } from "./components/command.ts"
import { loadNavigationMenuCode, NAVIGATION_MENU_SOURCE, NAVIGATION_MENU_SOURCES, navigationMenuCodeReport, navigationMenuFigmaReport } from "./components/navigation-menu.ts"
import { loadToastCode, TOAST_SOURCE, TOAST_SOURCES, toastCodeReport, toastFigmaReport } from "./components/toast.ts"
import { loadSonnerCode, SONNER_PACKAGES, SONNER_SOURCE, SONNER_SOURCES, sonnerCodeReport } from "./components/sonner.ts"
import { loadMessageCode, MESSAGE_SOURCE, MESSAGE_SOURCES, messageCodeReport, messageFigmaReport } from "./components/message.ts"
import { BUBBLE_SOURCE, BUBBLE_SOURCES, bubbleCodeReport, bubbleFigmaReport, loadBubbleCode } from "./components/bubble.ts"
import { loadMarkerCode, MARKER_SOURCE, MARKER_SOURCES, markerCodeReport, markerFigmaReport } from "./components/marker.ts"
import { ATTACHMENT_SOURCE, ATTACHMENT_SOURCES, attachmentCodeReport, attachmentFigmaReport, loadAttachmentCode } from "./components/attachment.ts"
import { CODE_BLOCK_SOURCE, CODE_BLOCK_SOURCES, codeBlockCodeReport, codeBlockFigmaReport, loadCodeBlockCode } from "./components/code-block.ts"
import { CHART_PACKAGES, CHART_SOURCE, CHART_SOURCES, chartCodeReport, chartFigmaReport, loadChartCode } from "./components/chart.ts"
import { loadSidebarCode, SIDEBAR_SOURCE, SIDEBAR_SOURCES, sidebarCodeReport, sidebarFigmaReport } from "./components/sidebar.ts"
import { loadMessageScrollerCode, MESSAGE_SCROLLER_PACKAGES, MESSAGE_SCROLLER_SOURCE, MESSAGE_SCROLLER_SOURCES, messageScrollerCodeReport, messageScrollerFigmaReport } from "./components/message-scroller.ts"
import { loadQuestionnaireCode, QUESTIONNAIRE_PACKAGES, QUESTIONNAIRE_SOURCE, QUESTIONNAIRE_SOURCES, questionnaireCodeReport, questionnaireFigmaReport } from "./components/questionnaire.ts"
import { loadTraceCode, TRACE_SOURCE, TRACE_SOURCES, traceCodeReport, traceFigmaReport } from "./components/trace.ts"
import { loadTooltipCode, TOOLTIP_SOURCE, TOOLTIP_SOURCES, tooltipCodeReport, tooltipFigmaReport } from "./components/tooltip.ts"
import { loadPopoverCode, POPOVER_SOURCE, popoverCodeReport, popoverFigmaReport } from "./components/popover.ts"
import { HOVER_CARD_SOURCE, hoverCardCodeReport, hoverCardFigmaReport, loadHoverCardCode } from "./components/hover-card.ts"
import { CAROUSEL_PACKAGES, CAROUSEL_SOURCE, CAROUSEL_SOURCES, carouselCodeReport, carouselFigmaReport, loadCarouselCode } from "./components/carousel.ts"
import { loadResizableCode, RESIZABLE_PACKAGES, RESIZABLE_SOURCE, resizableCodeReport, resizableFigmaReport } from "./components/resizable.ts"
import { CALENDAR_PACKAGES, CALENDAR_SOURCE, CALENDAR_SOURCES, calendarCodeReport, calendarFigmaReport, loadCalendarCode } from "./components/calendar.ts"
import { INPUT_OTP_PACKAGES, INPUT_OTP_SOURCE, inputOtpCodeReport, inputOtpFigmaReport, loadInputOtpCode } from "./components/input-otp.ts"
import { AVATAR_SOURCE, avatarCodeReport, avatarFigmaReport, loadAvatarCode } from "./components/avatar.ts"
import { CARD_SOURCE, cardCodeReport, cardFigmaReport, loadCardCode } from "./components/card.ts"
import { snapshotFileName } from "./parity/figma/normalize.ts"
import { loadSkeletonCode, SKELETON_SOURCE, skeletonCodeReport, skeletonFigmaReport } from "./components/skeleton.ts"
import { loadSpinnerCode, SPINNER_SOURCE, spinnerCodeReport, spinnerFigmaReport } from "./components/spinner.ts"
import { buildFigmaButtonParity } from "./figma-button.ts"
import { OBSERVATION_SCOPE_VERSION } from "./parity/figma/scope.ts"

export { evidenceRegistry, registryProvider, tokenSetClosure, type EvidenceAdapter, type EvidenceContext, type EvidenceRegistry, type Pair, type ParityProviderOptions, type ParityTimings, type Platform } from "./evidence/registry.ts"

/** Figma parity report format: 2 adds the observation scope and anatomy resolution (docs/specs/migration-6b-0.md). */
export const FIGMA_REPORT_VERSION = 2
export const FIGMA_PARITY_SCOPE = "Static parity of the read-only Figma snapshot against the canonical contract. Not runtime, rendering or accessibility conformance."
export const FIGMA_PARITY_CATEGORIES = {
  "match-by-value": "Figma value equals the canonical value within tolerance",
  approximation: "Figma stores the channel-clipped value through an approved srgb-clip mapping",
  "approximation-pending": "As approximation, but a deviation on the chain is not yet approved",
  inheritance: "The contract inherits; Figma binds a contextual default",
  mismatch: "Unresolved difference beyond tolerance",
  "not-represented": "One side has no value for the property",
  unsupported: "Figma cannot express the capability",
}

/** The specification files both Button parity engines read. `root` is the specification package. */
export function loadButtonInputs(root: string) {
  const json = (p: string) => JSON.parse(readFileSync(join(root, p), "utf8"))
  return {
    configuration: json("contracts/configurations/shadgentic.json"),
    tokenSets: readdirSync(join(root, "contracts/tokens")).sort().map((f) => json(`contracts/tokens/${f}`)),
    button: json("contracts/components/button.json"),
    codeBinding: json("bindings/code/website.json"),
    figmaBinding: json("bindings/figma/shadgentic-library.json"),
    // The recorded Figma state: the capture with the values and variables agreed since.
    variables: loadFigmaState(root),
    component: json("evidence/figma/components/button.snapshot.json"),
    componentDigest: sha256(readFileSync(join(root, "evidence/figma/components/button.snapshot.json"))),
  }
}

export interface ParityEvidence {
  component: string
  binding: string
  report: Record<string, unknown>
}

/** Packages the code engine loads from the website (Tailwind compilation, class merging, imported CSS). */
const TOOLCHAIN_ROOTS = ["tailwindcss", "tw-animate-css", "shadcn", "class-variance-authority", "cn"]
/**
 * Runtime platform of the implementation. The static engine does not execute it, but the evidence
 * describes code rendered by these exact versions (DSC-006: upstream declares @base-ui/react 1.6.0).
 */
const PLATFORM_ROOTS = ["@base-ui/react", "react", "react-dom"]

/** Exact installed versions of the implementation's runtime platform (recorded technical evidence). */
export const platformVersions = (site: string) => toolchainVersions(site, PLATFORM_ROOTS)

/** Exact installed versions of the toolchain (or other root) packages and their runtime dependencies, as the website resolves them. */
export function toolchainVersions(site: string, roots: readonly string[] = TOOLCHAIN_ROOTS): Record<string, string> {
  const out: Record<string, string> = {}
  const visit = (name: string, from: string) => {
    const dir = join(from, name)
    let real: string
    try {
      real = realpathSync(dir)
    } catch {
      out[name] = "unresolved"
      return
    }
    const pkg = JSON.parse(readFileSync(join(real, "package.json"), "utf8")) as { version: string; dependencies?: Record<string, string> }
    const id = `${name}@${pkg.version}`
    if (out[id]) return
    out[id] = pkg.version
    // pnpm places a package's dependencies next to it.
    const siblings = name.startsWith("@") ? join(real, "../..") : join(real, "..")
    for (const dep of Object.keys(pkg.dependencies ?? {}).sort()) visit(dep, siblings)
  }
  for (const r of roots) visit(r, join(site, "node_modules"))
  return Object.fromEntries(Object.entries(out).sort(([a], [b]) => (a < b ? -1 : 1)))
}

/**
 * The website's toolchain and platform versions for a code key, walked once per provider (one
 * invocation): every code adapter's key reads the same installed packages.
 */
const websiteToolchain = (ctx: EvidenceContext) => ctx.once("toolchain", () => Object.freeze(toolchainVersions(join(ctx.repo, "apps/website"))))
const websitePlatform = (ctx: EvidenceContext, packages: readonly string[] = []) =>
  ctx.once(`platform:${packages.join(",")}`, () => Object.freeze(toolchainVersions(join(ctx.repo, "apps/website"), [...PLATFORM_ROOTS, ...packages])))

// ---------------------------------------------------------------------------------------------
// Button adapters. Both share one lazily loaded set of inputs per provider.

const BUTTON = { component: "contracts/components/button.json", code: "bindings/code/website.json", figma: "bindings/figma/shadgentic-library.json" }
const buttonInputs = (ctx: EvidenceContext) => ctx.once("button:inputs", () => loadButtonInputs(ctx.root))

function figmaReport(inputs: ReturnType<typeof loadButtonInputs>): Record<string, unknown> {
  return {
    reportVersion: FIGMA_REPORT_VERSION,
    scope: FIGMA_PARITY_SCOPE,
    categories: FIGMA_PARITY_CATEGORIES,
    snapshot: { capturedAt: inputs.component.capturedAt, ...inputs.component.completeness },
    ...buildFigmaButtonParity(inputs),
  }
}

/** Button against the website's React implementation: the code parity core, plus `impact` recomputed on every run. */
export const buttonCodeEvidence: EvidenceAdapter = {
  component: "sg.component.button",
  binding: "sg.binding.code.website",
  platform: "code",
  files: { component: BUTTON.component, binding: BUTTON.code },
  kind: "button-code-parity-core",
  key: (ctx, t) => ({
    tokenSets: ctx.tokenSetsKey(BUTTON.component, "token-set-closure", t),
    upstream: { button: ctx.file("apps/website/src/components/ui/button.tsx"), css: ctx.file("apps/website/src/app/globals.css") },
    toolchain: websiteToolchain(ctx),
    platform: websitePlatform(ctx),
  }),
  isPayload: (x): x is Record<string, unknown> => isCodeParityCore(x),
  evaluate: async (ctx) => buildButtonParityCore({ ...buttonInputs(ctx), code: await loadButtonCode(ctx.repo) }) as unknown as Record<string, unknown>,
  // Impact needs the documents only (never the Figma snapshot).
  live: (ctx) => ({
    impact: buttonParityImpact({ configuration: ctx.configuration, tokenSets: ctx.tokenSets, button: ctx.json(BUTTON.component), codeBinding: ctx.json(BUTTON.code), figmaBinding: ctx.json(BUTTON.figma) } as never),
  }),
}

/** Button against the read-only Figma library snapshot. Every token set is keyed: the component may bind any library variable. */
export const buttonFigmaEvidence: EvidenceAdapter = {
  component: "sg.component.button",
  binding: "sg.binding.figma.shadgentic-library",
  platform: "figma",
  files: { component: BUTTON.component, binding: BUTTON.figma },
  kind: "button-figma-parity",
  key: (ctx) => ({
    report: { reportVersion: FIGMA_REPORT_VERSION, scopeVersion: OBSERVATION_SCOPE_VERSION },
    tokenSets: ctx.tokenSetsKey(BUTTON.component, "all-token-sets"),
    snapshots: { variables: ctx.file(join("packages/specification", SNAPSHOT)), component: ctx.file("packages/specification/evidence/figma/components/button.snapshot.json") },
  }),
  isPayload: (x): x is Record<string, unknown> => isFigmaParity(x),
  evaluate: (ctx) => figmaReport(buttonInputs(ctx)),
}

// ---------------------------------------------------------------------------------------------
// Step 6b components: one code and one Figma adapter each, from the shared component plumbing.

interface ComponentEvidenceSpec {
  name: string
  source: string
  /** Further upstream files the code evaluation reads: every transitive implementation input (Toggle Group reads toggle.tsx; Field reads label, separator and the controls of its scenarios). */
  sources?: string[]
  /** Installed packages whose rendering the evaluation describes beyond the shared platform (Input OTP: input-otp); their exact versions join the key. */
  packages?: string[]
  loadCode: (repo: string) => Promise<any>
  codeReport: (input: ComponentInputs, code: any) => Record<string, unknown>
  /** Absent while the component's Figma sets are captured but not bound (code evidence only). */
  figmaReport?: (input: ComponentInputs) => Record<string, unknown>
}

/**
 * Cache key inputs: one component snapshot (the shape before 6b-3), or every set's in binding order.
 * The set names come from the shared Figma binding (parsed once per provider), not from loading
 * each component's inputs.
 */
function componentSnapshots(ctx: EvidenceContext, component: string) {
  const sets = ((ctx.json(BUTTON.figma).components ?? []) as Record<string, any>[]).filter((c) => c.use.contract === component).map((c) => c.set.name as string)
  const path = (set: string) => `packages/specification/evidence/figma/components/${snapshotFileName(set)}`
  // One set: the key shape before 6b-3 (the set's file is <component>.snapshot.json for every component before 6b-4).
  return sets.length === 1 ? { component: ctx.file(path(sets[0]!)) } : { components: sets.map((x) => ctx.file(path(x))) }
}

/** Payload summary: one snapshot's capture time and completeness, or each set's. */
function snapshotSummary(i: ComponentInputs) {
  if (i.sets.length === 1) return { capturedAt: i.snapshot.capturedAt, ...i.snapshot.completeness }
  return { sets: i.sets.map((x) => ({ set: x.entry.set.name, capturedAt: x.snapshot.capturedAt, ...x.snapshot.completeness })) }
}

function componentEvidence(spec: ComponentEvidenceSpec): EvidenceAdapter[] {
  const files = { component: `contracts/components/${spec.name}.json` }
  const inputs = (ctx: EvidenceContext) => ctx.once(`${spec.name}:inputs`, () => loadComponentInputs(ctx.root, spec.name, ctx.json))
  // Code evidence reads only the code inputs when no Figma set is bound (loadComponentInputs needs one).
  const codeInputs = (ctx: EvidenceContext) => (spec.figmaReport ? inputs(ctx) : ctx.once(`${spec.name}:code-inputs`, () => loadCodeInputs(ctx.root, spec.name, ctx.json)))
  const figmaReport = spec.figmaReport
  const component = `sg.component.${spec.name}`
  return [
    {
      component,
      binding: "sg.binding.code.website",
      platform: "code",
      files: { ...files, binding: BUTTON.code },
      kind: `${spec.name}-code-parity-core`,
      key: (ctx, t) => ({
        tokenSets: ctx.tokenSetsKey(files.component, "token-set-closure", t),
        upstream: { source: ctx.file(spec.source), ...(spec.sources ? { sources: spec.sources.map((f) => ctx.file(f)) } : {}), css: ctx.file("apps/website/src/app/globals.css") },
        toolchain: websiteToolchain(ctx),
        platform: websitePlatform(ctx, spec.packages),
      }),
      isPayload: (x): x is Record<string, unknown> => isCodeParityCore(x),
      evaluate: async (ctx) => spec.codeReport(codeInputs(ctx) as ComponentInputs, await spec.loadCode(ctx.repo)),
    },
    ...(figmaReport ? [{
      component,
      binding: "sg.binding.figma.shadgentic-library",
      platform: "figma",
      files: { ...files, binding: BUTTON.figma },
      kind: `${spec.name}-figma-parity`,
      key: (ctx) => ({
        report: { reportVersion: FIGMA_REPORT_VERSION, scopeVersion: OBSERVATION_SCOPE_VERSION },
        tokenSets: ctx.tokenSetsKey(files.component, "all-token-sets"),
        snapshots: { variables: ctx.file(join("packages/specification", SNAPSHOT)), ...componentSnapshots(ctx, component) },
      }),
      isPayload: (x): x is Record<string, unknown> => isFigmaParity(x),
      evaluate: (ctx) => {
        const i = inputs(ctx)
        return { reportVersion: FIGMA_REPORT_VERSION, scope: FIGMA_PARITY_SCOPE, categories: FIGMA_PARITY_CATEGORIES, snapshot: snapshotSummary(i), ...figmaReport(i) }
      },
    } satisfies EvidenceAdapter] : []),
  ]
}

export const COMPONENT_EVIDENCE = [
  ...componentEvidence({ name: "separator", source: SEPARATOR_SOURCE, loadCode: loadSeparatorCode, codeReport: separatorCodeReport, figmaReport: separatorFigmaReport }),
  ...componentEvidence({ name: "label", source: LABEL_SOURCE, loadCode: loadLabelCode, codeReport: labelCodeReport, figmaReport: labelFigmaReport }),
  ...componentEvidence({ name: "badge", source: BADGE_SOURCE, loadCode: loadBadgeCode, codeReport: badgeCodeReport, figmaReport: badgeFigmaReport }),
  ...componentEvidence({ name: "kbd", source: KBD_SOURCE, loadCode: loadKbdCode, codeReport: kbdCodeReport, figmaReport: kbdFigmaReport }),
  ...componentEvidence({ name: "skeleton", source: SKELETON_SOURCE, loadCode: loadSkeletonCode, codeReport: skeletonCodeReport, figmaReport: skeletonFigmaReport }),
  ...componentEvidence({ name: "spinner", source: SPINNER_SOURCE, loadCode: loadSpinnerCode, codeReport: spinnerCodeReport, figmaReport: spinnerFigmaReport }),
  ...componentEvidence({ name: "alert", source: ALERT_SOURCE, loadCode: loadAlertCode, codeReport: alertCodeReport, figmaReport: alertFigmaReport }),
  ...componentEvidence({ name: "card", source: CARD_SOURCE, loadCode: loadCardCode, codeReport: cardCodeReport, figmaReport: cardFigmaReport }),
  ...componentEvidence({ name: "avatar", source: AVATAR_SOURCE, loadCode: loadAvatarCode, codeReport: avatarCodeReport, figmaReport: avatarFigmaReport }),
  ...componentEvidence({ name: "aspect-ratio", source: ASPECT_RATIO_SOURCE, loadCode: loadAspectRatioCode, codeReport: aspectRatioCodeReport, figmaReport: aspectRatioFigmaReport }),
  ...componentEvidence({ name: "empty", source: EMPTY_SOURCE, loadCode: loadEmptyCode, codeReport: emptyCodeReport, figmaReport: emptyFigmaReport }),
  ...componentEvidence({ name: "item", source: ITEM_SOURCE, loadCode: loadItemCode, codeReport: itemCodeReport, figmaReport: itemFigmaReport }),
  ...componentEvidence({ name: "input", source: INPUT_SOURCE, loadCode: loadInputCode, codeReport: inputCodeReport, figmaReport: inputFigmaReport }),
  ...componentEvidence({ name: "textarea", source: TEXTAREA_SOURCE, loadCode: loadTextareaCode, codeReport: textareaCodeReport, figmaReport: textareaFigmaReport }),
  ...componentEvidence({ name: "checkbox", source: CHECKBOX_SOURCE, loadCode: loadCheckboxCode, codeReport: checkboxCodeReport, figmaReport: checkboxFigmaReport }),
  ...componentEvidence({ name: "switch", source: SWITCH_SOURCE, loadCode: loadSwitchCode, codeReport: switchCodeReport, figmaReport: switchFigmaReport }),
  ...componentEvidence({ name: "radio-group", source: RADIO_GROUP_SOURCE, loadCode: loadRadioGroupCode, codeReport: radioGroupCodeReport, figmaReport: radioGroupFigmaReport }),
  ...componentEvidence({ name: "slider", source: SLIDER_SOURCE, loadCode: loadSliderCode, codeReport: sliderCodeReport, figmaReport: sliderFigmaReport }),
  ...componentEvidence({ name: "progress", source: PROGRESS_SOURCE, loadCode: loadProgressCode, codeReport: progressCodeReport, figmaReport: progressFigmaReport }),
  ...componentEvidence({ name: "toggle", source: TOGGLE_SOURCE, loadCode: loadToggleCode, codeReport: toggleCodeReport, figmaReport: toggleFigmaReport }),
  ...componentEvidence({ name: "toggle-group", source: TOGGLE_GROUP_SOURCE, sources: [TOGGLE_SOURCE], loadCode: loadToggleGroupCode, codeReport: toggleGroupCodeReport, figmaReport: toggleGroupFigmaReport }),
  ...componentEvidence({ name: "field", source: FIELD_SOURCE, sources: FIELD_SOURCES, loadCode: loadFieldCode, codeReport: fieldCodeReport, figmaReport: fieldFigmaReport }),
  ...componentEvidence({ name: "input-group", source: INPUT_GROUP_SOURCE, sources: INPUT_GROUP_SOURCES, loadCode: loadInputGroupCode, codeReport: inputGroupCodeReport, figmaReport: inputGroupFigmaReport }),
  ...componentEvidence({ name: "button-group", source: BUTTON_GROUP_SOURCE, sources: BUTTON_GROUP_SOURCES, loadCode: loadButtonGroupCode, codeReport: buttonGroupCodeReport, figmaReport: buttonGroupFigmaReport }),
  ...componentEvidence({ name: "native-select", source: NATIVE_SELECT_SOURCE, loadCode: loadNativeSelectCode, codeReport: nativeSelectCodeReport, figmaReport: nativeSelectFigmaReport }),
  ...componentEvidence({ name: "input-otp", source: INPUT_OTP_SOURCE, packages: INPUT_OTP_PACKAGES, loadCode: loadInputOtpCode, codeReport: inputOtpCodeReport, figmaReport: inputOtpFigmaReport }),
  ...componentEvidence({ name: "collapsible", source: COLLAPSIBLE_SOURCE, loadCode: loadCollapsibleCode, codeReport: collapsibleCodeReport, figmaReport: collapsibleFigmaReport }),
  ...componentEvidence({ name: "accordion", source: ACCORDION_SOURCE, loadCode: loadAccordionCode, codeReport: accordionCodeReport, figmaReport: accordionFigmaReport }),
  ...componentEvidence({ name: "tabs", source: TABS_SOURCE, loadCode: loadTabsCode, codeReport: tabsCodeReport, figmaReport: tabsFigmaReport }),
  ...componentEvidence({ name: "breadcrumb", source: BREADCRUMB_SOURCE, loadCode: loadBreadcrumbCode, codeReport: breadcrumbCodeReport, figmaReport: breadcrumbFigmaReport }),
  ...componentEvidence({ name: "pagination", source: PAGINATION_SOURCE, sources: PAGINATION_SOURCES, loadCode: loadPaginationCode, codeReport: paginationCodeReport, figmaReport: paginationFigmaReport }),
  ...componentEvidence({ name: "table", source: TABLE_SOURCE, loadCode: loadTableCode, codeReport: tableCodeReport, figmaReport: tableFigmaReport }),
  ...componentEvidence({ name: "scroll-area", source: SCROLL_AREA_SOURCE, loadCode: loadScrollAreaCode, codeReport: scrollAreaCodeReport, figmaReport: scrollAreaFigmaReport }),
  ...componentEvidence({ name: "calendar", source: CALENDAR_SOURCE, sources: CALENDAR_SOURCES, packages: CALENDAR_PACKAGES, loadCode: loadCalendarCode, codeReport: calendarCodeReport, figmaReport: calendarFigmaReport }),
  ...componentEvidence({ name: "resizable", source: RESIZABLE_SOURCE, packages: RESIZABLE_PACKAGES, loadCode: loadResizableCode, codeReport: resizableCodeReport, figmaReport: resizableFigmaReport }),
  ...componentEvidence({ name: "carousel", source: CAROUSEL_SOURCE, sources: CAROUSEL_SOURCES, packages: CAROUSEL_PACKAGES, loadCode: loadCarouselCode, codeReport: carouselCodeReport, figmaReport: carouselFigmaReport }),
  ...componentEvidence({ name: "tooltip", source: TOOLTIP_SOURCE, sources: TOOLTIP_SOURCES, loadCode: loadTooltipCode, codeReport: tooltipCodeReport, figmaReport: tooltipFigmaReport }),
  ...componentEvidence({ name: "popover", source: POPOVER_SOURCE, loadCode: loadPopoverCode, codeReport: popoverCodeReport, figmaReport: popoverFigmaReport }),
  ...componentEvidence({ name: "hover-card", source: HOVER_CARD_SOURCE, loadCode: loadHoverCardCode, codeReport: hoverCardCodeReport, figmaReport: hoverCardFigmaReport }),
  ...componentEvidence({ name: "dialog", source: DIALOG_SOURCE, sources: DIALOG_SOURCES, loadCode: loadDialogCode, codeReport: dialogCodeReport, figmaReport: dialogFigmaReport }),
  ...componentEvidence({ name: "alert-dialog", source: ALERT_DIALOG_SOURCE, sources: ALERT_DIALOG_SOURCES, loadCode: loadAlertDialogCode, codeReport: alertDialogCodeReport, figmaReport: alertDialogFigmaReport }),
  ...componentEvidence({ name: "sheet", source: SHEET_SOURCE, sources: SHEET_SOURCES, loadCode: loadSheetCode, codeReport: sheetCodeReport, figmaReport: sheetFigmaReport }),
  ...componentEvidence({ name: "drawer", source: DRAWER_SOURCE, loadCode: loadDrawerCode, codeReport: drawerCodeReport, figmaReport: drawerFigmaReport }),
  ...componentEvidence({ name: "dropdown-menu", source: DROPDOWN_MENU_SOURCE, loadCode: loadDropdownMenuCode, codeReport: dropdownMenuCodeReport, figmaReport: menuFigmaReport }),
  ...componentEvidence({ name: "context-menu", source: CONTEXT_MENU_SOURCE, loadCode: loadContextMenuCode, codeReport: contextMenuCodeReport, figmaReport: menuFigmaReport }),
  ...componentEvidence({ name: "menubar", source: MENUBAR_SOURCE, sources: MENUBAR_SOURCES, loadCode: loadMenubarCode, codeReport: menubarCodeReport, figmaReport: menubarFigmaReport }),
  ...componentEvidence({ name: "select", source: SELECT_SOURCE, sources: SELECT_SOURCES, loadCode: loadSelectCode, codeReport: selectCodeReport, figmaReport: selectFigmaReport }),
  ...componentEvidence({ name: "combobox", source: COMBOBOX_SOURCE, sources: COMBOBOX_SOURCES, loadCode: loadComboboxCode, codeReport: comboboxCodeReport, figmaReport: comboboxFigmaReport }),
  ...componentEvidence({ name: "command", source: COMMAND_SOURCE, sources: COMMAND_SOURCES, loadCode: loadCommandCode, codeReport: commandCodeReport, figmaReport: commandFigmaReport }),
  ...componentEvidence({ name: "navigation-menu", source: NAVIGATION_MENU_SOURCE, sources: NAVIGATION_MENU_SOURCES, loadCode: loadNavigationMenuCode, codeReport: navigationMenuCodeReport, figmaReport: navigationMenuFigmaReport }),
  ...componentEvidence({ name: "toast", source: TOAST_SOURCE, sources: TOAST_SOURCES, loadCode: loadToastCode, codeReport: toastCodeReport, figmaReport: toastFigmaReport }),
  // Code evidence only: the Figma Toast page represents Toast, not Sonner (DSC-001).
  ...componentEvidence({ name: "sonner", source: SONNER_SOURCE, sources: SONNER_SOURCES, packages: SONNER_PACKAGES, loadCode: loadSonnerCode, codeReport: sonnerCodeReport }),
  // Message's composition scenario reads the ghost Bubble (bubble.tsx is in its cache key).
  ...componentEvidence({ name: "message", source: MESSAGE_SOURCE, sources: MESSAGE_SOURCES, loadCode: loadMessageCode, codeReport: messageCodeReport, figmaReport: messageFigmaReport }),
  ...componentEvidence({ name: "bubble", source: BUBBLE_SOURCE, sources: BUBBLE_SOURCES, loadCode: loadBubbleCode, codeReport: bubbleCodeReport, figmaReport: bubbleFigmaReport }),
  ...componentEvidence({ name: "marker", source: MARKER_SOURCE, sources: MARKER_SOURCES, loadCode: loadMarkerCode, codeReport: markerCodeReport, figmaReport: markerFigmaReport }),
  // Attachment's action renders Button; Trace's collapsible renders Collapsible (both in their cache keys).
  ...componentEvidence({ name: "attachment", source: ATTACHMENT_SOURCE, sources: ATTACHMENT_SOURCES, loadCode: loadAttachmentCode, codeReport: attachmentCodeReport, figmaReport: attachmentFigmaReport }),
  ...componentEvidence({ name: "trace", source: TRACE_SOURCE, sources: TRACE_SOURCES, loadCode: loadTraceCode, codeReport: traceCodeReport, figmaReport: traceFigmaReport }),
  ...componentEvidence({ name: "code-block", source: CODE_BLOCK_SOURCE, sources: CODE_BLOCK_SOURCES, loadCode: loadCodeBlockCode, codeReport: codeBlockCodeReport, figmaReport: codeBlockFigmaReport }),
  ...componentEvidence({ name: "questionnaire", source: QUESTIONNAIRE_SOURCE, sources: QUESTIONNAIRE_SOURCES, packages: QUESTIONNAIRE_PACKAGES, loadCode: loadQuestionnaireCode, codeReport: questionnaireCodeReport, figmaReport: questionnaireFigmaReport }),
  ...componentEvidence({ name: "message-scroller", source: MESSAGE_SCROLLER_SOURCE, sources: MESSAGE_SCROLLER_SOURCES, packages: MESSAGE_SCROLLER_PACKAGES, loadCode: loadMessageScrollerCode, codeReport: messageScrollerCodeReport, figmaReport: messageScrollerFigmaReport }),
  ...componentEvidence({ name: "chart", source: CHART_SOURCE, sources: CHART_SOURCES, packages: CHART_PACKAGES, loadCode: loadChartCode, codeReport: chartCodeReport, figmaReport: chartFigmaReport }),
  ...componentEvidence({ name: "sidebar", source: SIDEBAR_SOURCE, sources: SIDEBAR_SOURCES, loadCode: loadSidebarCode, codeReport: sidebarCodeReport, figmaReport: sidebarFigmaReport }),
]

/** Every registered evidence adapter. */
export const EVIDENCE_REGISTRY: EvidenceRegistry = evidenceRegistry([buttonCodeEvidence, buttonFigmaEvidence, ...COMPONENT_EVIDENCE])

/** Static parity on demand for every registered pair (structurally a docs `ParityProvider`). */
export const parityProvider = (root: string, options: ParityProviderOptions & { registry?: EvidenceRegistry } = {}) => registryProvider(root, options.registry ?? EVIDENCE_REGISTRY, options)

/** Every registered pair's report, keyed by the contract and binding it compares. */
export async function parityEvidence(root: string, options: ParityProviderOptions & { registry?: EvidenceRegistry } = {}): Promise<ParityEvidence[]> {
  const provider = parityProvider(root, options)
  await provider.prepare(provider.pairs)
  return provider.pairs.map((p) => ({ ...p, report: provider.evaluate(p.component, p.binding) }))
}

/** The key manifests of every registration, by kind. `root` is the specification package. */
export const parityManifests = (root: string, registry: EvidenceRegistry = EVIDENCE_REGISTRY): Record<string, Manifest> => registryManifests(root, registry)

const isRecord = (x: unknown): x is Record<string, unknown> => !!x && typeof x === "object" && !Array.isArray(x)
const counts = (x: unknown) => isRecord(x) && Object.values(x).every((v) => typeof v === "number")
const issuesValid = (x: unknown) =>
  Array.isArray(x) && x.every((i) => isRecord(i) && typeof i.part === "string" && typeof i.property === "string" && typeof i.value === "string" && typeof i.assignments === "number" && Array.isArray(i.examples))

/** Payload schema of a cached code parity core. */
export function isCodeParityCore(x: unknown): x is Record<string, unknown> {
  return (
    isRecord(x) && x.reportVersion === 1 && typeof x.scope === "string" && Array.isArray(x.assumptions) && isRecord(x.coverage) && counts(x.value) && counts(x.dependency) &&
    Array.isArray(x.unsupportedSelectors) && Array.isArray(x.unrepresentedClasses) && Array.isArray(x.deferred) && issuesValid(x.issues) && !("impact" in x)
  )
}

/** Payload schema of a cached Figma parity report. */
export function isFigmaParity(x: unknown): x is Record<string, unknown> {
  return (
    isRecord(x) && x.reportVersion === FIGMA_REPORT_VERSION && typeof x.scope === "string" && isRecord(x.categories) && isRecord(x.snapshot) && isRecord(x.observationScope) &&
    x.observationScope.scopeVersion === OBSERVATION_SCOPE_VERSION && isRecord(x.coverage) && counts(x.value) && counts(x.dependency) && isRecord(x.anatomy) && Array.isArray(x.anatomy.resolution) && issuesValid(x.issues)
  )
}
