// Representative static markup of the installed composition components (server rendering, no
// interaction): the structure the composed trees of Steps 6c-3 to 6d-2 assume (Base UI 1.9.0). Markup evidence only: not rendered
// geometry, runtime behavior or accessibility conformance.

import type * as React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"
import { Button } from "@/components/ui/button"
import { ButtonGroup, ButtonGroupSeparator, ButtonGroupText } from "@/components/ui/button-group"
import { Checkbox } from "@/components/ui/checkbox"
import { Field, FieldError, FieldLabel } from "@/components/ui/field"
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "@/components/ui/input-group"
import { InputOTP, InputOTPGroup, InputOTPSeparator, InputOTPSlot } from "@/components/ui/input-otp"
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from "@/components/ui/breadcrumb"
import { Pagination, PaginationContent, PaginationItem, PaginationLink, PaginationPrevious } from "@/components/ui/pagination"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Table, TableBody, TableCell, TableRow } from "@/components/ui/table"
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { HoverCard, HoverCardContent, HoverCardTrigger } from "@/components/ui/hover-card"
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog"
import { AlertDialog, AlertDialogContent, AlertDialogTrigger } from "@/components/ui/alert-dialog"
import { ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuTrigger } from "@/components/ui/context-menu"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Menubar, MenubarContent, MenubarItem, MenubarMenu, MenubarTrigger } from "@/components/ui/menubar"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Sidebar, SidebarContent, SidebarGroup, SidebarInset, SidebarMenu, SidebarMenuAction, SidebarMenuBadge, SidebarMenuButton, SidebarMenuItem, SidebarMenuSub, SidebarMenuSubButton, SidebarMenuSubItem, SidebarProvider, SidebarRail, SidebarTrigger } from "@/components/ui/sidebar"
import { Bubble, BubbleContent, BubbleGroup, BubbleReactions } from "@/components/ui/bubble"
import { Attachment, AttachmentAction, AttachmentActions, AttachmentContent, AttachmentDescription, AttachmentMedia, AttachmentTitle, AttachmentTrigger } from "@/components/ui/attachment"
import { Trace, TraceCollapsible, TraceCollapsibleContent, TraceCollapsibleTrigger, TraceDescription, TraceIcon, TraceLine, TraceTitle } from "@/components/ui/trace"
import { Marker, MarkerContent, MarkerIcon } from "@/components/ui/marker"
import { Message, MessageAvatar, MessageContent, MessageFooter, MessageGroup, MessageHeader } from "@/components/ui/message"
import { NavigationMenu, NavigationMenuContent, NavigationMenuIndicator, NavigationMenuItem, NavigationMenuLink, NavigationMenuList, NavigationMenuTrigger, navigationMenuTriggerStyle } from "@/components/ui/navigation-menu"
import { Toaster as Sonner } from "@/components/ui/sonner"
import { Toast, ToastAction, ToastClose, ToastContent, ToastDescription, ToastProvider, ToastTitle, ToastViewport, Toaster } from "@/components/ui/toast"
import { Combobox, ComboboxChip, ComboboxChips, ComboboxChipsInput, ComboboxContent, ComboboxInput, ComboboxItem, ComboboxList, ComboboxValue } from "@/components/ui/combobox"
import ComboboxGroups from "@/examples/combobox/groups"
import ComboboxMultiple from "@/examples/combobox/multiple"
import CommandGroups from "@/examples/command/groups"
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet"
import { Drawer, DrawerContent, DrawerTrigger } from "@/components/ui/drawer"
import { CodeBlock, CodeBlockActions, CodeBlockContent, CodeBlockCopyButton, CodeBlockHeader, CodeBlockLine, CodeBlockTitle } from "@/components/ui/code-block"
import { MessageScroller, MessageScrollerButton, MessageScrollerContent, MessageScrollerItem, MessageScrollerProvider, MessageScrollerViewport } from "@/components/ui/message-scroller"
import { Bar, BarChart } from "recharts"
import { ChartContainer, ChartLegendContent, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart"
import { useHighlightedCode } from "@/hooks/use-highlighted-code"
import { loadHighlighter } from "@/lib/highlighter"
import {
  Questionnaire,
  QuestionnaireActions,
  QuestionnaireChoice,
  QuestionnaireChoices,
  QuestionnaireDescription,
  QuestionnaireError,
  QuestionnaireInput,
  QuestionnaireItem,
  QuestionnaireNext,
  QuestionnairePrevious,
  QuestionnaireProgress,
  QuestionnaireSkip,
  QuestionnaireSubmit,
  QuestionnaireTitle,
} from "@/components/ui/questionnaire"

const html = (el: React.ReactElement) => renderToStaticMarkup(el)
const count = (h: string, needle: string) => h.split(needle).length - 1

describe("Field", () => {
  it("renders a role=group with its orientation; FieldError renders nothing without content and deduplicates errors", () => {
    expect(html(<Field orientation="horizontal"><FieldLabel>Name</FieldLabel></Field>)).toMatch(/^<div role="group" data-slot="field" data-orientation="horizontal"/)
    expect(html(<FieldError />)).toBe("")
    expect(html(<FieldError errors={[{ message: "Required" }]} />)).toMatch(/<div role="alert" data-slot="field-error"[^>]*>Required<\/div>/)
    const list = html(<FieldError errors={[{ message: "A" }, { message: "A" }, { message: "B" }]} />)
    expect(count(list, "<li")).toBe(2)
  })

  it("Base UI Checkbox renders a hidden native input beside its span, disabled with it (read by group-has-disabled/field)", () => {
    const h = html(<Checkbox disabled />)
    const span = /<span[^>]*>/.exec(h)![0]
    expect([span.includes('data-slot="checkbox"'), span.includes("data-disabled")]).toEqual([true, true])
    const input = /<input[^>]*>/.exec(h)![0]
    expect([input.includes('type="checkbox"'), input.includes('aria-hidden="true"'), /\sdisabled(=""|\s|\/|>)/.test(input)]).toEqual([true, true, true])
  })
})

describe("Input Group", () => {
  it("renders a group whose control is the Input with data-slot=input-group-control, and buttons of type button", () => {
    const h = html(
      <InputGroup>
        <InputGroupInput aria-invalid />
        <InputGroupAddon align="inline-end"><InputGroupButton size="icon-xs">Go</InputGroupButton></InputGroupAddon>
      </InputGroup>,
    )
    expect(h).toMatch(/^<div data-slot="input-group" role="group"/)
    expect(h).toMatch(/<input[^>]*data-slot="input-group-control"[^>]*aria-invalid="true"|<input[^>]*aria-invalid="true"[^>]*data-slot="input-group-control"/)
    expect(h).toMatch(/data-align="inline-end"/)
    expect(h).toMatch(/<button[^>]*type="button"[^>]*data-size="icon-xs"|<button[^>]*data-size="icon-xs"[^>]*type="button"/)
  })
})

describe("Button Group", () => {
  it("renders a role=group with orientation; every child carries a data-slot (joined by position)", () => {
    const h = html(
      <ButtonGroup orientation="vertical">
        <Button>A</Button>
        <ButtonGroupText>T</ButtonGroupText>
        <ButtonGroupSeparator />
        <Button>B</Button>
      </ButtonGroup>,
    )
    expect(h).toMatch(/^<div role="group" data-slot="button-group" data-orientation="vertical"/)
    expect(count(h, 'data-slot="button"')).toBe(2)
    expect(h).toContain('data-slot="button-group-text"')
    expect(h).toMatch(/data-slot="button-group-separator"[^>]*data-orientation="vertical"|data-orientation="vertical"[^>]*data-slot="button-group-separator"/)
  })
})

describe("Native Select", () => {
  it("renders a wrapper with a native select, the decorative icon and native options", () => {
    const h = html(<NativeSelect size="sm" disabled><NativeSelectOption value="a">A</NativeSelectOption></NativeSelect>)
    expect(h).toMatch(/^<div[^>]*data-slot="native-select-wrapper"[^>]*data-size="sm"/)
    expect(h).toMatch(/<select[^>]*data-slot="native-select"[^>]*disabled/)
    expect(h).toMatch(/<option[^>]*data-slot="native-select-option"/)
    expect(h).toMatch(/<svg[^>]*aria-hidden="true"/)
  })
})

describe("Input OTP", () => {
  const otp = (props: { disabled?: boolean; defaultValue?: string } = {}) =>
    html(
      <InputOTP aria-label="Code" maxLength={6} {...(props.defaultValue ? { defaultValue: props.defaultValue } : { value: "12" })} disabled={props.disabled}>
        <InputOTPGroup>
          <InputOTPSlot index={0} />
          <InputOTPSlot index={1} />
          <InputOTPSlot index={2} />
        </InputOTPGroup>
        <InputOTPSeparator />
        <InputOTPGroup>
          <InputOTPSlot index={3} />
          <InputOTPSlot index={4} />
          <InputOTPSlot index={5} />
        </InputOTPGroup>
      </InputOTP>,
    )

  it("renders the consumer's composition, then the one native input last in the container", () => {
    const h = otp()
    expect(h).toMatch(/<div[^>]*data-input-otp-container[^>]*class="flex items-center gap-otp-gap has-disabled:opacity-50"/)
    expect(count(h, 'data-slot="input-otp-group"')).toBe(2)
    expect(count(h, 'data-slot="input-otp-slot"')).toBe(6)
    expect(h).toMatch(/role="separator"[^>]*>.*?<svg/)
    expect(count(h, "<input")).toBe(1)
    // The input wrapper is the container's last child: nothing follows the input but closing tags.
    expect(h).toMatch(/<input[^>]*><\/div><\/div>$/)
    const input = /<input[^>]*>/.exec(h)![0]
    for (const a of ['data-slot="input-otp"', 'autoComplete="one-time-code"', 'inputMode="numeric"', 'maxLength="6"', 'aria-label="Code"', 'value="12"']) expect(input).toContain(a)
  })

  it("server markup: characters fill their slots; no slot is active and no fake caret renders without focus", () => {
    const h = otp()
    expect(count(h, 'data-active="false"')).toBe(6)
    expect(h).not.toContain("animate-caret-blink")
    expect(h).toMatch(/data-slot="input-otp-slot"[^>]*>1<\/div>/)
    expect(h).toMatch(/data-slot="input-otp-slot"[^>]*>2<\/div>/)
  })

  it("disabled reaches the native input (the container dims through has-disabled)", () => {
    expect(/<input[^>]*>/.exec(otp({ disabled: true }))![0]).toContain("disabled")
  })

  it("defaultValue: input-otp passes its own value and the consumer's defaultValue to the input (React warns)", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {})
    const h = otp({ defaultValue: "12" })
    expect(/<input[^>]*>/.exec(h)![0]).toContain('value="12"')
    expect(error.mock.calls.some((c) => String(c[0]).includes("both value and defaultValue"))).toBe(true)
    error.mockRestore()
  })
})

