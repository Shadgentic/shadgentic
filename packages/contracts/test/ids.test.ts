import { describe, expect, it } from "vitest"
import { idNamespace, isSgId } from "../src/index.ts"

describe("ids", () => {
  it.each(["sg.token.color.primary", "sg.config.axis.color-mode", "sg.token.color.primary.alpha.80", "sg.component.card.header"])(
    "accepts %s",
    (id) => expect(isSgId(id)).toBe(true),
  )
  it.each(["sg", "sg.", "Sg.token.x", "sg.token.Color", "sg.token.-x", "sg.token.x-", "sg..x", "sg.token.x_y", `sg.${"a".repeat(200)}`])(
    "rejects %s",
    (id) => expect(isSgId(id)).toBe(false),
  )
  it("extracts the namespace", () => {
    expect(idNamespace("sg.token.color.primary")).toBe("token")
    expect(idNamespace("nope")).toBeUndefined()
  })
})
