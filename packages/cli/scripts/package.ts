// Builds the public npm package `shadgentic` into publish/ (untracked): the CLI bundled into one file
// with the internal packages it uses, the template, the component data, the skills for AI agents, a README, the licence and the
// notices for the third-party material it carries. The workspace package stays @shadgentic/cli.
//
//   node scripts/package.ts        then: cd publish && npm publish --access public

import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { dirname, join, resolve } from "node:path"
import { fileURLToPath } from "node:url"
import { build } from "esbuild"
import { makeTemplate } from "../src/template.ts"
import { adoptData } from "./adopt-data.ts"

const here = fileURLToPath(new URL("..", import.meta.url))
const repo = join(here, "../..")
const out = join(here, "publish")
const cli = JSON.parse(readFileSync(join(here, "package.json"), "utf8")) as { version: string }

rmSync(out, { recursive: true, force: true })
mkdirSync(out, { recursive: true })

const bundle = await build({
  entryPoints: [join(here, "src/cli.ts")],
  outfile: join(out, "dist/cli.js"),
  bundle: true,
  platform: "node",
  format: "esm",
  target: "node20",
  metafile: true,
  legalComments: "none",
  // ajv is CommonJS; its require() calls need a require in an ES module.
  banner: { js: 'import { createRequire as __sgRequire } from "node:module";\nconst require = __sgRequire(import.meta.url);' },
})

makeTemplate(join(repo, "packages/specification"), join(out, "template"))
writeFileSync(join(out, "adopt-data.json"), `${JSON.stringify(await adoptData())}\n`)
cpSync(join(repo, "LICENSES/MIT.txt"), join(out, "LICENSE"))
cpSync(join(here, "skills"), join(out, "skills"), { recursive: true })

// Third-party packages in the bundle, from esbuild's inputs, with their licence files.
const packages = new Map<string, string>()
for (const input of Object.keys(bundle.metafile.inputs)) {
  const m = /node_modules\/((?:@[^/]+\/)?[^/]+)\//.exec(input.replace(/^.*node_modules\/\.pnpm\/[^/]+\//, ""))
  if (!m || m[1]!.startsWith("@shadgentic/")) continue
  const dir = input.slice(0, input.lastIndexOf(`node_modules/${m[1]}/`) + `node_modules/${m[1]}/`.length)
  // esbuild reports inputs relative to the directory it ran in.
  packages.set(m[1]!, resolve(dir))
}
const licence = (dir: string) => {
  for (const f of ["LICENSE", "LICENSE.md", "LICENSE.txt", "license", "LICENCE"]) {
    try {
      return readFileSync(join(dir, f), "utf8").trim()
    } catch {
      // try the next name
    }
  }
  throw new Error(`no licence file in ${dir}`)
}
const shadcn = /## shadcn\/ui — MIT\n\n```text\n([\s\S]*?)```/.exec(readFileSync(join(repo, "THIRD_PARTY_NOTICES.md"), "utf8"))![1]!.trim()
const sections = [...packages]
  .sort(([a], [b]) => a.localeCompare(b))
  .map(([name, dir]) => {
    const pkg = JSON.parse(readFileSync(join(dir, "package.json"), "utf8")) as { version: string; license: string }
    return `## ${name}@${pkg.version} — ${pkg.license}\n\nBundled into \`dist/cli.js\`.\n\n\`\`\`text\n${licence(dir)}\n\`\`\``
  })
writeFileSync(
  join(out, "THIRD_PARTY_NOTICES.md"),
  [
    "# Third-party notices",
    "",
    "The `shadgentic` package is MIT-licensed (`LICENSE`). It also carries the third-party material below.",
    "",
    `## shadcn/ui — MIT\n\nThe component sources in \`adopt-data.json\` derive from shadcn/ui (base-nova and radix-nova).\n\n\`\`\`text\n${shadcn}\n\`\`\``,
    ...sections,
    "",
  ].join("\n\n"),
)

writeFileSync(
  join(out, "README.md"),
  `# shadgentic

The command line for [Shadgentic](https://shadgentic.com): a design system kept in sync between Figma and code.

\`\`\`bash
npx shadgentic init my-app     # create a Next.js app with Shadgentic and a starter page
npx shadgentic init .          # add Shadgentic to the app in this folder
npx shadgentic add dialog      # add components from the Shadgentic registry
npx shadgentic check           # contracts, stylesheet and recorded Figma state agree
npx shadgentic adopt --write   # move a shadcn/ui project's components onto Shadgentic, keeping your changes
npx shadgentic login           # sign in to Studio in your browser
npx shadgentic propose         # propose your component and stylesheet changes as token changes: your own pull request, reviewed in Studio
npx shadgentic skills          # write Shadgentic's skills for AI agents into the project (.claude/skills)
\`\`\`

Documentation: https://shadgentic.com/docs/cli. Needs Node.js 20 or later and git.
`,
)

writeFileSync(
  join(out, "package.json"),
  `${JSON.stringify(
    {
      name: "shadgentic",
      version: cli.version,
      description: "Shadgentic's command line: set up a design system kept in sync between Figma and code, check it, and propose changes for review.",
      license: "MIT",
      homepage: "https://shadgentic.com",
      type: "module",
      bin: { shadgentic: "dist/cli.js" },
      files: ["dist", "template", "skills", "adopt-data.json", "LICENSE", "THIRD_PARTY_NOTICES.md", "README.md"],
      engines: { node: ">=20" },
      keywords: ["design-system", "figma", "shadcn", "tokens", "tailwind"],
    },
    null,
    2,
  )}\n`,
)
mkdirSync(dirname(join(out, "dist/cli.js")), { recursive: true })
process.stdout.write(`shadgentic@${cli.version} packaged in ${out}: bundled ${packages.size} third-party package(s): ${[...packages.keys()].sort().join(", ")}\n`)
