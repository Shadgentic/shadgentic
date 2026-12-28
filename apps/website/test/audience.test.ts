import { describe, expect, it } from "vitest"
import { resolveAudience } from "@/lib/docs/audience"

describe("documentation audience", () => {
  it("is public by default, in every environment", () => {
    expect(resolveAudience({})).toBe("public")
    expect(resolveAudience({ NODE_ENV: "production" })).toBe("public")
    expect(resolveAudience({ NODE_ENV: "development", SHADGENTIC_DOCS_AUDIENCE: "public" })).toBe("public")
  })

  it("allows internal data only to a local development server", () => {
    expect(resolveAudience({ NODE_ENV: "development", SHADGENTIC_DOCS_AUDIENCE: "internal" })).toBe("internal")
  })

  it.each([
    [{ NODE_ENV: "production", SHADGENTIC_DOCS_AUDIENCE: "internal" }],
    [{ NODE_ENV: "development", SHADGENTIC_DOCS_AUDIENCE: "internal", CI: "1" }],
    [{ NODE_ENV: "development", SHADGENTIC_DOCS_AUDIENCE: "internal", VERCEL: "1" }],
    [{ NODE_ENV: "test", SHADGENTIC_DOCS_AUDIENCE: "internal" }],
    [{ SHADGENTIC_DOCS_AUDIENCE: "preview" }],
  ])("refuses %j", (env) => {
    expect(() => resolveAudience(env)).toThrow()
  })
})
