import { readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { describe, expect, it } from "vitest"
import { artifactSchemas, commonSchema, documentSchemas, publicSchemas, SCHEMA_NAMESPACE, supportingSchemas } from "@shadgentic/contracts"
import { createStructuralValidator } from "../src/ajv.ts"

const SCHEMA_DIR = fileURLToPath(new URL("../../contracts/schemas/", import.meta.url))

describe("schemas", () => {
  it("compile under Ajv 2020-12 strict mode without warnings", () => {
    expect(() => createStructuralValidator()).not.toThrow()
  })

  it("use the shadgentic.com namespace and draft 2020-12", () => {
    for (const schema of new Set([commonSchema, ...supportingSchemas, ...Object.values(documentSchemas), ...Object.values(publicSchemas), ...Object.values(artifactSchemas)])) {
      expect(schema.$schema).toBe("https://json-schema.org/draft/2020-12/schema")
      expect(schema.$id.startsWith(SCHEMA_NAMESPACE)).toBe(true)
    }
  })

  it("are all registered", () => {
    const files = readdirSync(SCHEMA_DIR).filter((f) => f.endsWith(".schema.json")).sort()
    const registered = [...new Set([...supportingSchemas, ...Object.values(documentSchemas), ...Object.values(publicSchemas), ...Object.values(artifactSchemas)])].map((s) => s.$id.slice(SCHEMA_NAMESPACE.length)).sort()
    expect(registered).toEqual(files)
  })

  it("keep component and pattern specifications platform-independent", () => {
    // Platform names (React exports, prop names, type references, selectors, Figma keys) belong to bindings.
    const names = new Set<string>()
    const collect = (node: unknown): void => {
      if (Array.isArray(node)) node.forEach(collect)
      else if (node && typeof node === "object") {
        for (const [k, v] of Object.entries(node)) {
          if (k === "properties") Object.keys(v as object).forEach((n) => names.add(n))
          collect(v)
        }
      }
    }
    collect([documentSchemas.component, documentSchemas.pattern])
    const forbidden = [...names].filter((n) => /react|css|selector|figma|export|typeref|classname|tailwind|module/i.test(n))
    expect(forbidden).toEqual([])
  })

  it("contain no duplicate keys", async () => {
    const { parseStrictJson } = await import("@shadgentic/contracts")
    for (const f of readdirSync(SCHEMA_DIR)) {
      expect(parseStrictJson(readFileSync(join(SCHEMA_DIR, f), "utf8")).ok, f).toBe(true)
    }
  })
})
