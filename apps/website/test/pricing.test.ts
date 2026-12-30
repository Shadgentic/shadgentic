import { describe, expect, it } from "vitest"

import { DESIGN_SYSTEM, FAQ, monthly } from "@/lib/pricing"

describe("pricing", () => {
  it("charges a design system with its first approver, then each further approver", () => {
    expect([monthly(1), monthly(2), monthly(3)]).toEqual([49, 78, 107])
    expect(monthly(0)).toBe(DESIGN_SYSTEM.base)
  })

  it("says who pays and that there is a trial and no free Studio plan", () => {
    const answers = Object.fromEntries(FAQ)
    expect(answers["Who pays?"]).toMatch(/Only approvers/)
    expect(answers["Is there a trial?"]).toMatch(/14-day/)
    expect(answers["Will there be a free Studio plan?"]).toMatch(/^No\./)
  })
})
