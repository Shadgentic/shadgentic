import { describe, expect, it } from "vitest"
import { parseStrictJson } from "../src/index.ts"

describe("parseStrictJson", () => {
  it("matches JSON.parse on well-formed input", () => {
    const text = '{"a":[1,-2.5e3,true,false,null,"x\\u00e9\\n"],"b":{"c":{}}}'
    const r = parseStrictJson(text)
    expect(r.ok && r.value).toEqual(JSON.parse(text))
  })

  it("reports duplicate keys with pointers, including nested ones", () => {
    const r = parseStrictJson('{"a":1,"b":{"x/y":1,"x/y":2},"a":3}')
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.issues.map((i) => [i.code, i.pointer])).toEqual([["SG-J002", "/b/x~1y"], ["SG-J002", "/a"]])
  })

  it("keeps __proto__ as an ordinary key", () => {
    const r = parseStrictJson('{"__proto__":{"polluted":true}}')
    expect(r.ok && Object.keys(r.value as object)).toEqual(["__proto__"])
    expect(({} as Record<string, unknown>).polluted).toBeUndefined()
  })

  it.each([
    ["﻿{}", "SG-J003"],
    ['"\\ud800"', "SG-J004"],
    ['"\\udc00x"', "SG-J004"],
    ["{,}", "SG-J001"],
    ["[1,]", "SG-J001"],
    ["01", "SG-J001"],
    ["{} x", "SG-J001"],
    ['"a\tb"', "SG-J001"],
    ["NaN", "SG-J001"],
    ["1e400", "SG-J001"],
  ])("rejects %j with %s", (text, code) => {
    const r = parseStrictJson(text)
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.issues[0]!.code).toBe(code)
  })

  it("accepts valid surrogate pairs", () => {
    const r = parseStrictJson('"\\ud83d\\ude00"')
    expect(r.ok && r.value).toBe("😀")
  })
})
