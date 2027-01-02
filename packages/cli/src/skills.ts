// `shadgentic skills`: Shadgentic's Agent Skills (skills/, MIT) written into a project, so the agents
// working in it (Claude Code reads .claude/skills; other agents read their own folder, given as an
// argument) follow the design system. Running it again replaces Shadgentic's skill files with the
// ones this version of the CLI carries, and leaves every other skill alone.

import { cpSync, readdirSync } from "node:fs"
import { join } from "node:path"

/** Where Claude Code reads a project's skills. */
export const SKILLS_FOLDER = ".claude/skills"

/** Shadgentic's skills, by folder name. */
export const skillNames = (source: string) =>
  readdirSync(source, { withFileTypes: true })
    .filter((e) => e.isDirectory())
    .map((e) => e.name)
    .sort()

/** Copies each skill's folder into `target`, replacing files of the same name; returns the skills written. */
export function writeSkills(source: string, target: string): string[] {
  const names = skillNames(source)
  for (const name of names) cpSync(join(source, name), join(target, name), { recursive: true })
  return names
}

export function skillsText(target: string, names: string[]): string {
  return `Wrote ${names.length} Shadgentic skills to ${target}: ${names.join(", ")}.
Agents working in this project now follow the design system. Run it again after updating the CLI to update them.
Other agents read other folders: npx shadgentic skills .agents/skills (Codex), npx shadgentic skills .github/skills (GitHub Copilot).
`
}
