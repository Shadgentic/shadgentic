import { describe, expect, it } from "vitest"
import { canonicalize, CanonicalizationError, digest, parseStrictJson, type JsonValue } from "../src/index.ts"

const parse = (t: string) => {
  const r = parseStrictJson(t)
  if (!r.ok) throw new Error("fixture parse failed")
  return r.value
}

describe("canonicalize (RFC 8785)", () => {
  it("serializes numbers per ECMAScript (RFC 8785 §3.2.2.3 examples)", () => {
    const cases: [number, string][] = [
      [0, "0"], [-0, "0"], [1e21, "1e+21"], [1e-7, "1e-7"], [123456789012345680000, "123456789012345680000"],
      [4.5, "4.5"], [0.000001, "0.000001"], [2 ** 53, "9007199254740992"], [-1.5e-10, "-1.5e-10"],
      [333333333.3333333, "333333333.3333333"], [1e23, "1e+23"],
    ]
    for (const [n, s] of cases) expect(canonicalize(n)).toBe(s)
  })

  it("sorts keys by UTF-16 code units and removes whitespace (RFC 8785 §3.2.3)", () => {
    const input = parse('{"\\u20ac":"Euro Sign","\\r":"Carriage Return","\\ufb33":"Hebrew Letter Dalet With Dagesh","1":"One","\\ud83d\\ude00":"Emoji: Grinning Face","\\u0080":"Control","\\u00f6":"Latin Small Letter O With Diaeresis"}')
    expect(canonicalize(input)).toBe(
      '{"\\r":"Carriage Return","1":"One","\u0080":"Control","\u00f6":"Latin Small Letter O With Diaeresis","\u20ac":"Euro Sign","\ud83d\ude00":"Emoji: Grinning Face","\ufb33":"Hebrew Letter Dalet With Dagesh"}',
    )
  })

  it("escapes strings minimally", () => {
    expect(canonicalize("\u0000\b\t\n\f\r\"\\/é ")).toBe('"\\u0000\\b\\t\\n\\f\\r\\"\\\\/é "')
  })

  it("is independent of key order and whitespace", () => {
    expect(digest(parse('{"b": [1, 2], "a": {"y": 1, "x": 2}}'))).toBe(digest(parse('{"a":{"x":2,"y":1},"b":[1,2]}')))
  })

  it("treats array order as significant", () => {
    expect(digest([1, 2])).not.toBe(digest([2, 1]))
  })

  it("produces sha256-prefixed digests of the UTF-8 canonical form", () => {
    expect(digest({})).toBe("sha256:44136fa355b3678a1146ad16f7e8649e94fb4fc21fe77e8310c060f61caaff8a")
  })

  it("rejects non-finite numbers and lone surrogates", () => {
    expect(() => canonicalize(Number.NaN)).toThrow(CanonicalizationError)
    expect(() => canonicalize({ k: "\ud800" } as JsonValue)).toThrow(CanonicalizationError)
  })
})
