// Components with a documentation page, and their authored guidance (ADR S5-9).

import type { ComponentType } from "react"

import AlertGuidance from "./alert"
import AspectRatioGuidance from "./aspect-ratio"
import AvatarGuidance from "./avatar"
import BadgeGuidance from "./badge"
import ButtonGuidance from "./button"
import CardGuidance from "./card"
import EmptyGuidance from "./empty"
import ItemGuidance from "./item"
import KbdGuidance from "./kbd"
import LabelGuidance from "./label"
import SeparatorGuidance from "./separator"
import SkeletonGuidance from "./skeleton"
import SpinnerGuidance from "./spinner"
import CheckboxGuidance from "./checkbox"
import InputGuidance from "./input"
import RadioGroupGuidance from "./radio-group"
import SwitchGuidance from "./switch"
import TextareaGuidance from "./textarea"
import ProgressGuidance from "./progress"
import SliderGuidance from "./slider"
import ToggleGroupGuidance from "./toggle-group"
import ToggleGuidance from "./toggle"
import ButtonGroupGuidance from "./button-group"
import FieldGuidance from "./field"
import InputGroupGuidance from "./input-group"
import NativeSelectGuidance from "./native-select"
import InputOTPGuidance from "./input-otp"
import CollapsibleGuidance from "./collapsible"
import AccordionGuidance from "./accordion"
import TabsGuidance from "./tabs"
import BreadcrumbGuidance from "./breadcrumb"
import PaginationGuidance from "./pagination"
import CalendarGuidance from "./calendar"
import ResizableGuidance from "./resizable"
import CarouselGuidance from "./carousel"
import TooltipGuidance from "./tooltip"
import PopoverGuidance from "./popover"
import HoverCardGuidance from "./hover-card"
import DialogGuidance from "./dialog"
import AlertDialogGuidance from "./alert-dialog"
import DropdownMenuGuidance from "./dropdown-menu"
import ContextMenuGuidance from "./context-menu"
import MenubarGuidance from "./menubar"
import SelectGuidance from "./select"
import ComboboxGuidance from "./combobox"
import CommandGuidance from "./command"
import NavigationMenuGuidance from "./navigation-menu"
import SonnerGuidance from "./sonner"
import ToastGuidance from "./toast"
import MessageGuidance from "./message"
import BubbleGuidance from "./bubble"
import MarkerGuidance from "./marker"
import AttachmentGuidance from "./attachment"
import TraceGuidance from "./trace"
import CodeBlockGuidance from "./code-block"
import ChartGuidance from "./chart"
import SidebarGuidance from "./sidebar"
import DirectionGuidance from "./direction"
import MessageScrollerGuidance from "./message-scroller"
import QuestionnaireGuidance from "./questionnaire"
import SheetGuidance from "./sheet"
import DrawerGuidance from "./drawer"
import TableGuidance from "./table"
import ScrollAreaGuidance from "./scroll-area"

