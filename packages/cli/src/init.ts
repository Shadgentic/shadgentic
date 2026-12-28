// `shadgentic init`: a new company repository (M6), or Shadgentic added to an existing app. Writes the
// specification from the template (for the company's choice, with the readable layer holding its values), a governed stylesheet generated from it, the configuration and a CI
// workflow running `shadgentic check`, and refuses when any of them already exists. A package manifest
// that installs the CLI (the public `shadgentic` package) and .gitignore are written only where the
// directory has none: an existing app keeps its own. In an app, also what its components need
// (app.ts): components.json with the registry, `cn`, packages, and the stylesheet imported.

import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join, relative } from "node:path"
import { sha256Hex } from "@shadgentic/contracts"
import { CONFIG_FILE, DEFAULT_CONFIG, governedStylesheet, readableSnapshot, readSpecification, withReadableLayer } from "@shadgentic/sync"
import { appFiles, type Style } from "./app.ts"
import { AGREED, copyTemplate, SNAPSHOT } from "./template.ts"

export interface InitOptions {
  /** The template specification (the package's `template/`, or one made by `makeTemplate`). */
  template: string
  target: string
  /** The package name of the new repository. */
  name: string
  /** The CLI version the repository installs. */
  cliVersion: string
  /** For an app without components.json: the primitives its components use. */
  style?: Style
}

/** The CLI's package on npm. */
export const PACKAGE = "shadgentic"

const WORKFLOW_FILE = ".github/workflows/shadgentic.yml"
// The check runs the pinned CLI with npx: no install step, whatever the app's package manager.
const workflow = (cliVersion: string) => `name: Shadgentic

on:
  pull_request:
  push:
    branches: [main]

permissions:
  contents: read

jobs:
  check:
    name: Design system check
    runs-on: ubuntu-latest
    timeout-minutes: 10
    steps:
      - uses: actions/checkout@v7
      - uses: actions/setup-node@v7
        with:
          node-version: 22
      - run: npx --yes ${PACKAGE}@${cliVersion} check
`

/** Every file `init` writes, repository-relative: the specification for the company's choice, its stylesheet, the configuration, the workflow, and a package manifest and .gitignore (written only where the repository has none). */
export function initFiles(o: Omit<InitOptions, "target">): { path: string; content: string }[] {
  if (!/^(@[a-z0-9-]+\/)?[a-z0-9][a-z0-9._-]*$/.test(o.name)) throw new Error(`"${o.name}" is not a valid package name`)
  const specRoot = join(mkdtempSync(join(tmpdir(), "shadgentic-init-")), "specification")
  try {
    copyTemplate(o.template, specRoot)
    // The company's own choice (the canonical one, the only one checked against code so far): the
    // readable tokens hold its values and shadcn's follow them, in the contracts and in the Figma
    // state its file is brought to.
    const template = readSpecification(specRoot)
    const documents = withReadableLayer(template.documents)
    for (const d of documents) if (d.content !== template.documents.find((t) => t.path === d.path)?.content) writeFileSync(join(specRoot, d.path), d.content)
    const recorded = `${JSON.stringify(readableSnapshot(template.baselineSnapshot, documents), null, 1)}\n`
    writeFileSync(join(specRoot, SNAPSHOT), recorded)
    writeFileSync(join(specRoot, AGREED), `${JSON.stringify({ agreedVersion: 1, snapshotSha256: sha256Hex(new TextEncoder().encode(recorded)), values: [] }, null, 2)}\n`)
    const spec = readSpecification(specRoot)
    const sheet = governedStylesheet(spec.codeBinding, spec.documents)
    if (sheet.skipped.length) throw new Error(`the template has mappings without an exact CSS form: ${sheet.skipped.slice(0, 3).join("; ")}`)
    const walk = (dir: string): string[] => readdirSync(dir).flatMap((n) => (statSync(join(dir, n)).isDirectory() ? walk(join(dir, n)) : [join(dir, n)]))
    return [
      ...walk(specRoot).sort().map((f) => ({ path: `${DEFAULT_CONFIG.specification}/${relative(specRoot, f).split("\\").join("/")}`, content: readFileSync(f, "utf8") })),
      { path: DEFAULT_CONFIG.stylesheet, content: sheet.css },
      { path: CONFIG_FILE, content: `${JSON.stringify(DEFAULT_CONFIG, null, 2)}\n` },
      { path: WORKFLOW_FILE, content: workflow(o.cliVersion) },
      { path: "package.json", content: `${JSON.stringify({ name: o.name, private: true, scripts: { check: "shadgentic check" }, devDependencies: { [PACKAGE]: o.cliVersion } }, null, 2)}\n` },
      { path: ".gitignore", content: "node_modules/\n" },
    ]
  } finally {
    rmSync(dirname(specRoot), { recursive: true, force: true })
  }
}

/** Files an existing repository keeps as they are: its own package manifest and .gitignore. */
export const KEPT_IF_PRESENT = ["package.json", ".gitignore"]

/**
 * Every file setting the repository at `root` up writes, as `init` and Studio's setup pull request write
 * them: the init files (its own package manifest and .gitignore kept), then what an app needs, with
 * notes for what's left to do by hand.
 */
export function setupFiles(root: string, o: Omit<InitOptions, "target">): { files: { path: string; content: string }[]; kept: string[]; notes: string[] } {
  const kept = KEPT_IF_PRESENT.filter((p) => existsSync(join(root, p)))
  const app = appFiles(root, o)
  const ownFiles = initFiles(o).filter((f) => !kept.includes(f.path))
  return { files: [...ownFiles, ...app.files], kept: kept.filter((p) => !app.files.some((f) => f.path === p)), notes: app.notes }
}

export function init(o: InitOptions): { written: string[]; kept: string[]; notes: string[] } {
  const owned = [DEFAULT_CONFIG.specification, DEFAULT_CONFIG.stylesheet, CONFIG_FILE, WORKFLOW_FILE].filter((p) => existsSync(join(o.target, p)))
  if (owned.length) throw new Error(`${o.target} already has ${owned.join(", ")}; init never overwrites them`)
  const { files, kept, notes } = setupFiles(o.target, o)
  const written: string[] = [`${DEFAULT_CONFIG.specification}/`]
  for (const f of files) {
    mkdirSync(dirname(join(o.target, f.path)), { recursive: true })
    writeFileSync(join(o.target, f.path), f.content)
    if (!f.path.startsWith(`${DEFAULT_CONFIG.specification}/`)) written.push(f.path)
  }
  return { written, kept, notes }
}