describe("Collapsible (Base UI 1.9.0)", () => {
  const collapsible = (props: { open?: boolean; disabled?: boolean; keepMounted?: boolean }) =>
    html(
      <Collapsible defaultOpen={props.open} disabled={props.disabled}>
        <CollapsibleTrigger>T</CollapsibleTrigger>
        <CollapsibleContent keepMounted={props.keepMounted}>C</CollapsibleContent>
      </Collapsible>,
    )

  it("unmounts the closed panel unless keepMounted (then hidden); open sets aria-expanded, data-open and aria-controls", () => {
    expect(collapsible({})).not.toContain('data-slot="collapsible-content"')
    expect(collapsible({ keepMounted: true })).toMatch(/data-closed=""[^>]*hidden=""[^>]*data-slot="collapsible-content"/)
    const open = collapsible({ open: true })
    expect(open).toMatch(/<button[^>]*data-panel-open=""[^>]*aria-controls="[^"]+"[^>]*aria-expanded="true"/)
    expect(open).toMatch(/data-open=""[^>]*data-slot="collapsible-content"/)
  })

  it("a disabled trigger is natively disabled, without aria-disabled (DSC-006: 1.6.0 kept it focusable)", () => {
    const button = /<button[^>]*>/.exec(collapsible({ disabled: true }))![0]
    expect(button).toContain(' disabled=""')
    expect(button).not.toMatch(/ aria-disabled="/)
  })
})

describe("Accordion (Base UI 1.9.0)", () => {
  const h = html(
    <Accordion defaultValue={["a"]}>
      <AccordionItem value="a">
        <AccordionTrigger>A</AccordionTrigger>
        <AccordionContent>CA</AccordionContent>
      </AccordionItem>
      <AccordionItem value="b" disabled>
        <AccordionTrigger>B</AccordionTrigger>
        <AccordionContent>CB</AccordionContent>
      </AccordionItem>
    </Accordion>,
  )

  it("renders items with a heading, a trigger with both chevrons, and the open item's panel only", () => {
    expect(count(h, 'data-slot="accordion-item"')).toBe(2)
    expect(count(h, "<h3")).toBe(2)
    expect(count(h, 'data-slot="accordion-trigger-icon"')).toBe(4)
    expect(count(h, 'data-slot="accordion-content"')).toBe(1)
    expect(h).toMatch(/<button[^>]*data-panel-open=""[^>]*aria-expanded="true"[^>]*data-slot="accordion-trigger"/)
  })

  it("a disabled item's trigger is natively disabled, without aria-disabled: upstream's aria-disabled: styles do not apply", () => {
    const disabled = [...h.matchAll(/<button[^>]*>/g)].map((m) => m[0]).find((b) => b.includes("data-disabled"))!
    expect(disabled).toContain(' disabled=""')
    expect(disabled).not.toMatch(/ aria-disabled="/)
  })
})

describe("Tabs (Base UI 1.9.0)", () => {
  const tabs = (orientation?: "horizontal" | "vertical") =>
    html(
      <Tabs defaultValue="a" orientation={orientation}>
        <TabsList>
          <TabsTrigger value="a">A</TabsTrigger>
          <TabsTrigger value="b" disabled>
            B
          </TabsTrigger>
        </TabsList>
        <TabsContent value="a">PA</TabsContent>
        <TabsContent value="b">PB</TabsContent>
      </Tabs>,
    )

  it("marks the active tab (data-active, aria-selected) and mounts only its panel; a disabled tab keeps aria-disabled", () => {
    const h = tabs()
    expect(h).toMatch(/<button[^>]*data-active=""[^>]*role="tab"[^>]*aria-selected="true"/)
    expect(h).toMatch(/<button[^>]*data-disabled=""[^>]*aria-disabled="true"[^>]*role="tab"/)
    expect(count(h, 'role="tabpanel"')).toBe(1)
  })

  it("orientation reaches the root attribute but not Base UI: the list and tabs stay horizontal", () => {
    const h = tabs("vertical")
    expect(h).toMatch(/^<div data-orientation="vertical"[^>]*data-slot="tabs"/)
    expect(h).toMatch(/<div data-orientation="horizontal"[^>]*role="tablist"/)
  })
})

describe("Breadcrumb", () => {
  const h = html(
    <Breadcrumb>
      <BreadcrumbList>
        <BreadcrumbItem>
          <BreadcrumbLink href="/">Home</BreadcrumbLink>
        </BreadcrumbItem>
        <BreadcrumbSeparator />
        <BreadcrumbItem>
          <BreadcrumbPage>Page</BreadcrumbPage>
        </BreadcrumbItem>
      </BreadcrumbList>
    </Breadcrumb>,
  )

  it("renders a named nav and an ordered list; the link's data-slot comes from Base UI useRender", () => {
    expect(h).toMatch(/^<nav aria-label="breadcrumb" data-slot="breadcrumb"/)
    expect(h).toMatch(/<ol data-slot="breadcrumb-list"/)
    expect(h).toMatch(/<a data-slot="breadcrumb-link"[^>]*href="\/"/)
  })

  it("marks the current page (a span with role=link, aria-disabled and aria-current=page) and hides separators", () => {
    expect(h).toMatch(/<span data-slot="breadcrumb-page" role="link" aria-disabled="true" aria-current="page"/)
    expect(h).toMatch(/<li data-slot="breadcrumb-separator" role="presentation" aria-hidden="true"[^>]*><svg/)
  })
})

describe("Pagination", () => {
  const h = html(
    <Pagination>
      <PaginationContent>
        <PaginationItem>
          <PaginationPrevious href="#" />
        </PaginationItem>
        <PaginationItem>
          <PaginationLink href="#" isActive>
            2
          </PaginationLink>
        </PaginationItem>
      </PaginationContent>
    </Pagination>,
  )

  it("renders Button links as anchors with role=button; the current page has aria-current=page and data-active", () => {
    expect(h).toMatch(/^<nav role="navigation" aria-label="pagination" data-slot="pagination"/)
    expect(h).toMatch(/<a aria-current="page" data-slot="pagination-link" data-active="true" href="#" role="button"/)
    expect(h).toMatch(/<a data-slot="pagination-link" aria-label="Go to previous page" href="#" role="button"/)
  })
})

describe("Table", () => {
  it("renders native table elements inside a scroll container; a selected row is the consumer's data-state", () => {
    const h = html(
      <Table>
        <TableBody>
          <TableRow data-state="selected">
            <TableCell>1</TableCell>
          </TableRow>
        </TableBody>
      </Table>,
    )
    expect(h).toMatch(/^<div data-slot="table-container"[^>]*><table data-slot="table"[^>]*><tbody data-slot="table-body"[^>]*><tr data-slot="table-row"[^>]*data-state="selected"><td data-slot="table-cell"/)
  })
})

describe("Scroll Area (Base UI 1.9.0)", () => {
  it("renders the root and the viewport; scrollbars are mounted only once overflow is measured (none in server markup)", () => {
    const h = html(
      <ScrollArea>
        <div>x</div>
      </ScrollArea>,
    )
    expect(h).toContain('data-slot="scroll-area"')
    expect(h).toContain('data-slot="scroll-area-viewport"')
    expect(h).not.toContain('data-slot="scroll-area-scrollbar"')
  })
})

describe("Overlays: Tooltip, Popover and Hover Card (Base UI 1.9.0, server rendering)", () => {
  // Server markup holds only the triggers: the content is rendered through a Portal after mount,
  // so the popup is never a server-rendered descendant of its trigger. Open state, placement and
  // the popup's attributes are runtime (Step 7).
  it("renders each trigger with its slot and no popup, even when open by default", () => {
    const tip = html(<TooltipProvider><Tooltip defaultOpen><TooltipTrigger>Save</TooltipTrigger><TooltipContent>Save the file</TooltipContent></Tooltip></TooltipProvider>)
    expect(tip).toMatch(/^<button type="button"[^>]*data-slot="tooltip-trigger"[^>]*>Save<\/button>$/)
    expect(tip).not.toContain("tooltip-content")
    const pop = html(<Popover defaultOpen><PopoverTrigger>Open</PopoverTrigger><PopoverContent>Body</PopoverContent></Popover>)
    expect(pop).toMatch(/aria-haspopup="dialog"/)
    expect(pop).toMatch(/aria-expanded="false"/)
    expect(pop).not.toContain("popover-content")
    const card = html(<HoverCard defaultOpen><HoverCardTrigger href="/docs">Docs</HoverCardTrigger><HoverCardContent>Preview</HoverCardContent></HoverCard>)
    expect(card).toMatch(/^<a [^>]*data-slot="hover-card-trigger"[^>]*href="\/docs">Docs<\/a>$/)
    expect(card).not.toContain("hover-card-content")
  })
})

describe("Modals: Dialog, Alert Dialog, Sheet and Drawer (Base UI 1.9.0, server rendering)", () => {
  // Server markup holds only the triggers: backdrop and popup are rendered through a Portal after
  // mount. Modal behavior, focus and dismissal are runtime (Step 7).
  it("renders each trigger with its slot and no backdrop or popup, even when open by default", () => {
    const cases: [string, string][] = [
      [html(<Dialog defaultOpen><DialogTrigger>Open</DialogTrigger><DialogContent>Body</DialogContent></Dialog>), "dialog"],
      [html(<AlertDialog defaultOpen><AlertDialogTrigger>Delete</AlertDialogTrigger><AlertDialogContent>Body</AlertDialogContent></AlertDialog>), "alert-dialog"],
      [html(<Sheet defaultOpen><SheetTrigger>Menu</SheetTrigger><SheetContent>Body</SheetContent></Sheet>), "sheet"],
      [html(<Drawer defaultOpen><DrawerTrigger>Filters</DrawerTrigger><DrawerContent>Body</DrawerContent></Drawer>), "drawer"],
    ]
    for (const [markup, slot] of cases) {
      expect(markup, slot).toMatch(new RegExp(`^<button [^>]*data-slot="${slot}-trigger"[^>]*>[A-Za-z]+</button>$`))
      expect(markup, slot).not.toMatch(/data-slot="[a-z-]+-(content|overlay|popup)"/)
    }
  })
})

describe("Menus: Dropdown Menu and Context Menu (Base UI 1.9.0, server rendering)", () => {
  // Server markup holds only the triggers: positioner and popup are rendered through a Portal after
  // mount. Highlighting, selection, submenus and dismissal are runtime (Step 7).
  it("renders Dropdown Menu's trigger as a menu button and Context Menu's as the consumer's area, without a popup", () => {
    const dropdown = html(<DropdownMenu defaultOpen><DropdownMenuTrigger>Open</DropdownMenuTrigger><DropdownMenuContent><DropdownMenuItem>Item</DropdownMenuItem></DropdownMenuContent></DropdownMenu>)
    expect(dropdown).toMatch(/^<button [^>]*data-slot="dropdown-menu-trigger"[^>]*>Open<\/button>$/)
    expect(dropdown).toMatch(/aria-haspopup="menu"/)
    const context = html(<ContextMenu><ContextMenuTrigger>Area</ContextMenuTrigger><ContextMenuContent><ContextMenuItem>Item</ContextMenuItem></ContextMenuContent></ContextMenu>)
    expect(context).toMatch(/^<div [^>]*data-slot="context-menu-trigger"[^>]*>Area<\/div>$/)
    expect(context).toMatch(/class="select-none"/)
    for (const markup of [dropdown, context]) expect(markup).not.toMatch(/data-slot="[a-z-]+-(content|item)"/)
  })
})

describe("Menubar (Base UI 1.9.0, server rendering)", () => {
  // Server markup holds the bar and its triggers: each menu's popup is rendered through a Portal
  // after mount. Moving between menus, highlighting and dismissal are runtime (Step 7).
  it("renders the bar as a menubar with each menu's trigger and no popup", () => {
    const markup = html(<Menubar><MenubarMenu><MenubarTrigger>File</MenubarTrigger><MenubarContent><MenubarItem>New</MenubarItem></MenubarContent></MenubarMenu><MenubarMenu><MenubarTrigger>Edit</MenubarTrigger><MenubarContent><MenubarItem>Undo</MenubarItem></MenubarContent></MenubarMenu></Menubar>)
    expect(markup).toMatch(/^<div [^>]*role="menubar"[^>]*data-slot="menubar"|^<div [^>]*data-slot="menubar"[^>]*role="menubar"/)
    expect(markup.match(/data-slot="menubar-trigger"/g)).toHaveLength(2)
    expect(markup).not.toMatch(/data-slot="menubar-(content|item)"/)
  })
})

describe("Select (Base UI 1.9.0, server rendering)", () => {
  // Server markup holds the trigger and the hidden input; the popup and its options are rendered
  // through a Portal after mount. Highlighting, typeahead, selection and scrolling are runtime (Step 7).
  const items = [{ value: "a", label: "Apple" }, { value: "b", label: "Banana" }]
  const select = (root: object, trigger: object = {}) => html(<Select items={items} {...root}><SelectTrigger {...trigger}><SelectValue placeholder="Pick" /></SelectTrigger><SelectContent><SelectItem value="a">Apple</SelectItem><SelectItem value="b">Banana</SelectItem></SelectContent></Select>)
  const trigger = (h: string) => /<button [^>]*>/.exec(h)![0]

  it("renders a combobox trigger with the value and a hidden input, and no popup", () => {
    const h = select({ defaultValue: "a" })
    expect(trigger(h)).toMatch(/role="combobox"/)
    expect(trigger(h)).toMatch(/aria-haspopup="listbox"/)
    expect(trigger(h)).toMatch(/data-size="default"/)
    expect(h).toMatch(/<span data-slot="select-value"[^>]*>Apple<\/span>/)
    expect(h).toMatch(/<input [^>]*aria-hidden="true"[^>]*value="a"/)
    expect(h).not.toMatch(/data-slot="select-(content|item)"/)
  })

  it("marks the trigger and the value with data-placeholder while nothing is selected", () => {
    const h = select({})
    expect(trigger(h)).toMatch(/data-placeholder=""/)
    expect(h).toMatch(/<span data-placeholder="" data-slot="select-value"[^>]*>Pick<\/span>/)
    expect(trigger(select({ defaultValue: "a" }))).not.toMatch(/ data-placeholder=""/)
  })

  it("carries the size, disabled, read-only, required and invalid markers; open adds data-popup-open and data-pressed", () => {
    expect(trigger(select({}, { size: "sm" }))).toMatch(/data-size="sm"/)
    expect(trigger(select({ disabled: true }))).toMatch(/data-disabled="" [^>]*disabled=""/)
    const readOnly = trigger(select({ readOnly: true, required: true }))
    expect([readOnly.includes("data-readonly"), readOnly.includes('aria-readonly="true"'), readOnly.includes('aria-required="true"')]).toEqual([true, true, true])
    expect(trigger(select({}, { "aria-invalid": true }))).toMatch(/aria-invalid="true"/)
    const open = trigger(select({ defaultOpen: true, defaultValue: "a" }))
    expect([open.includes("data-popup-open"), open.includes("data-pressed"), open.includes('aria-expanded="true"')]).toEqual([true, true, true])
  })

  it("joins the labels of several selected values with multiple", () => {
    expect(select({ multiple: true, defaultValue: ["a", "b"] })).toMatch(/>Apple, Banana<\/span>/)
  })
})

describe("Combobox (Base UI 1.9.0, server rendering)", () => {
  // Server markup holds the input (an Input Group) or the chips and the hidden input; the popup and its
  // items are rendered through a Portal after mount. Filtering, highlighting and selection are runtime (Step 7).
  const items = ["Apple", "Banana"]
  const list = <ComboboxContent><ComboboxList>{(i: string) => <ComboboxItem key={i} value={i}>{i}</ComboboxItem>}</ComboboxList></ComboboxContent>
  const combobox = (root: object, input: object = {}) => html(<Combobox items={items} {...root}><ComboboxInput {...input} />{list}</Combobox>)

  it("renders an Input Group whose input is a combobox, with the trigger as a second combobox in the addon, and no popup", () => {
    const h = combobox({ defaultValue: "Apple" })
    expect(h).toMatch(/^<div data-slot="input-group" role="group"/)
    expect(h).toMatch(/<input [^>]*data-slot="input-group-control"[^>]*role="combobox"[^>]*aria-autocomplete="list"[^>]*value="Apple"/)
    expect(h).toMatch(/<button [^>]*role="combobox"[^>]*aria-haspopup="dialog"[^>]*data-slot="input-group-button"/)
    expect(h).not.toMatch(/data-slot="combobox-(content|item)"/)
    // The input and the trigger receive the same id (DSC-123).
    const ids = [...h.matchAll(/ id="([^"]+)"/g)].map((m) => m[1])
    expect(ids.filter((id) => id === ids[0])).toHaveLength(2)
  })

  it("renders the clear button with showClear and data-placeholder on the trigger while nothing is selected", () => {
    expect(combobox({ defaultValue: "Apple" }, { showClear: true })).toMatch(/<button [^>]*data-slot="combobox-clear"[^>]*data-visible=""/)
    expect(combobox({})).toMatch(/<button [^>]*data-placeholder=""[^>]*role="combobox"/)
  })

  it("renders chips as a toolbar; a disabled chip's remove button is aria-disabled, not disabled (DSC-124)", () => {
    const chips = (root: object) => html(<Combobox items={items} multiple defaultValue={["Apple"]} {...root}><ComboboxChips><ComboboxValue>{(v: string[]) => v.map((x) => <ComboboxChip key={x}>{x}</ComboboxChip>)}</ComboboxValue><ComboboxChipsInput /></ComboboxChips></Combobox>)
    expect(chips({})).toMatch(/^<div role="toolbar" data-slot="combobox-chips"/)
    const remove = /<button [^>]*data-slot="combobox-chip-remove"[^>]*>/.exec(chips({ disabled: true }))![0]
    expect([remove.includes('aria-disabled="true"'), /\sdisabled=""/.test(remove)]).toEqual([true, false])
  })

  it("renders the authored grouped and multiple examples", () => {
    expect(html(<ComboboxGroups />)).toMatch(/data-slot="input-group"/)
    expect(html(<ComboboxMultiple />)).toMatch(/data-slot="combobox-chip"[^>]*>Bug/)
  })
})

describe("Command (cmdk 1.1.1, server rendering)", () => {
  // cmdk renders its parts with cmdk-* attributes and the items' data-selected and data-disabled as
  // "true" or "false" (shadcn's tailwind.css variants read "true"). Filtering, the active item and
  // keyboard navigation are runtime (Step 7).
  const h = () => html(<CommandGroups />)

  it("renders cmdk's root with a hidden label, the input in an Input Group as a combobox, and a listbox", () => {
    expect(h()).toMatch(/^<div tabindex="-1" data-slot="command"[^>]*cmdk-root=""/)
    expect(h()).toMatch(/<label cmdk-label=""/)
    expect(h()).toMatch(/<div data-slot="input-group" role="group"[^>]*><input data-slot="command-input"[^>]*role="combobox"/)
    expect(h()).toMatch(/data-slot="command-list"[^>]*role="listbox"/)
    // The control is cmdk's input, not InputGroupInput: the group's focus rules never apply (DSC-127).
    expect(h()).not.toContain('data-slot="input-group-control"')
  })

  it("marks items with data-selected and data-disabled as strings, and renders group headings and shortcuts", () => {
    const item = /<div data-slot="command-item"[^>]*>/.exec(h())![0]
    expect([item.includes('role="option"'), item.includes('data-selected="false"'), item.includes('data-disabled="false"')]).toEqual([true, true, true])
    expect(h()).toMatch(/<div cmdk-group-heading="" aria-hidden="true"[^>]*>Suggestions<\/div>/)
    expect(h()).toMatch(/<span data-slot="command-shortcut"[^>]*>⌘P<\/span>/)
  })
})

describe("Navigation Menu (Base UI 1.9.0, server rendering)", () => {
  // Server markup holds the nav, the list, the items and their triggers or links; the popup, the
  // viewport and the open item's content are rendered through a Portal after mount (Step 7).
  const menu = (root: object = {}, trigger: object = {}) =>
    html(
      <NavigationMenu {...root}>
        <NavigationMenuList>
          <NavigationMenuItem value="a">
            <NavigationMenuTrigger {...trigger}>Docs</NavigationMenuTrigger>
            <NavigationMenuContent>
              <NavigationMenuLink href="/x">X</NavigationMenuLink>
            </NavigationMenuContent>
            <NavigationMenuIndicator />
          </NavigationMenuItem>
          <NavigationMenuItem>
            <NavigationMenuLink href="/y" active className={navigationMenuTriggerStyle()}>Y</NavigationMenuLink>
          </NavigationMenuItem>
        </NavigationMenuList>
      </NavigationMenu>,
    )
  const trigger = (h: string) => /<button [^>]*>/.exec(h)![0]

  it("renders a nav with a list of items and no popup or content", () => {
    const h = menu()
    expect(h).toMatch(/^<nav data-slot="navigation-menu"/)
    expect(h).toMatch(/<ul data-slot="navigation-menu-list"/)
    expect(h).not.toMatch(/data-slot="navigation-menu-content"/)
    expect(trigger(h)).toMatch(/aria-expanded="false"/)
  })

  it("an open item marks the trigger data-popup-open and data-pressed, not data-open, and the root and list data-open (DSC-130)", () => {
    const h = menu({ defaultValue: "a" })
    const t = trigger(h)
    expect([t.includes("data-popup-open"), t.includes("data-pressed"), t.includes('aria-expanded="true"'), / data-open=/.test(t)]).toEqual([true, true, true, false])
    expect(h).toMatch(/^<nav data-open=""/)
    expect(h).toMatch(/<ul data-open=""/)
  })

  it("a disabled trigger carries data-disabled and aria-disabled, without the native disabled attribute (DSC-132)", () => {
    const t = trigger(menu({}, { disabled: true }))
    expect([t.includes("data-disabled"), t.includes('aria-disabled="true"'), / disabled=""/.test(t)]).toEqual([true, true, false])
  })

  it("an active link carries data-active and aria-current=page", () => {
    expect(menu()).toMatch(/<a data-active="" aria-current="page" data-slot="navigation-menu-link"/)
  })

  it("the indicator renders Base UI's trigger icon, an aria-hidden span, and throws outside an item (DSC-131)", () => {
    expect(menu()).toMatch(/<span aria-hidden="true" data-slot="navigation-menu-indicator"/)
    vi.spyOn(console, "error").mockImplementation(() => {})
    expect(() => html(<NavigationMenu><NavigationMenuIndicator /></NavigationMenu>)).toThrow(/must be used within a <NavigationMenu.Item>/)
  })
})

describe("Toast (Base UI 1.9.0) and Sonner (sonner 2.0.8), server rendering", () => {
  // A toast composed with the installed parts and a toast object, as Toaster's list renders each
  // entry of its manager. Adding, timers, stacking and announcements are runtime (Step 7).
  const toast = (t: object) =>
    html(
      <ToastProvider>
        <ToastViewport>
          <Toast toast={{ id: "t", ...t }}>
            <ToastContent>
              <ToastTitle />
              <ToastDescription />
              <ToastAction />
              <ToastClose />
            </ToastContent>
          </Toast>
        </ToastViewport>
      </ToastProvider>,
    )

  it("renders the viewport as a polite live region holding a dialog toast", () => {
    const h = toast({ title: "Saved" })
    expect(h).toMatch(/^<div tabindex="-1" role="region" aria-live="polite" aria-atomic="false" aria-relevant="additions text" aria-label="Notifications" data-slot="toast-viewport"/)
    expect(h).toMatch(/<div role="dialog" tabindex="0" aria-modal="false"[^>]*data-slot="toast"/)
  })

  it("renders the title, description and action only when the toast has them, and marks typed parts data-type", () => {
    const plain = toast({ description: "Details" })
    expect([plain.includes('data-slot="toast-title"'), plain.includes('data-slot="toast-description"'), plain.includes('data-slot="toast-action"')]).toEqual([false, true, false])
    const typed = toast({ type: "error", title: "Failed", actionProps: { children: "Retry" } })
    expect(typed).toMatch(/<h2 data-type="error" data-slot="toast-title"/)
    expect(typed).toMatch(/<button type="button" tabindex="0" data-slot="toast-action" data-type="error"[^>]*>Retry<\/button>/)
  })

  it("names the close button and hides it from assistive technology while the stack is collapsed", () => {
    expect(toast({ title: "Saved" })).toMatch(/data-slot="toast-close" aria-hidden="true" aria-label="Close toast"/)
  })

  it("renders a high-priority toast as an alertdialog hidden until focused", () => {
    expect(toast({ title: "Payment failed", priority: "high" })).toMatch(/<div role="alertdialog" tabindex="0" aria-modal="false" aria-hidden="true"/)
  })

  it("renders no toast on the server: Toaster's portal mounts on the client, and sonner renders only its labelled section", () => {
    expect(html(<Toaster />)).toBe("")
    expect(html(<Sonner />)).toBe('<section aria-label="Notifications alt+T" tabindex="-1" aria-live="polite" aria-relevant="additions text" aria-atomic="false" data-react-aria-top-layer="true"></section>')
  })
})

describe("Message, Bubble and Marker (Step 6f-1a)", () => {
  it("renders Message as plain divs with data-align, and Bubble's content and Marker through useRender with data-slot (and Marker's data-variant)", () => {
    const html = renderToStaticMarkup(
      <MessageGroup>
        <Message align="end">
          <MessageAvatar />
          <MessageContent>
            <MessageHeader>Olivia</MessageHeader>
            <BubbleGroup>
              <Bubble variant="ghost" align="end">
                <BubbleContent>Hi</BubbleContent>
                <BubbleReactions side="top" align="start">
                  <span>👍</span>
                </BubbleReactions>
              </Bubble>
            </BubbleGroup>
            <MessageFooter>Read</MessageFooter>
          </MessageContent>
        </Message>
      </MessageGroup>,
    )
    const tags = [...html.matchAll(/<(\w+)([^>]*)>/g)].map(([, tag, attrs]) => `${tag} ${[...attrs.matchAll(/(data-[a-z]+|role|aria-[a-z]+)="([^"]*)"/g)].map(([, k, v]) => `${k}=${v}`).join(" ")}`.trim())
    expect(tags).toEqual([
      "div data-slot=message-group",
      "div data-slot=message data-align=end",
      "div data-slot=message-avatar",
      "div data-slot=message-content",
      "div data-slot=message-header",
      "div data-slot=bubble-group",
      "div data-slot=bubble data-variant=ghost data-align=end",
      "div data-slot=bubble-content",
      "div data-slot=bubble-reactions data-align=start data-side=top",
      "span",
      "div data-slot=message-footer",
    ])
    const marker = renderToStaticMarkup(
      <Marker variant="separator">
        <MarkerIcon>
          <svg />
        </MarkerIcon>
        <MarkerContent>Today</MarkerContent>
      </Marker>,
    )
    expect([...marker.matchAll(/<(\w+)([^>]*)>/g)].map(([, tag, attrs]) => `${tag} ${[...attrs.matchAll(/(data-[a-z]+|aria-[a-z]+)="([^"]*)"/g)].map(([, k, v]) => `${k}=${v}`).join(" ")}`.trim())).toEqual([
      "div data-slot=marker data-variant=separator",
      "span data-slot=marker-icon aria-hidden=true",
      "svg",
      "span data-slot=marker-content",
    ])
    expect(renderToStaticMarkup(<Marker render={<a href="#n" />}>x</Marker>)).toMatch(/^<a href="#n"[^>]*data-slot="marker"/)
  })
})

describe("Attachment and Trace (Step 6f-1b)", () => {
  const tags = (html: string) => [...html.matchAll(/<(\w+)([^>]*)>/g)].map(([, tag, attrs]) => `${tag} ${[...attrs.matchAll(/(data-[a-z-]+|aria-[a-z]+|type)="([^"]*)"/g)].map(([, k, v]) => `${k}=${v}`).join(" ")}`.trim())

  it("renders the attachment's parts with their data attributes; the action is a Button and the trigger a useRender button", () => {
    const html = renderToStaticMarkup(
      <Attachment state="error" size="sm">
        <AttachmentMedia>
          <svg />
        </AttachmentMedia>
        <AttachmentContent>
          <AttachmentTitle>a.pdf</AttachmentTitle>
          <AttachmentDescription>Failed</AttachmentDescription>
        </AttachmentContent>
        <AttachmentActions>
          <AttachmentAction aria-label="Remove a.pdf">
            <svg />
          </AttachmentAction>
        </AttachmentActions>
        <AttachmentTrigger aria-label="Open a.pdf" />
      </Attachment>,
    )
    expect(tags(html)).toEqual([
      "div data-slot=attachment data-state=error data-size=sm data-orientation=horizontal",
      "div data-slot=attachment-media data-variant=icon",
      "svg",
      "div data-slot=attachment-content",
      "span data-slot=attachment-title",
      "span data-slot=attachment-description",
      "div data-slot=attachment-actions",
      "button type=button data-slot=attachment-action aria-label=Remove a.pdf",
      "svg",
      "button type=button data-slot=attachment-trigger aria-label=Open a.pdf",
    ])
  })

  it("renders a trace step through Collapsible: data-open on the root and panel, aria-expanded and data-panel-open on the trigger, the panel only while open", () => {
    const step = (open: boolean) =>
      renderToStaticMarkup(
        <Trace>
          <TraceCollapsible defaultOpen={open}>
            <TraceCollapsibleTrigger>
              <TraceLine status="error">
                <TraceIcon>
                  <svg />
                </TraceIcon>
                <TraceTitle>Ran it</TraceTitle>
                <TraceDescription>2s</TraceDescription>
              </TraceLine>
            </TraceCollapsibleTrigger>
            <TraceCollapsibleContent>out</TraceCollapsibleContent>
          </TraceCollapsible>
        </Trace>,
      )
    const open = tags(step(true))
    expect(open.filter((t) => /trace-collapsible(?!-content-inner)|trace-line/.test(t)).map((t) => t.replace(/ aria-controls=\S+/, ""))).toEqual([
      "div data-open= data-slot=trace-collapsible",
      "button type=button data-panel-open= aria-expanded=true data-slot=trace-collapsible-trigger",
      "span data-slot=trace-line data-status=error",
      "div data-open= data-slot=trace-collapsible-content",
    ])
    expect(step(false)).not.toContain("trace-collapsible-content")
  })
})

describe("Code Block (Step 6f-2)", () => {
  const tags = (html: string) => [...html.matchAll(/<(\w+)([^>]*)>/g)].map(([, tag, attrs]) => `${tag} ${[...attrs.matchAll(/(data-[a-z-]+|aria-[a-z]+|type|dir|tabindex)="([^"]*)"/g)].map(([, k, v]) => `${k}=${v}`).join(" ")}`.trim())

  it("renders the block's parts with their data attributes; the content is a focusable left-to-right pre, numbered lines are split from a string, and the copy button is a labeled Button with a live region", () => {
    const html = renderToStaticMarkup(
      <CodeBlock variant="destructive" size="sm">
        <CodeBlockHeader>
          <CodeBlockTitle>a.ts</CodeBlockTitle>
          <CodeBlockActions>
            <CodeBlockCopyButton value="x" />
          </CodeBlockActions>
        </CodeBlockHeader>
        <CodeBlockContent lineNumbers wrap>{"one\ntwo\n"}</CodeBlockContent>
      </CodeBlock>,
    )
    expect(tags(html).filter((t) => !t.startsWith("svg") && !t.startsWith("path") && !t.startsWith("rect"))).toEqual([
      "div data-slot=code-block data-variant=destructive data-size=sm",
      "div data-slot=code-block-header",
      "div data-slot=code-block-title",
      "div data-slot=code-block-actions",
      "button type=button tabindex=0 data-slot=code-block-copy-button aria-label=Copy",
      "span aria-live=polite",
      "pre data-slot=code-block-content data-wrap=true data-numbered=true dir=ltr tabindex=0",
      "code data-slot=code-block-code",
      "span data-slot=code-block-line data-variant=default",
      "span data-slot=code-block-line-content",
      "span data-slot=code-block-line data-variant=default",
      "span data-slot=code-block-line-content",
    ])
    expect(html).toMatch(/counter-reset:line 0/)
  })

  it("renders consumer code as escaped text, never as markup", () => {
    const html = renderToStaticMarkup(
      <CodeBlock>
        <CodeBlockContent>{"<script>alert(1)</script> & <b>x</b>"}</CodeBlockContent>
      </CodeBlock>,
    )
    expect(html).not.toContain("<script>")
    expect(html).not.toContain("<b>")
    expect(html).toContain("&lt;script&gt;alert(1)&lt;/script&gt; &amp; &lt;b&gt;x&lt;/b&gt;")
  })

  it("highlights with the installed shiki 4.6.0 through the upstream highlighter: one React node per line, each token a span with its inline light and dark colors; an unlisted language renders plain", async () => {
    const h = await loadHighlighter("ts")
    expect(h).not.toBeNull()
    const { lines, state } = h!.highlight("const a = 1\nlet b")
    expect(lines.length).toBe(2)
    const html = renderToStaticMarkup(<CodeBlockLine>{lines[0]}</CodeBlockLine>)
    // Tokens are React text in spans: the GitHub themes' colors as --shiki-light and --shiki-dark.
    expect(html).toMatch(/<span style="--shiki-light:#[0-9A-F]{6};--shiki-dark:#[0-9A-F]{6}" class="text-\(--shiki-light\) dark:text-\(--shiki-dark\)">const<\/span>/)
    // The grammar state continues a highlighted prefix (streaming lines are tokenized once).
    expect(h!.highlight("c", state).lines.length).toBe(1)
    expect(await loadHighlighter("cobol")).toBeNull()
  })

  it("server-renders useHighlightedCode's plain lines (the grammar loads on the client), so server and first client render agree", () => {
    function Highlighted() {
      const lines = useHighlightedCode("const a = 1\nlet b\n", "ts")
      return (
        <CodeBlockContent>
          {lines.map((line, i) => (
            <CodeBlockLine key={i}>{line}</CodeBlockLine>
          ))}
        </CodeBlockContent>
      )
    }
    const html = renderToStaticMarkup(<Highlighted />)
    expect(html).not.toContain("--shiki-light")
    expect([...html.matchAll(/data-slot="code-block-line-content"[^>]*>([^<]*)</g)].map((m) => m[1])).toEqual(["const a = 1", "let b"])
  })
})


describe("Questionnaire (Step 6f-3a)", () => {
  const item = (props: { multiple?: boolean; invalid?: boolean; checked?: boolean } = {}) => (
    <QuestionnaireItem name="focus" multiple={props.multiple} invalid={props.invalid}>
      <QuestionnaireTitle>Focus</QuestionnaireTitle>
      <QuestionnaireDescription>Pick one.</QuestionnaireDescription>
      <QuestionnaireChoices>
        <QuestionnaireChoice value="docs" defaultChecked={props.checked}>Docs</QuestionnaireChoice>
        <QuestionnaireChoice value="tests">Tests</QuestionnaireChoice>
      </QuestionnaireChoices>
      <QuestionnaireError />
    </QuestionnaireItem>
  )
  const items = [{ name: "focus", choices: [{ value: "docs" }, { value: "tests" }] }, { name: "notes" }]
  const render = (node: React.ReactNode, withItems = true) =>
    renderToStaticMarkup(
      <Questionnaire shortcuts="letters" {...(withItems ? { items } : {})}>
        <QuestionnaireProgress />
        {node}
        <QuestionnaireItem name="notes">
          <QuestionnaireTitle>Notes</QuestionnaireTitle>
          <QuestionnaireInput aria-label="Notes" />
        </QuestionnaireItem>
        <QuestionnaireActions>
          <QuestionnairePrevious />
          <QuestionnaireSkip />
          <QuestionnaireNext />
          <QuestionnaireSubmit />
        </QuestionnaireActions>
      </Questionnaire>,
    )

  // Elements with their attributes, in document order (attribute order is React's).
  const els = (html: string) => [...html.matchAll(/<(\w+)((?:\s[^>]*)?)>/g)].map(([, tag, attrs]) => ({ tag: tag!, a: Object.fromEntries([...attrs!.matchAll(/([\w-]+)="([^"]*)"/g)].map(([, k, v]) => [k!, v!])) }))
  const slot = (html: string, name: string) => els(html).filter((e) => e.a["data-slot"] === `questionnaire-${name}`)

  it("renders a form whose first item is active on the server when the root has items: the progress, a fieldset with its legend, native radios labeled by their choices with letter shortcuts, and only the actions that apply", () => {
    const html = render(item())
    expect(els(html)[0]!.tag).toBe("form")
    expect(slot(html, "progress").map((e) => [e.a.role, e.a["aria-valuetext"]])).toEqual([["progressbar", "Question 1 of 2"]])
    expect(slot(html, "item").map((e) => ["data-active" in e.a, "hidden" in e.a, "inert" in e.a])).toEqual([[true, false, false], [false, true, true]])
    expect(slot(html, "title").map((e) => e.tag)).toEqual(["legend", "legend"])
    expect(slot(html, "choice").map((e) => [e.tag, e.a["data-type"], "data-unchecked" in e.a, e.a["data-shortcut"]])).toEqual([["label", "radio", true, "A"], ["label", "radio", true, "B"]])
    expect(slot(html, "choice-input").map((e) => [e.a.type, e.a.name])).toEqual([["radio", "focus"], ["radio", "focus"]])
    expect(slot(html, "choice-indicator").every((e) => e.a["aria-hidden"] === "true")).toBe(true)
    expect(["previous", "skip", "next", "submit"].map((n) => "hidden" in slot(html, n)[0]!.a)).toEqual([true, false, false, true])
  })

  it("marks multiple items' choices as checkboxes and an invalid item's choices, with its error as an alert", () => {
    const html = render(item({ multiple: true, invalid: true }))
    expect(slot(html, "choice").map((e) => [e.a["data-type"], "data-invalid" in e.a])).toEqual([["checkbox", true], ["checkbox", true]])
    expect(slot(html, "choice-input").map((e) => e.a.type)).toEqual(["checkbox", "checkbox"])
    expect(slot(html, "error").map((e) => [e.a.role, "hidden" in e.a])).toEqual([["alert", false]])
    expect(slot(html, "item")[0]!.a["aria-invalid"]).toBe("true")
  })

  it("keeps two upstream server-rendering limitations (Step 7): without root items every item is hidden until the client lays it out, and defaultChecked is not rendered on the server", () => {
    expect(slot(render(item(), false), "item").every((e) => "hidden" in e.a)).toBe(true)
    expect(slot(render(item({ checked: true })), "choice").some((e) => "data-checked" in e.a)).toBe(false)
  })
})

describe("Message Scroller (Step 6f-3b)", () => {
  const render = (position?: "start" | "end" | "last-anchor") =>
    renderToStaticMarkup(
      <MessageScrollerProvider {...(position ? { defaultScrollPosition: position } : {})}>
        <MessageScroller>
          <MessageScrollerViewport>
            <MessageScrollerContent>
              <MessageScrollerItem messageId="1">
                <Message>
                  <MessageContent>One</MessageContent>
                </Message>
              </MessageScrollerItem>
              <MessageScrollerItem messageId="2" scrollAnchor>
                <Message align="end">
                  <MessageContent>Two</MessageContent>
                </Message>
              </MessageScrollerItem>
            </MessageScrollerContent>
          </MessageScrollerViewport>
          <MessageScrollerButton direction="start" />
          <MessageScrollerButton />
        </MessageScroller>
      </MessageScrollerProvider>,
    )
  // Elements with their attributes, in document order (attribute order is React's; boolean attributes have no value).
  const els = (html: string) => [...html.matchAll(/<(\w+)((?:\s[^>]*)?)>/g)].map(([, tag, attrs]) => ({ tag: tag!, a: Object.fromEntries([...attrs!.matchAll(/([\w-]+)(?:="([^"]*)")?/g)].map(([, k, v]) => [k!, v ?? ""])) }))
  const slot = (html: string, name: string) => els(html).filter((e) => e.a["data-slot"] === `message-scroller${name ? `-${name}` : ""}`)

  it("renders a focusable region named Messages holding a log with the items and a hidden tail spacer", () => {
    const html = render()
    expect(slot(html, "viewport").map((e) => [e.a.role, e.a["aria-label"], e.a.tabindex])).toEqual([["region", "Messages", "0"]])
    expect(slot(html, "content").map((e) => [e.a.role, e.a["aria-relevant"]])).toEqual([["log", "additions"]])
    expect(slot(html, "item").map((e) => [e.a["data-message-id"], e.a["data-scroll-anchor"]])).toEqual([["1", "false"], ["2", "true"]])
    expect(els(html).filter((e) => "data-message-scroller-spacer" in e.a).map((e) => [e.a["aria-hidden"], "hidden" in e.a])).toEqual([["true", true]])
  })

  it("hides the viewport until the client applies an end or last-anchor opening position (data-pending-scroll on the frame and the viewport); not for the start", () => {
    for (const position of [undefined, "end", "last-anchor"] as const) {
      const html = render(position)
      expect([...slot(html, ""), ...slot(html, "viewport")].map((e) => "data-pending-scroll" in e.a), String(position)).toEqual([true, true])
    }
    const html = render("start")
    expect([...slot(html, ""), ...slot(html, "viewport")].map((e) => "data-pending-scroll" in e.a)).toEqual([false, false])
  })

  it("renders both scroll buttons inactive on the server: Button with the scroller's slot, inert, out of the tab order, with a screen-reader label", () => {
    const html = render()
    expect(slot(html, "button").map((e) => [e.tag, e.a["data-direction"], e.a["data-active"], e.a["data-variant"], e.a["data-size"], "inert" in e.a, e.a.tabindex])).toEqual([
      ["button", "start", "false", "secondary", "icon-sm", true, "-1"],
      ["button", "end", "false", "secondary", "icon-sm", true, "-1"],
    ])
    expect(html).toContain('<span class="sr-only">Scroll to start</span>')
    expect(html).toContain('<span class="sr-only">Scroll to end</span>')
  })
})

describe("Chart (Step 6f-4)", () => {
  const config = { desktop: { label: "Desktop", color: "var(--chart-1)" }, mobile: { label: "Mobile", theme: { light: "#111111", dark: "#eeeeee" } } } satisfies ChartConfig
  const payload = [
    { dataKey: "desktop", name: "desktop", value: 186, color: "var(--color-desktop)", payload: {} },
    { dataKey: "mobile", name: "mobile", value: 80, color: "var(--color-mobile)", payload: {} },
  ]
  const inChart = (node: React.ReactNode) => renderToStaticMarkup(<ChartContainer id="t" config={config}>{node as React.ReactElement}</ChartContainer>)

  it("renders the container with its chart id and the configuration's colors per color mode, and Recharts' wrapper at the initial dimension with no chart graphics on the server", () => {
    const html = inChart(<BarChart data={[{ month: "a", desktop: 1, mobile: 2 }]}><Bar dataKey="desktop" /></BarChart>)
    expect(html).toMatch(/^<div data-slot="chart" data-chart="chart-t" class="flex aspect-video justify-center text-xs /)
    // ChartStyle writes the configuration as it is (trusted developer input).
    expect(html).toContain("<style>\n [data-chart=chart-t] {\n  --color-desktop: var(--chart-1);\n  --color-mobile: #111111;\n}\n\n\n.dark [data-chart=chart-t] {\n  --color-desktop: var(--chart-1);\n  --color-mobile: #eeeeee;\n}\n</style>")
    expect(html).toContain('<div width="320" height="200" class="recharts-wrapper" style="position:relative;cursor:default;width:320px;height:200px"></div>')
    expect(html).not.toContain("<svg")
  })

  it("renders the tooltip content: the label, then one row per series with its indicator colored inline, its configured name and its value", () => {
    const html = inChart(<ChartTooltipContent active payload={payload as never} label="desktop" />)
    expect(html).toContain('<div class="grid min-w-32 items-start gap-1.5 rounded-chart-tooltip-radius border-chart-tooltip-border-width border-border/50 bg-background px-2.5 py-1.5 text-xs shadow-xl"><div class="font-medium">Desktop</div>')
    expect(html.match(/<div class="shrink-0 rounded-chart-indicator-radius border-\(--color-border\) bg-\(--color-bg\) h-2.5 w-2.5" style="--color-bg:var\(--color-(desktop|mobile)\);--color-border:var\(--color-\1\)"><\/div>/g)).toHaveLength(2)
    expect([...html.matchAll(/<span class="text-chart-label-fg">([^<]*)<\/span><\/div><span class="font-mono font-medium text-chart-value-fg tabular-nums">([^<]*)<\/span>/g)].map((m) => [m[1], m[2]])).toEqual([["Desktop", "186"], ["Mobile", "80"]])
    expect(inChart(<ChartTooltipContent active={false} payload={payload as never} />)).not.toContain("min-w-32")
  })

  it("nests the label beside a single dashed row, and renders the legend with its color squares above or below", () => {
    const one = inChart(<ChartTooltipContent active payload={payload.slice(0, 1) as never} label="desktop" indicator="dashed" />)
    expect(one).toContain('<div class="flex flex-1 justify-between leading-none items-end"><div class="grid gap-1.5"><div class="font-medium">Desktop</div>')
    expect(one).toContain("w-0 border-[1.5px] border-dashed bg-transparent my-0.5")
    const legend = (verticalAlign: "top" | "bottom") => inChart(<ChartLegendContent payload={payload.map((p) => ({ ...p, value: p.dataKey })) as never} verticalAlign={verticalAlign} />)
    expect(legend("bottom")).toContain('<div class="flex items-center justify-center gap-4 pt-3">')
    expect(legend("top")).toContain('<div class="flex items-center justify-center gap-4 pb-3">')
    expect(legend("bottom").match(/<div class="h-2 w-2 shrink-0 rounded-chart-indicator-radius" style="background-color:var\(--color-(desktop|mobile)\)"><\/div>(Desktop|Mobile)/g)).toHaveLength(2)
  })
})

describe("Sidebar (Step 6f-5b)", () => {
  const render = (props: { open?: boolean; collapsible?: "offcanvas" | "icon" | "none"; variant?: "sidebar" | "floating" | "inset" }) =>
    renderToStaticMarkup(
      <SidebarProvider open={props.open ?? true}>
        <Sidebar collapsible={props.collapsible} variant={props.variant}>
          <SidebarContent>
            <SidebarGroup>
              <SidebarMenu>
                <SidebarMenuItem>
                  <SidebarMenuButton isActive size="lg">Home</SidebarMenuButton>
                  <SidebarMenuAction>+</SidebarMenuAction>
                  <SidebarMenuBadge>3</SidebarMenuBadge>
                  <SidebarMenuSub>
                    <SidebarMenuSubItem>
                      <SidebarMenuSubButton isActive size="sm">Sub</SidebarMenuSubButton>
                    </SidebarMenuSubItem>
                  </SidebarMenuSub>
                </SidebarMenuItem>
              </SidebarMenu>
            </SidebarGroup>
          </SidebarContent>
          <SidebarRail />
        </Sidebar>
        <SidebarInset>
          <SidebarTrigger />
        </SidebarInset>
      </SidebarProvider>,
    )

  it("renders the desktop layout on the server (useIsMobile is false before mounting): the wrapper with the width custom properties, the group peer root with its configuration, gap, container and inner panel", () => {
    const html = render({ open: false, collapsible: "icon", variant: "floating" })
    expect(html).toMatch(/^<div data-slot="sidebar-wrapper" style="--sidebar-width:var\(--component-sidebar-width\);--sidebar-width-icon:var\(--component-sidebar-width-icon\)" class="group\/sidebar-wrapper flex min-h-svh w-full/)
    expect(html).toContain('<div class="group peer hidden text-sidebar-fg md:block" data-state="collapsed" data-collapsible="icon" data-variant="floating" data-side="left" data-slot="sidebar"><div data-slot="sidebar-gap"')
    expect(html).toContain('data-slot="sidebar-container" data-side="left"')
    expect(html).toContain('<div data-sidebar="sidebar" data-slot="sidebar-inner"')
    expect(render({}).match(/data-state="expanded" data-collapsible=""/g)).toHaveLength(1)
    // collapsible="none": one static column, no gap, container or state.
    const none = render({ collapsible: "none" })
    expect([none.includes('data-slot="sidebar-gap"'), / data-state="/.test(none), none.includes('<div data-slot="sidebar" class="flex h-full w-(--sidebar-width) flex-col bg-sidebar-bg text-sidebar-fg">')]).toEqual([false, false, true])
  })

  it("marks the menu and submenu buttons' size and active state, and renders the action, badge, rail and trigger as the evidence tree assumes", () => {
    const html = render({})
    expect(html).toMatch(/<button type="button" data-slot="sidebar-menu-button" data-sidebar="menu-button" data-size="lg" data-active="" class="peer\/menu-button group\/menu-button /)
    expect(html).toMatch(/<a data-slot="sidebar-menu-sub-button" data-sidebar="menu-sub-button" data-size="sm" data-active="" /)
    expect(html).toContain('data-slot="sidebar-menu-action" data-sidebar="menu-action"')
    expect(html).toContain('<div data-slot="sidebar-menu-badge" data-sidebar="menu-badge"')
    expect(html).toContain('<button data-sidebar="rail" data-slot="sidebar-rail" aria-label="Toggle Sidebar" tabindex="-1" title="Toggle Sidebar"')
    expect(html).toMatch(/data-slot="sidebar-trigger"[^>]*>.*<span class="sr-only">Toggle Sidebar<\/span><\/button>/)
    expect(html).toContain('<main data-slot="sidebar-inset"')
  })
})
