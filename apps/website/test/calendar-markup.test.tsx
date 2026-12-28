// Representative static markup of Calendar (react-day-picker 10.0.2, server rendering, no
// interaction) against the composed tree the specification evaluates (Step 6d-3). Dates are UTC
// instants rendered with an explicit time zone and locale, so the markup does not depend on the
// machine's zone. Markup evidence only: not rendered geometry, runtime behavior (keyboard, focus,
// navigation, selection) or accessibility conformance, and not exhaustive over dates or locales.

import { renderToStaticMarkup } from "react-dom/server"
import { arSA, de, enUS } from "react-day-picker/locale"
import { beforeAll, describe, expect, it } from "vitest"
import { Calendar } from "@/components/ui/calendar"
import { specificationAdapter } from "./specification-adapter"

// The specification's Calendar adapter (imported at run time: see specification-adapter.ts).
type DayShape = { today?: boolean; selected?: boolean; rangeStart?: boolean; rangeMiddle?: boolean; rangeEnd?: boolean; outside?: boolean; disabled?: boolean; focused?: boolean }
type Element = { classes: readonly string[]; attrs?: Record<string, string> }
type CalendarCode = { lists: Record<string, string[]>; dayButton: string[]; navButton: (variant: string) => string[] }
type Adapter = {
  loadCalendarCode: (repo: string) => Promise<CalendarCode>
  dayElement: (code: CalendarCode, d: DayShape, evaluated: boolean, weekNumber?: boolean) => Element
  calendarTree: (code: CalendarCode, s: { captionLayout: string; buttonVariant: string; days: DayShape[] }) => Element
}

