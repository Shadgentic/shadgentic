// An app's side of Shadgentic: components.json with the registry, `cn`, the packages, the stylesheet
// imported into its global CSS, and `shadgentic add`'s arguments for the shadcn CLI.

import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { beforeAll, describe, expect, it } from "vitest"
import { addArgs, appCss, appFiles, componentsJson, isNextDefaultCss, REMOVE_NOTE } from "../src/app.ts"
import { check, init, makeTemplate } from "../src/index.ts"

// create-next-app's globals.css, as written by create-next-app 16.
const NEXT_CSS = `@import "tailwindcss";

:root {
  --background: #ffffff;
  --foreground: #171717;
}

@theme inline {
  --color-background: var(--background);
  --color-foreground: var(--foreground);
  --font-sans: var(--font-geist-sans);
  --font-mono: var(--font-geist-mono);
}

@media (prefers-color-scheme: dark) {
  :root {
    --background: #0a0a0a;
    --foreground: #ededed;
  }
}

body {
  background: var(--background);
  color: var(--foreground);
  font-family: Arial, Helvetica, sans-serif;
}
`

function app(files: Record<string, string>): string {
  const root = mkdtempSync(join(tmpdir(), "sg-app-"))
  for (const [path, content] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true })
    writeFileSync(join(root, path), content)
  }
  return root
}
const byPath = (files: { path: string; content: string }[]) => Object.fromEntries(files.map((f) => [f.path, f.content]))

describe("components.json", () => {
  it("is written for an app without one, pointing at its global CSS and the registry", () => {
    const json = JSON.parse(componentsJson(app({ "app/globals.css": "" }), "base-nova")!.content)
    expect(json).toMatchObject({ style: "base-nova", tailwind: { css: "app/globals.css" }, aliases: { ui: "@/components/ui", utils: "@/lib/utils" }, registries: { "@shadgentic": "https://shadgentic.com/r/{style}/{name}.json" } })
    expect(JSON.parse(componentsJson(app({ "src/app/globals.css": "" }))!.content)).toMatchObject({ style: "radix-nova", tailwind: { css: "src/app/globals.css" } })
  })

  it("gets the registry added to the app's own, keeping everything else in order, and is left alone once it has it", () => {
    const own = { $schema: "x", style: "new-york", aliases: { ui: "~/ui" }, registries: { "@acme": "https://acme.test/{name}.json" }, iconLibrary: "lucide" }
    const out = componentsJson(app({ "components.json": JSON.stringify(own) }))!
    const json = JSON.parse(out.content)
    expect(Object.keys(json)).toEqual(Object.keys(own))
    expect(json).toEqual({ ...own, registries: { "@acme": "https://acme.test/{name}.json", "@shadgentic": "https://shadgentic.com/r/{style}/{name}.json" } })
    expect(componentsJson(app({ "components.json": out.content }))).toBeUndefined()
  })
})

describe("an app's files", () => {
  it("replaces create-next-app's untouched globals.css, adds cn and the packages", () => {
    expect(isNextDefaultCss(NEXT_CSS)).toBe(true)
    const root = app({ "package.json": '{ "name": "my-app", "dependencies": { "clsx": "^2.0.0" } }', "src/app/globals.css": NEXT_CSS })
    const out = appFiles(root, { cliVersion: "0.1.7" })
    const files = byPath(out.files)
    expect(Object.keys(files).sort()).toEqual(["components.json", "package.json", "src/app/globals.css", "src/lib/utils.ts"])
    expect(files["src/app/globals.css"]).toBe(appCss("../../styles/shadgentic.css"))
    expect(files["src/lib/utils.ts"]).toContain("export function cn(")
    const pkg = JSON.parse(files["package.json"]!)
    // A package the app already has keeps its version.
    expect(pkg.dependencies).toMatchObject({ clsx: "^2.0.0", "tailwind-merge": expect.any(String), "tw-animate-css": expect.any(String), shadcn: expect.any(String), "class-variance-authority": expect.any(String), "lucide-react": expect.any(String) })
    expect(pkg.devDependencies).toEqual({ shadgentic: "0.1.7" })
    expect(out.notes).toEqual([])
  })

  it("only imports the stylesheet into a global CSS file of the app's own, and says what to remove", () => {
    const css = `@import "tailwindcss";\n@import "tw-animate-css";\n\n:root {\n  --radius: 0.625rem;\n}\n`
    const root = app({ "package.json": "{}", "app/globals.css": css, "lib/utils.ts": "export const cn = () => ''\n", "components.json": JSON.stringify({ style: "radix-nova", tailwind: { css: "app/globals.css" } }) })
    const out = appFiles(root, { cliVersion: "0.1.7" })
    const files = byPath(out.files)
    expect(files["app/globals.css"]).toBe(`@import "tailwindcss";\n@import "../styles/shadgentic.css";\n@import "tw-animate-css";\n\n:root {\n  --radius: 0.625rem;\n}\n`)
    // Its own cn stays.
    expect(files["lib/utils.ts"]).toBeUndefined()
    expect(out.notes).toEqual([REMOVE_NOTE])
    writeFileSync(join(root, "app/globals.css"), files["app/globals.css"]!)
    writeFileSync(join(root, "components.json"), files["components.json"]!)
    writeFileSync(join(root, "package.json"), files["package.json"]!)
    expect(appFiles(root, { cliVersion: "0.1.7" })).toEqual({ files: [], notes: [] })
  })

  it("writes nothing for a repository that isn't an app", () => {
    expect(appFiles(app({ "package.json": "{}" }), { cliVersion: "0.1.7" })).toEqual({ files: [], notes: [] })
    expect(appFiles(app({ "README.md": "#" }), { cliVersion: "0.1.7" })).toEqual({ files: [], notes: [] })
  })

  it("is written by init, and the app checks clean", { timeout: 60_000 }, () => {
    const template = mkdtempSync(join(tmpdir(), "sg-template-"))
    makeTemplate(new URL("../../specification", import.meta.url).pathname, template)
    const root = app({ "package.json": '{ "name": "my-app" }', "src/app/globals.css": NEXT_CSS })
    const out = init({ template, target: root, name: "my-app", cliVersion: "0.1.7", style: "base-nova" })
    expect(out.written).toEqual(expect.arrayContaining(["components.json", "package.json", "src/app/globals.css", "src/lib/utils.ts", "styles/shadgentic.css"]))
    expect(out.kept).toEqual([])
    expect(JSON.parse(readFileSync(join(root, "components.json"), "utf8")).style).toBe("base-nova")
    expect(check(root).ok).toBe(true)
  })
})

describe("shadgentic add", () => {
  it("adds Shadgentic's components with the shadcn CLI, with or without the prefix", () => {
    expect(addArgs(["button", "@shadgentic/card"])).toEqual(["--yes", "shadcn@latest", "add", "@shadgentic/button", "@shadgentic/card"])
    expect(addArgs(["dialog"], { yes: true })).toEqual(["--yes", "shadcn@latest", "add", "@shadgentic/dialog", "--yes"])
    expect(() => addArgs([])).toThrow(/Name the components/)
    expect(() => addArgs(["@acme/button"])).toThrow(/not a component name/)
    expect(() => addArgs(["../x"])).toThrow(/not a component name/)
  })
})
