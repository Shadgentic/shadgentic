// Representative static markup of the installed controls (server rendering, no interaction): what
// upstream and Base UI 1.9.0 render for consumer values that static parity cannot enumerate. This
// is markup evidence (elements, ARIA attributes and inline style declarations), not rendered
// geometry, runtime behavior or accessibility conformance.

import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"
import { Progress } from "@/components/ui/progress"
import { Slider } from "@/components/ui/slider"
import { Toggle } from "@/components/ui/toggle"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"

const count = (html: string, needle: string) => html.split(needle).length - 1

describe("Slider", () => {
  it("renders one thumb per array element, and two ([min, max]) for a number or no value", () => {
    const thumbs = (el: React.ReactElement) => count(renderToStaticMarkup(el), 'data-slot="slider-thumb"')
    expect([thumbs(<Slider defaultValue={[50]} />), thumbs(<Slider defaultValue={[20, 80]} />), thumbs(<Slider defaultValue={[10, 50, 90]} />)]).toEqual([1, 2, 3])
    expect([thumbs(<Slider />), thumbs(<Slider defaultValue={50 as never} />)]).toEqual([2, 2])
  })

  it("declares orientation and disabled on its parts", () => {
    const html = renderToStaticMarkup(<Slider defaultValue={[50]} orientation="vertical" disabled />)
    expect(html).toContain('data-orientation="vertical"')
    expect(html).toContain("data-disabled")
  })
})

describe("Progress", () => {
  it("declares the indicator width from the value, and no aria-valuenow while indeterminate (null)", () => {
    const at = (value: number | null) => renderToStaticMarkup(<Progress value={value} />)
    for (const v of [0, 37, 100]) {
      expect(at(v)).toContain(`aria-valuenow="${v}"`)
      expect(at(v)).toMatch(new RegExp(`width:${v}%`))
    }
    expect(at(null)).not.toContain("aria-valuenow")
    expect(at(null)).toContain("data-indeterminate")
    expect(at(100)).toContain("data-complete")
  })
})

describe("Toggle and Toggle Group", () => {
  it("Toggle renders a button whose on state is aria-pressed", () => {
    expect(renderToStaticMarkup(<Toggle aria-label="Bold" defaultPressed />)).toMatch(/<button[^>]*aria-pressed="true"/)
    expect(renderToStaticMarkup(<Toggle aria-label="Bold" />)).toContain('aria-pressed="false"')
  })

  it("ToggleGroup passes variant, size and spacing to its items and renders single selection by default", () => {
    const html = renderToStaticMarkup(
      <ToggleGroup variant="outline" size="sm" spacing={0} defaultValue={["b"]} aria-label="Format">
        <ToggleGroupItem value="b" aria-label="Bold" />
        <ToggleGroupItem value="i" aria-label="Italic" />
      </ToggleGroup>,
    )
    expect(count(html, 'data-slot="toggle-group-item"')).toBe(2)
    expect(count(html, 'data-variant="outline"')).toBe(3)
    expect(count(html, 'data-spacing="0"')).toBe(3)
    expect(count(html, 'aria-pressed="true"')).toBe(1)
  })
})
