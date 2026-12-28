import { describe, expect, it } from "vitest"
import { documentSchemas, supportingSchemas, transformVocabulary } from "@shadgentic/contracts"
import { TRANSFORM_PARAM_CHECKS } from "../src/rules/platform-bindings.ts"

const bindingCommon = supportingSchemas.find((s) => s.$id.endsWith("binding-common.schema.json"))! as unknown as {
  $defs: { transform: { oneOf: { properties: { name: { const: string } } }[] }; target: { oneOf: { required: string[] }[] } }
}
const names = Object.keys(transformVocabulary.transforms).sort()

describe("transform vocabulary", () => {
  it("is versioned", () => {
    expect(transformVocabulary.version).toMatch(/^\d+\.\d+\.\d+$/)
  })

  it("has exactly one schema definition per transform", () => {
    expect(bindingCommon.$defs.transform.oneOf.map((d) => d.properties.name.const).sort()).toEqual(names)
  })

  it("has exactly one validator handler per transform", () => {
    expect(Object.keys(TRANSFORM_PARAM_CHECKS).sort()).toEqual(names)
  })

  it("declares only targets the binding schema can express", () => {
    const targets = new Set([...bindingCommon.$defs.target.oneOf.map((t) => t.required[0]!), "token"])
    for (const [name, def] of Object.entries(transformVocabulary.transforms)) {
      for (const t of def.targets) expect(targets.has(t), `${name} → ${t}`).toBe(true)
    }
  })

  it("keeps declared semantics internally consistent", () => {
    for (const [name, def] of Object.entries(transformVocabulary.transforms)) {
      if (def.reversibility === "lossy") expect(def.directions, name).toEqual(["to-platform"])
      if (def.reversibility === "contextual") expect(def.requires?.length, name).toBeGreaterThan(0)
      if (def.platforms.includes("figma") && !def.targets.includes("token")) expect(def.figmaPropertyTypes?.length, name).toBeGreaterThan(0)
    }
  })
})

describe("privacy annotations", () => {
  it("mark exactly the properties named `private`, and only in the Figma binding schema", () => {
    const findings: string[] = []
    const walk = (node: unknown, path: string, schemaId: string, key: string | undefined) => {
      if (Array.isArray(node)) node.forEach((n, i) => walk(n, `${path}/${i}`, schemaId, undefined))
      else if (node && typeof node === "object") {
        const o = node as Record<string, unknown>
        const annotated = o["x-sg-visibility"] === "private"
        if (annotated && key !== "private") findings.push(`annotated non-private property at ${schemaId}${path}`)
        if (key === "private" && !annotated) findings.push(`unannotated private property at ${schemaId}${path}`)
        if (key === "private" && !schemaId.endsWith("binding-figma.schema.json")) findings.push(`private property outside Figma binding at ${schemaId}${path}`)
        for (const [k, v] of Object.entries(o)) {
          if (k === "properties" && v && typeof v === "object") {
            for (const [pk, pv] of Object.entries(v)) walk(pv, `${path}/properties/${pk}`, schemaId, pk)
          } else walk(v, `${path}/${k}`, schemaId, undefined)
        }
      }
    }
    for (const s of new Set([...supportingSchemas, ...Object.values(documentSchemas)])) walk(s, "", s.$id, undefined)
    expect(findings).toEqual([])
  })
})
