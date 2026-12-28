// Direction (Step 6f-6): the provider's context propagation in server-rendered markup (Base UI 1.9.0's
// DirectionProvider and useDirection, re-exported unchanged). Markup evidence only: keyboard
// navigation, popup positioning, dynamic changes and hydration are runtime (Step 7, OI-046).

import type * as React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"
import { DirectionProvider, useDirection } from "@/components/ui/direction"
import { Slider } from "@/components/ui/slider"
import DirectionBasic from "@/examples/direction/basic"
import DirectionNested from "@/examples/direction/nested"
import DirectionUseDirection from "@/examples/direction/use-direction"

function Read({ id }: { id: string }) {
  return <i>{`${id}=${useDirection()}`}</i>
}
const thumbStyle = (markup: string) => /style="([^"]*)" data-slot="slider-thumb"/.exec(markup)?.[1] ?? ""
const html = (node: React.ReactNode) => renderToStaticMarkup(<>{node}</>)

describe("DirectionProvider", () => {
  it("renders no element and no dir attribute: only its children", () => {
    for (const direction of [undefined, "ltr", "rtl"] as const) expect(html(<DirectionProvider direction={direction}><span>content</span></DirectionProvider>)).toBe("<span>content</span>")
  })

  it("supplies ltr by default, the given direction inside, and the nearest provider's value when nested", () => {
    expect(html(<Read id="none" />)).toBe("<i>none=ltr</i>")
    expect(html(<DirectionProvider><Read id="omitted" /></DirectionProvider>)).toBe("<i>omitted=ltr</i>")
    expect(html(<DirectionProvider direction="rtl"><Read id="rtl" /></DirectionProvider>)).toBe("<i>rtl=rtl</i>")
    expect(
      html(
        <DirectionProvider direction="rtl">
          <Read id="outer" />
          <DirectionProvider direction="ltr">
            <Read id="inner" />
          </DirectionProvider>
          <Read id="after" />
        </DirectionProvider>,
      ),
    ).toBe("<i>outer=rtl</i><i>inner=ltr</i><i>after=rtl</i>")
  })
})

describe("a Base UI consumer (Slider)", () => {
  it("reads the provider for the thumb's centering; its position is logical and follows the DOM dir, which the provider does not set (DSC-181)", () => {
    const style = (direction?: "ltr" | "rtl") => {
      const m = html(direction ? <DirectionProvider direction={direction}><Slider aria-label="Volume" defaultValue={[30]} /></DirectionProvider> : <Slider aria-label="Volume" defaultValue={[30]} />)
      expect(m).not.toContain(" dir=")
      return thumbStyle(m)
    }
    expect(style()).toContain("translate:-50% -50%")
    expect(style("ltr")).toContain("translate:-50% -50%")
    expect(style("rtl")).toContain("translate:50% -50%")
    for (const d of [undefined, "ltr", "rtl"] as const) expect(style(d)).toContain("inset-inline-start:var(--position)")
  })
})

describe("examples", () => {
  it("set the provider and dir together", () => {
    const basic = html(<DirectionBasic />)
    expect(basic.startsWith('<div dir="rtl"')).toBe(true)
    expect(thumbStyle(basic)).toContain("translate:50% -50%")
    expect(html(<DirectionUseDirection />)).toContain("Current direction: rtl")
    const nested = html(<DirectionNested />)
    expect([nested.includes("Page: ltr"), nested.includes('<section dir="rtl">'), nested.includes("Section: rtl")]).toEqual([true, true, true])
  })
})
