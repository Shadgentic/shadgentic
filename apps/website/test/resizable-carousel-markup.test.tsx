// Representative static markup of Resizable (react-resizable-panels 4.5.8) and Carousel
// (embla-carousel-react 8.5.2), server rendering with no interaction, against the composed trees
// the specification evaluates (Step 6d-4). Markup evidence only: not panel geometry, scrolling,
// resizing, keyboard behavior or accessibility conformance, and not exhaustive.

import { renderToStaticMarkup } from "react-dom/server"
import { beforeAll, describe, expect, it } from "vitest"
import { Carousel, CarouselContent, CarouselItem, CarouselNext, CarouselPrevious } from "@/components/ui/carousel"
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "@/components/ui/resizable"
import { specificationAdapter } from "./specification-adapter"

type ResizableCode = { group: string[]; handle: string[]; grip: string[] }
type CarouselCode = { root: string[]; viewport: string[]; content: (o: string) => string[]; item: (o: string) => string[]; nav: (side: string, o: string, variant: string, size: string) => string[] }

const repo = new URL("../../..", import.meta.url).pathname
const html = (el: React.ReactElement) => renderToStaticMarkup(el)
const decode = (s: string) => s.replace(/&amp;/g, "&").replace(/&gt;/g, ">").replace(/&#x27;/g, "'")
const classes = (s: string | undefined) => decode(s ?? "").split(/\s+/).filter(Boolean).sort()
const sorted = (l: readonly string[]) => [...l].sort()
const classOf = (h: string, slot: string) => new RegExp(`data-slot="${slot}"[^>]*class="([^"]*)"|class="([^"]*)"[^>]*data-slot="${slot}"`).exec(h)
const cls = (m: RegExpExecArray | null) => classes(m?.[1] ?? m?.[2])

let resizable: ResizableCode
let carousel: CarouselCode
beforeAll(async () => {
  resizable = await (await specificationAdapter<{ loadResizableCode: (r: string) => Promise<ResizableCode> }>("resizable")).loadResizableCode(repo)
  carousel = await (await specificationAdapter<{ loadCarouselCode: (r: string) => Promise<CarouselCode> }>("carousel")).loadCarouselCode(repo)
}, 60_000)

it("a missing specification adapter fails explicitly", async () => {
  await expect(specificationAdapter("missing-adapter")).rejects.toThrow(/Specification adapter not found/)
})

describe("Resizable (react-resizable-panels 4.5.8)", () => {
  const group = (orientation: "horizontal" | "vertical", extra: Record<string, unknown> = {}) =>
    html(
      <ResizablePanelGroup orientation={orientation} {...extra}>
        <ResizablePanel defaultSize="30%" minSize="10%">A</ResizablePanel>
        <ResizableHandle withHandle />
        <ResizablePanel>B</ResizablePanel>
        <ResizableHandle />
        <ResizablePanel collapsible collapsedSize="5%">C</ResizablePanel>
      </ResizablePanelGroup>,
    )

  it("the group, handles and grip carry exactly the classes of the tree; the group has no aria-orientation", () => {
    for (const o of ["horizontal", "vertical"] as const) {
      const h = group(o)
      expect(cls(classOf(h, "resizable-panel-group")), o).toEqual(sorted(resizable.group))
      expect(cls(classOf(h, "resizable-handle")), o).toEqual(sorted(resizable.handle))
      expect(classes(/<div class="(z-10[^"]*)"/.exec(h)?.[1])).toEqual(sorted(resizable.grip))
      expect(/<div data-slot="resizable-panel-group"[^>]*>/.exec(h)![0]).not.toContain("aria-orientation")
      expect(h).toContain(`flex-direction:${o === "horizontal" ? "row" : "column"}`)
    }
  })

  it("handles are separators perpendicular to the group, inactive at rest, one per pair of panels", () => {
    for (const [o, separator] of [["horizontal", "vertical"], ["vertical", "horizontal"]] as const) {
      const h = group(o)
      expect(h.match(/role="separator"/g)?.length).toBe(2)
      expect(h.match(new RegExp(`aria-orientation="${separator}"`, "g"))?.length).toBe(2)
      expect(h.match(/data-separator="inactive"/g)?.length).toBe(2)
      expect(h.match(/data-slot="resizable-panel"/g)?.length).toBe(3)
    }
  })

  it("panel sizes are inline styles computed by the library, not classes", () => {
    const h = group("horizontal")
    expect(h.match(/data-slot="resizable-panel"[^>]*style="[^"]*flex-grow/g)?.length).toBe(3)
    expect(h).not.toMatch(/data-slot="resizable-panel"[^>]*class=/)
  })
})

describe("Carousel (embla-carousel-react 8.5.2)", () => {
  const carouselOf = (orientation: "horizontal" | "vertical", slides: number, opts?: Record<string, unknown>) =>
    html(
      <Carousel orientation={orientation} opts={opts}>
        <CarouselContent>
          {Array.from({ length: slides }, (_, i) => (
            <CarouselItem key={i}>{i + 1}</CarouselItem>
          ))}
        </CarouselContent>
        <CarouselPrevious />
        <CarouselNext />
      </Carousel>,
    )

  it("root, viewport, slide container, slides and navigation carry exactly the classes of the tree", () => {
    for (const o of ["horizontal", "vertical"] as const) {
      const h = carouselOf(o, 3)
      expect(cls(classOf(h, "carousel")), o).toEqual(sorted(carousel.root))
      expect(cls(classOf(h, "carousel-content")), o).toEqual(sorted(carousel.viewport))
      expect(classes(/data-slot="carousel-content"><div class="([^"]*)"/.exec(h)?.[1]), o).toEqual(sorted(carousel.content(o)))
      expect(cls(classOf(h, "carousel-item")), o).toEqual(sorted(carousel.item(o)))
      expect(cls(classOf(h, "carousel-previous")), o).toEqual(sorted(carousel.nav("previous", o, "outline", "icon-sm")))
      expect(cls(classOf(h, "carousel-next")), o).toEqual(sorted(carousel.nav("next", o, "outline", "icon-sm")))
    }
  })

  it("one, three and five slides; a region and slide groups; the navigation is disabled until Embla reports it can scroll", () => {
    for (const n of [1, 3, 5]) {
      const h = carouselOf("horizontal", n, { loop: true })
      expect(h.match(/aria-roledescription="slide"/g)?.length).toBe(n)
      expect(h).toMatch(/role="region" aria-roledescription="carousel"/)
      expect(h.match(/<button[^>]*disabled=""/g)?.length).toBe(2)
    }
  })

  it("custom navigation variant and size reach Button", () => {
    const h = html(
      <Carousel>
        <CarouselContent>
          <CarouselItem>1</CarouselItem>
        </CarouselContent>
        <CarouselPrevious variant="ghost" size="icon" />
        <CarouselNext variant="ghost" size="icon" />
      </Carousel>,
    )
    expect(cls(classOf(h, "carousel-previous"))).toEqual(sorted(carousel.nav("previous", "horizontal", "ghost", "icon")))
  })
})
