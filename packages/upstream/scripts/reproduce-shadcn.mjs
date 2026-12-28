// Reproduces apps/v4 build-registry.mts output for styles/base-nova/ui/<name>.tsx at the
// pinned upstream commit, mirroring: getCachedStyledContent -> copyUIToStyles. A name with a slash
// is a path under registry/bases/base (a registry hook or lib, e.g. hooks/use-highlighted-code.ts):
// the build styles every .ts and .tsx file the same way (stage A only; copyUIToStyles copies ui/).
// Usage: node reproduce.mjs <upstream apps/v4 dir> <out dir> <name>...
import { createHash } from "node:crypto"
import { readFileSync, writeFileSync } from "node:fs"
import { createRequire } from "node:module"
import path from "node:path"
import { pathToFileURL } from "node:url"

const [v4, outDir, ...names] = process.argv.slice(2)
process.chdir(v4)
const require = createRequire(path.join(v4, "package.json"))
const load = (id) => import(pathToFileURL(require.resolve(id)).href)
const { createStyleMap, transformStyle, transformIcons } = await load("shadcn/utils")
const prettierModule = await load("prettier")
const prettier = prettierModule.resolveConfig ? prettierModule : prettierModule.default
const tsMorphModule = await load("ts-morph")
const { Project, ScriptKind } = tsMorphModule.Project ? tsMorphModule : tsMorphModule.default

const styleName = "base-nova"
const baseName = "base"
const config = (await prettier.resolveConfig(path.join(process.cwd(), "package.json"))) ?? {}
const format = (content, filepath) => prettier.format(content, { ...config, filepath })
const rewrite = (c) =>
  c
    .replaceAll(`@/registry/${styleName}/ui/`, `@/styles/${styleName}/ui/`)
    .replaceAll(`@/registry/${styleName}/lib/utils`, `@/lib/utils`)
    .replaceAll(`@/registry/${styleName}/hooks/use-mobile`, `@/hooks/use-mobile`)
    .replaceAll(`@/registry/${styleName}/lib/`, `@/lib/`)
    .replaceAll(`@/registry/${styleName}/hooks/`, `@/hooks/`)
const iconProject = new Project({ compilerOptions: {} })
async function applyIconTransform(content, filename) {
  if (!content.includes("IconPlaceholder")) return content
  const sourceFile = iconProject.createSourceFile(filename, content, { scriptKind: ScriptKind.TSX, overwrite: true })
  await transformIcons({ filename, raw: content, sourceFile, config: { iconLibrary: "lucide" } })
  return sourceFile.getText()
}

const styleMap = createStyleMap(readFileSync("registry/styles/style-nova.css", "utf8"))
const sha = (s) => createHash("sha256").update(s).digest("hex")
const results = {}
for (const name of names) {
  const file = name.includes("/") ? name : `ui/${name}.tsx`
  const out = name.includes("/") ? path.basename(name) : `${name}.tsx`
  const source = readFileSync(`registry/bases/${baseName}/${file}`, "utf8")
  let t = await transformStyle(source, { styleMap })
  t = t.replace(new RegExp(`@/registry/bases/${baseName}/`, "g"), `@/registry/${styleName}/`)
  t = await format(t, path.join(process.cwd(), `registry/${styleName}`, file))
  // Stage A: temporary registry output, which the served registry item is built from.
  writeFileSync(path.join(outDir, "registry", out), t)
  const registrySha256 = sha(t)
  t = rewrite(t)
  t = await applyIconTransform(t, path.basename(file))
  t = await format(t, path.join(process.cwd(), "styles", styleName, file))
  writeFileSync(path.join(outDir, out), t)
  // Stage B: persistent styles/<style>/ui output.
  results[name] = { sourceSha256: sha(source), registrySha256, stylesSha256: sha(t) }
}
console.log(JSON.stringify({ styleSha256: sha(readFileSync("registry/styles/style-nova.css")), results }, null, 2))