const repo = new URL("../../..", import.meta.url).pathname
const utc = (month: number, day: number) => new Date(Date.UTC(2026, month, day))
const html = (el: React.ReactElement) => renderToStaticMarkup(el)
const decode = (s: string) => s.replace(/&amp;/g, "&").replace(/&gt;/g, ">").replace(/&#x27;/g, "'")
const classes = (s: string | undefined) => decode(s ?? "").split(/\s+/).filter(Boolean).sort()
const cellOf = (h: string, iso: string) => new RegExp(`<td class="([^"]*)"([^>]*data-day="${iso}"[^>]*)>(<button[^>]*>)?`).exec(h)
const sorted = (l: readonly string[]) => [...l].sort()
const days = (h: string) => [...h.matchAll(/<td class="[^"]*" role="gridcell"[^>]*data-day="([^"]+)"/g)].map((m) => m[1])

// February 2026 (UTC): a range from the 10th to the 13th, today the 12th, the 20th disabled.
const february = (extra: Record<string, unknown> = {}) => html(<Calendar mode="range" month={utc(1, 1)} today={utc(1, 12)} selected={{ from: utc(1, 10), to: utc(1, 13) }} disabled={utc(1, 20)} timeZone="UTC" locale={enUS} {...extra} />)

let code: CalendarCode
let dayElement: Adapter["dayElement"]
let calendarTree: Adapter["calendarTree"]
beforeAll(async () => {
  const adapter = await specificationAdapter<Adapter>("calendar")
  ;({ dayElement, calendarTree } = adapter)
  code = await adapter.loadCalendarCode(repo)
}, 60_000)

describe("Calendar markup against the evaluated tree", () => {
  it("every day cell and day button carries exactly the classes and state attributes of the tree", () => {
    const h = february()
    const cases: [string, DayShape][] = [["2026-02-09", {}], ["2026-02-10", { selected: true, rangeStart: true }], ["2026-02-11", { selected: true, rangeMiddle: true }], ["2026-02-12", { selected: true, rangeMiddle: true, today: true }], ["2026-02-13", { selected: true, rangeEnd: true }], ["2026-02-20", { disabled: true }]]
    for (const [iso, shape] of cases) {
      const m = cellOf(h, iso)!
      const tree = dayElement(code, shape, false)
      expect(classes(m[1]), iso).toEqual(sorted(tree.classes))
      for (const [k, v] of Object.entries(tree.attrs!)) if (k.startsWith("data-") && k !== "data-day") expect(m[2]! + m[3]!, `${iso} ${k}`).toContain(`${k}="${v}"`)
      expect(classes(/class="([^"]*)"/.exec(m[3]!)?.[1]), iso).toEqual(sorted(code.dayButton))
    }
  })

  it("root, navigation, caption, weekday and grid containers match; the chevrons add only lucide's unstyled classes", () => {
    const h = february()
    const tree = calendarTree(code, { captionLayout: "label", buttonVariant: "ghost", days: [{}] })
    expect(classes(/data-slot="calendar" class="([^"]*)"/.exec(h)?.[1])).toEqual(sorted(tree.classes))
    expect(classes(/class="([^"]*)" aria-label="Go to the Previous Month"/.exec(h)?.[1])).toEqual(sorted(code.navButton("ghost")))
    expect(classes(/<span class="([^"]*)" role="status"/.exec(h)?.[1])).toEqual(sorted(code.lists.caption_label!))
    expect(classes(/<th[^>]*class="([^"]*)"/.exec(h)?.[1])).toEqual(sorted(code.lists.weekday!))
    for (const k of ["months", "month", "nav", "month_caption", "month_grid", "weekdays", "week"]) expect(classes(new RegExp(`class="([^"]*\\brdp-${k}\\b[^"]*)"`).exec(h)?.[1]), k).toEqual(sorted(code.lists[k]!))
    expect(classes(/<svg[^>]*class="([^"]*)"/.exec(h)?.[1]).filter((c) => !c.startsWith("lucide"))).toEqual(sorted(code.lists.chevron!))
  })

  it("outside days, a single selection, week numbers and the dropdown caption (January 2026)", () => {
    const h = html(<Calendar mode="single" month={utc(0, 1)} today={utc(0, 15)} selected={utc(0, 7)} timeZone="UTC" locale={enUS} captionLayout="dropdown" showWeekNumber />)
    for (const [iso, shape] of [["2025-12-28", { outside: true }], ["2026-01-07", { selected: true }], ["2026-01-15", { today: true }]] as [string, DayShape][]) expect(classes(cellOf(h, iso)![1]), iso).toEqual(sorted(dayElement(code, shape, false, true).classes))
    expect(cellOf(h, "2026-01-07")![3]).toContain('data-selected-single="true"')
    expect(classes(/class="([^"]*rdp-caption_label[^"]*)"/.exec(h)?.[1])).toEqual(sorted(code.lists.caption_dropdown!))
    expect(classes(/class="([^"]*\brdp-week_number\b[^"]*)"/.exec(h)?.[1])).toEqual(sorted(code.lists.week_number!))
    expect(h).toContain('role="rowheader"')
  })
})

describe("Calendar markup (representative dates, zones and locales)", () => {
  it("one and two months; month boundaries with and without outside days", () => {
    const one = february()
    expect([one.match(/role="grid"/g)?.length, days(one)[0], days(one).at(-1)]).toEqual([1, "2026-02-01", "2026-02-28"])
    const two = february({ numberOfMonths: 2 })
    expect([two.match(/role="grid"/g)?.length, two.includes('aria-label="February 2026"'), two.includes('aria-label="March 2026"')]).toEqual([2, true, true])
    const jan = html(<Calendar month={utc(0, 1)} timeZone="UTC" locale={enUS} />)
    expect([days(jan)[0], days(jan).at(-1), jan.match(/data-outside="true"/g)?.length]).toEqual(["2025-12-28", "2026-01-31", 4])
    const hidden = html(<Calendar month={utc(0, 1)} timeZone="UTC" locale={enUS} showOutsideDays={false} />)
    expect([hidden.match(/data-outside="true"/g)?.length, hidden.match(/data-hidden="true"/g)?.length]).toEqual([4, 4])
  })

  it("the same instant falls on different days by time zone", () => {
    const instant = new Date(Date.UTC(2026, 0, 31, 23, 30))
    const today = (timeZone: string) => /data-day="([^"]+)"[^>]*data-today="true"/.exec(html(<Calendar month={utc(0, 15)} today={instant} timeZone={timeZone} locale={enUS} />))?.[1]
    expect([today("UTC"), today("Europe/Berlin"), today("America/Los_Angeles")]).toEqual(["2026-01-31", undefined, "2026-01-31"])
    expect(/data-day="([^"]+)"[^>]*data-today="true"/.exec(html(<Calendar month={utc(1, 1)} today={instant} timeZone="Europe/Berlin" locale={enUS} />))?.[1]).toBe("2026-02-01")
  })

  it("the locale sets the week start and the names; weekStartsOn overrides it", () => {
    const first = (h: string) => /<th[^>]*aria-label="([^"]+)"/.exec(h)?.[1]
    expect(first(html(<Calendar month={utc(1, 1)} timeZone="UTC" locale={enUS} />))).toBe("Sunday")
    const german = html(<Calendar month={utc(1, 1)} timeZone="UTC" locale={de} />)
    expect([first(german), german.includes("Februar 2026")]).toEqual(["Montag", true])
    expect(first(html(<Calendar month={utc(1, 1)} timeZone="UTC" locale={enUS} weekStartsOn={1} />))).toBe("Monday")
  })

  it("right-to-left: the document direction comes from the consumer; the chevrons' rotation rules are on the root", () => {
    const h = html(<div dir="rtl"><Calendar month={utc(1, 1)} timeZone="UTC" locale={arSA} /></div>)
    expect(h).toContain("rtl:**:[.rdp-button\\_next&gt;svg]:rotate-180")
    expect(h).toMatch(/<div data-slot="calendar"[^>]*lang="ar-SA"/)
  })
})
