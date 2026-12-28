// The evaluator's one value over several sides: different declarations that resolve to the same value
// are one value, as the browser computes it (Card with an image first and a footer: pt-0 and the
// footer's padding token, both 0).

import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { describe, expect, it } from "vitest"
import type { CodeState } from "../src/code/cascade.ts"
import { componentCode, type ElementSpec } from "../src/code/component-code.ts"

const repo = join(fileURLToPath(new URL("..", import.meta.url)), "../..")
const LTR = { dark: false, dir: "ltr" } as CodeState

describe("evaluator: padding-block over both sides", () => {
  it("is one value when the top and bottom declarations differ but resolve to the same length", async () => {
    const classes = ["py-4", "pt-0", "pb-card-padding-bottom-footer"]
    const code = await componentCode(repo, [classes])
    const tree: ElementSpec = { tag: "body", classes: [], children: [{ part: "part.root", tag: "div", classes }] }
    expect(code.elements(tree, LTR).get("part.root|padding-block")?.value).toEqual({ kind: "length", px: 0 })
  })

  it("is the shorthand when the sides resolve to different lengths", async () => {
    const classes = ["py-4", "pt-0", "pb-2"]
    const code = await componentCode(repo, [classes])
    const tree: ElementSpec = { tag: "body", classes: [], children: [{ part: "part.root", tag: "div", classes }] }
    expect(code.elements(tree, LTR).get("part.root|padding-block")?.value).toEqual({ kind: "length", px: 16 })
  })
})
