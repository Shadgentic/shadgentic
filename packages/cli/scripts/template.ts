// Build step: the template a company repository starts from, made from the reference specification.
import { rmSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { makeTemplate } from "../src/template.ts"

const out = fileURLToPath(new URL("../template", import.meta.url))
rmSync(out, { recursive: true, force: true })
makeTemplate(fileURLToPath(new URL("../../specification", import.meta.url)), out)
process.stdout.write(`Template written to ${out}\n`)
