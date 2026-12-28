import { describe, expect, it } from "vitest"
import { findUnpublished, publicIds } from "@/lib/docs/build-scan"
import { fixture, generated } from "./support"

describe("public build scan", () => {
  const allowed = publicIds(generated(fixture(true), "public").dataset)

  it("allows only ids present in the public dataset", () => {
    expect(allowed.has("sg.component.fixture-button")).toBe(true)
    expect(findUnpublished("a.js", 'x("sg.component.fixture-button")', allowed)).toEqual([])
    expect(findUnpublished("a.js", 'x("sg.token.semantic.primary")', allowed)).toEqual(["a.js: unpublished id sg.token.semantic.primary"])
  })

  it("reads an id cut across two flight data chunks as one id, whole", () => {
    const split = (id: string, at: number) => `self.__next_f.push([1,"${id.slice(0, at)}"])</script><script>self.__next_f.push([1,"${id.slice(at)}"])`
    expect(findUnpublished("page.html", split("sg.component.fixture-button", 18), allowed)).toEqual([])
    expect(findUnpublished("page.html", split("sg.token.semantic.primary", 18), allowed)).toEqual(["page.html: unpublished id sg.token.semantic.primary"])
  })

  it("rejects internal data markers anywhere and rendered internal banners in pages", () => {
    expect(findUnpublished("a.js", "Internal audience: contains unpublished specification data", allowed)).toHaveLength(1)
    expect(findUnpublished("a.js", "VariableID:4:350", allowed)).toHaveLength(1)
    expect(findUnpublished("chunk.js", "Internal preview with unpublished specification data", allowed)).toEqual([])
    expect(findUnpublished("page.html", "Internal preview with unpublished specification data", allowed)).toHaveLength(1)
  })

  it("allows only reviewed code conventions when nothing is published", () => {
    expect([...publicIds(generated(fixture(false), "public").dataset)]).toEqual(["sg.config.canonical"])
  })
})
