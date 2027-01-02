import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { describe, expect, it } from "vitest"

import { skillNames, writeSkills } from "../src/skills.ts"

const source = new URL("../skills", import.meta.url).pathname

/** A SKILL.md's frontmatter fields (one line each). */
function frontmatter(text: string): Record<string, string> {
  const m = /^---\n([\s\S]*?)\n---\n/.exec(text)
  if (!m) return {}
  return Object.fromEntries(m[1]!.split("\n").map((l) => [l.slice(0, l.indexOf(":")), l.slice(l.indexOf(":") + 1).trim()]))
}

describe("skills", () => {
  it("are Agent Skills: a SKILL.md named like its folder, with a description of when to use it", () => {
    const names = skillNames(source)
    expect(names).toEqual(["design-system-practice", "shadgentic", "shadgentic-components", "shadgentic-figma", "shadgentic-tokens"])
    for (const name of names) {
      const text = readFileSync(join(source, name, "SKILL.md"), "utf8")
      const f = frontmatter(text)
      expect(f.name, name).toBe(name)
      expect(name).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/)
      expect(f.description!.length, name).toBeGreaterThan(80)
      expect(f.description!.length, name).toBeLessThanOrEqual(1024)
      expect(f.description, name).toMatch(/Use (when|whenever)/)
      expect(text, name).toContain("Running it again replaces this file")
    }
  })

  it("writes every skill into the folder, replaces its own files on a second run and leaves other skills alone", () => {
    const target = join(mkdtempSync(join(tmpdir(), "sg-skills-")), ".claude/skills")
    mkdirSync(join(target, "ours"), { recursive: true })
    writeFileSync(join(target, "ours/SKILL.md"), "the team's own skill")
    expect(writeSkills(source, target)).toEqual(skillNames(source))
    const file = join(target, "shadgentic/SKILL.md")
    expect(readFileSync(file, "utf8")).toBe(readFileSync(join(source, "shadgentic/SKILL.md"), "utf8"))
    writeFileSync(file, "edited")
    writeSkills(source, target)
    expect(readFileSync(file, "utf8")).toBe(readFileSync(join(source, "shadgentic/SKILL.md"), "utf8"))
    expect(readFileSync(join(target, "ours/SKILL.md"), "utf8")).toBe("the team's own skill")
  })
})