export const documented: Record<string, { title: string; Guidance: ComponentType }> = {
  button: { title: "Button", Guidance: ButtonGuidance },
  separator: { title: "Separator", Guidance: SeparatorGuidance },
  label: { title: "Label", Guidance: LabelGuidance },
  badge: { title: "Badge", Guidance: BadgeGuidance },
  kbd: { title: "Kbd", Guidance: KbdGuidance },
  skeleton: { title: "Skeleton", Guidance: SkeletonGuidance },
  spinner: { title: "Spinner", Guidance: SpinnerGuidance },
  alert: { title: "Alert", Guidance: AlertGuidance },
  card: { title: "Card", Guidance: CardGuidance },
  avatar: { title: "Avatar", Guidance: AvatarGuidance },
  "aspect-ratio": { title: "Aspect Ratio", Guidance: AspectRatioGuidance },
  empty: { title: "Empty", Guidance: EmptyGuidance },
  item: { title: "Item", Guidance: ItemGuidance },
  input: { title: "Input", Guidance: InputGuidance },
  textarea: { title: "Textarea", Guidance: TextareaGuidance },
  checkbox: { title: "Checkbox", Guidance: CheckboxGuidance },
  switch: { title: "Switch", Guidance: SwitchGuidance },
  "radio-group": { title: "Radio Group", Guidance: RadioGroupGuidance },
  slider: { title: "Slider", Guidance: SliderGuidance },
  progress: { title: "Progress", Guidance: ProgressGuidance },
  toggle: { title: "Toggle", Guidance: ToggleGuidance },
  "toggle-group": { title: "Toggle Group", Guidance: ToggleGroupGuidance },
  field: { title: "Field", Guidance: FieldGuidance },
  "input-group": { title: "Input Group", Guidance: InputGroupGuidance },
  "button-group": { title: "Button Group", Guidance: ButtonGroupGuidance },
  "native-select": { title: "Native Select", Guidance: NativeSelectGuidance },
  "input-otp": { title: "Input OTP", Guidance: InputOTPGuidance },
  collapsible: { title: "Collapsible", Guidance: CollapsibleGuidance },
  accordion: { title: "Accordion", Guidance: AccordionGuidance },
  tabs: { title: "Tabs", Guidance: TabsGuidance },
  breadcrumb: { title: "Breadcrumb", Guidance: BreadcrumbGuidance },
  pagination: { title: "Pagination", Guidance: PaginationGuidance },
  table: { title: "Table", Guidance: TableGuidance },
  "scroll-area": { title: "Scroll Area", Guidance: ScrollAreaGuidance },
  calendar: { title: "Calendar", Guidance: CalendarGuidance },
  resizable: { title: "Resizable", Guidance: ResizableGuidance },
  carousel: { title: "Carousel", Guidance: CarouselGuidance },
  tooltip: { title: "Tooltip", Guidance: TooltipGuidance },
  popover: { title: "Popover", Guidance: PopoverGuidance },
  "hover-card": { title: "Hover Card", Guidance: HoverCardGuidance },
  dialog: { title: "Dialog", Guidance: DialogGuidance },
  "alert-dialog": { title: "Alert Dialog", Guidance: AlertDialogGuidance },
  sheet: { title: "Sheet", Guidance: SheetGuidance },
  drawer: { title: "Drawer", Guidance: DrawerGuidance },
  "dropdown-menu": { title: "Dropdown Menu", Guidance: DropdownMenuGuidance },
  "context-menu": { title: "Context Menu", Guidance: ContextMenuGuidance },
  menubar: { title: "Menubar", Guidance: MenubarGuidance },
  select: { title: "Select", Guidance: SelectGuidance },
  combobox: { title: "Combobox", Guidance: ComboboxGuidance },
  command: { title: "Command", Guidance: CommandGuidance },
  "navigation-menu": { title: "Navigation Menu", Guidance: NavigationMenuGuidance },
  toast: { title: "Toast", Guidance: ToastGuidance },
  sonner: { title: "Sonner", Guidance: SonnerGuidance },
  message: { title: "Message", Guidance: MessageGuidance },
  bubble: { title: "Bubble", Guidance: BubbleGuidance },
  marker: { title: "Marker", Guidance: MarkerGuidance },
  attachment: { title: "Attachment", Guidance: AttachmentGuidance },
  trace: { title: "Trace", Guidance: TraceGuidance },
  "code-block": { title: "Code Block", Guidance: CodeBlockGuidance },
  questionnaire: { title: "Questionnaire", Guidance: QuestionnaireGuidance },
  "message-scroller": { title: "Message Scroller", Guidance: MessageScrollerGuidance },
  chart: { title: "Chart", Guidance: ChartGuidance },
  sidebar: { title: "Sidebar", Guidance: SidebarGuidance },
  direction: { title: "Direction", Guidance: DirectionGuidance },
}
