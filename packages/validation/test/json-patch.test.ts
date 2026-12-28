import { describe, expect, it } from "vitest"
import { applyPatch, parsePointer, PatchError } from "./support/json-patch.ts"

describe("json patch (test infrastructure)", () => {
  const doc = { a: { b: [1, 2, 3] }, "x/y": 1, "m~n": 2 }

  it("applies add, remove, replace and test", () => {
    const out = applyPatch(doc, [
      { op: "test", path: "/a/b/0", value: 1 },
      { op: "add", path: "/a/b/1", value: 9 },
      { op: "add", path: "/a/b/-", value: 4 },
      { op: "remove", path: "/a/b/0" },
      { op: "replace", path: "/x~1y", value: 5 },
      { op: "add", path: "/c", value: { d: true } },
    ])
    expect(out).toEqual({ a: { b: [9, 2, 3, 4] }, "x/y": 5, "m~n": 2, c: { d: true } })
    expect(doc.a.b).toEqual([1, 2, 3])
  })

  it("preserves key order on replace and appends on add", () => {
    const out = applyPatch({ a: 1, b: 2 }, [{ op: "replace", path: "/a", value: 3 }, { op: "add", path: "/c", value: 4 }])
    expect(Object.keys(out as object)).toEqual(["a", "b", "c"])
  })

  it.each(["/__proto__/polluted", "/constructor/prototype", "/a/prototype"])("rejects prototype-polluting path %s", (path) => {
    expect(() => applyPatch({ a: {} }, [{ op: "add", path, value: 1 }])).toThrow(PatchError)
    expect(({} as Record<string, unknown>).polluted).toBeUndefined()
  })

  it.each([
    ["a", "missing leading slash"],
    ["/a~2", "invalid escape"],
    ["/missing/x", "unresolvable parent"],
    ["/a/b/01", "leading zero index"],
    ["/a/b/9", "index out of range"],
    ["/a/b/-1", "negative index"],
  ])("rejects %s (%s)", (path) => {
    expect(() => applyPatch(doc, [{ op: "replace", path, value: 0 }])).toThrow(PatchError)
  })

  it("rejects removing missing members and the root", () => {
    expect(() => applyPatch(doc, [{ op: "remove", path: "/nope" }])).toThrow(PatchError)
    expect(() => applyPatch(doc, [{ op: "remove", path: "" }])).toThrow(PatchError)
  })

  it("fails the whole patch on a failed test", () => {
    expect(() => applyPatch(doc, [{ op: "test", path: "/a/b/0", value: 7 }])).toThrow(PatchError)
  })

  it("does not follow inherited properties", () => {
    expect(() => applyPatch({}, [{ op: "replace", path: "/toString", value: 1 }])).toThrow(PatchError)
  })

  it("decodes pointers per RFC 6901", () => {
    expect(parsePointer("/x~1y/m~0n")).toEqual(["x/y", "m~n"])
    expect(parsePointer("")).toEqual([])
  })
})
