import { describe, expect, it } from "vitest"

import { DESIGN_SYSTEM, FAQ, monthly, ORGANIZATION, SOLO } from "@/lib/pricing"

describe("pricing", () => {
  it("charges a design system with its first approver, then each further approver", () => {
    expect([monthly(1), monthly(2), monthly(3)]).toEqual([49, 78, 107])
    expect(monthly(0)).toBe(DESIGN_SYSTEM.base)
  })

  it("keeps Solo free for one person alone, and says where an organization's price starts", () => {
    expect([SOLO.base, SOLO.members]).toEqual([0, 1])
    expect(ORGANIZATION.from).toBe(299)
  })

  it("says who pays, that paid plans have a trial, and that Solo is the free Studio plan", () => {
    const answers = Object.fromEntries(FAQ)
    expect(answers["Who pays?"]).toMatch(/Only approvers/)
    expect(answers["Is there a trial?"]).toMatch(/14-day/)
    expect(answers["Will there be a free Studio plan?"]).toMatch(/^Yes: Solo/)
  })
})
