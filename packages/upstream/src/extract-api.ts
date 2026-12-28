// Static API extraction with the TypeScript compiler API. Reads exports, cva styling APIs
// (variant axes, values, defaults) and component prop types. Anything that cannot be read
// statically is reported as unresolved and never guessed.

import ts from "typescript"
import { canonicalize, digest, sha256Hex, type JsonValue } from "@shadgentic/contracts"

export interface Unresolved {
  where: string
  reason: string
}

export interface StylingApi {
  name: string
  baseClassSha256?: string
  variants: Record<string, string[]>
  defaultVariants: Record<string, string>
  compoundVariants: number
}

export interface ComponentApi {
  name: string
  propsType?: string
  /** Literal defaults from destructured props, for example `variant = "default"`. */
  defaults: Record<string, JsonValue>
}

export interface FileApi {
  exports: string[]
  stylingApis: StylingApi[]
  components: ComponentApi[]
  unresolved: Unresolved[]
}

const utf8 = (s: string) => new TextEncoder().encode(s)

function literal(node: ts.Expression): JsonValue | undefined {
  if (ts.isStringLiteralLike(node)) return node.text
  if (ts.isNumericLiteral(node)) return Number(node.text)
  if (ts.isPrefixUnaryExpression(node) && node.operator === ts.SyntaxKind.MinusToken && ts.isNumericLiteral(node.operand)) {
    return -Number(node.operand.text)
  }
  if (node.kind === ts.SyntaxKind.TrueKeyword) return true
  if (node.kind === ts.SyntaxKind.FalseKeyword) return false
  if (node.kind === ts.SyntaxKind.NullKeyword) return null
  return undefined
}

function keyOf(name: ts.PropertyName): string | undefined {
  if (ts.isIdentifier(name) || ts.isStringLiteral(name) || ts.isNumericLiteral(name)) return name.text
  return undefined
}

export function extractApi(fileName: string, text: string): FileApi {
  const sf = ts.createSourceFile(fileName, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
  const exports = new Set<string>()
  const stylingApis: StylingApi[] = []
  const components: ComponentApi[] = []
  const unresolved: Unresolved[] = []
  const at = (n: ts.Node) => `${fileName}:${sf.getLineAndCharacterOfPosition(n.getStart(sf)).line + 1}`
  const isExported = (n: ts.Node) => ts.getModifiers(n as ts.HasModifiers)?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword) ?? false

  const readCva = (name: string, call: ts.CallExpression) => {
    const api: StylingApi = { name, variants: {}, defaultVariants: {}, compoundVariants: 0 }
    const [base, options] = call.arguments
    if (base) {
      const v = literal(base)
      if (typeof v === "string") api.baseClassSha256 = sha256Hex(utf8(v))
      else unresolved.push({ where: at(base), reason: `cva base classes of ${name} are not a string literal` })
    }
    if (options && !ts.isObjectLiteralExpression(options)) unresolved.push({ where: at(options), reason: `cva options of ${name} are not an object literal` })
    if (options && ts.isObjectLiteralExpression(options)) {
      for (const prop of options.properties) {
        if (!ts.isPropertyAssignment(prop)) {
          unresolved.push({ where: at(prop), reason: `cva option of ${name} is not a plain property` })
          continue
        }
        const key = keyOf(prop.name)
        const init = prop.initializer
        if (key === "variants") {
          if (!ts.isObjectLiteralExpression(init)) {
            unresolved.push({ where: at(init), reason: `variants of ${name} are not an object literal` })
            continue
          }
          for (const axis of init.properties) {
            const axisName = ts.isPropertyAssignment(axis) ? keyOf(axis.name) : undefined
            if (!axisName || !ts.isPropertyAssignment(axis) || !ts.isObjectLiteralExpression(axis.initializer)) {
              unresolved.push({ where: at(axis), reason: `variant axis of ${name} cannot be read statically` })
              continue
            }
            const values: string[] = []
            for (const value of axis.initializer.properties) {
              const valueName = ts.isPropertyAssignment(value) ? keyOf(value.name) : undefined
              if (valueName === undefined) unresolved.push({ where: at(value), reason: `value of axis "${axisName}" in ${name} cannot be read statically` })
              else values.push(valueName)
            }
            api.variants[axisName] = values
          }
        } else if (key === "defaultVariants") {
          if (!ts.isObjectLiteralExpression(init)) {
            unresolved.push({ where: at(init), reason: `defaultVariants of ${name} are not an object literal` })
            continue
          }
          for (const d of init.properties) {
            const axis = ts.isPropertyAssignment(d) ? keyOf(d.name) : undefined
            const value = axis !== undefined && ts.isPropertyAssignment(d) ? literal(d.initializer) : undefined
            if (axis === undefined || typeof value !== "string") unresolved.push({ where: at(d), reason: `default of ${name} cannot be read statically` })
            else api.defaultVariants[axis] = value
          }
        } else if (key === "compoundVariants") {
          if (ts.isArrayLiteralExpression(init)) api.compoundVariants = init.elements.length
          else unresolved.push({ where: at(init), reason: `compoundVariants of ${name} are not an array literal` })
        } else {
          unresolved.push({ where: at(prop), reason: `unknown cva option "${key ?? "?"}" in ${name}` })
        }
      }
    }
    stylingApis.push(api)
  }

  const readComponent = (name: string, fn: ts.SignatureDeclarationBase) => {
    const api: ComponentApi = { name, defaults: {} }
    const param = fn.parameters[0]
    if (param?.type) api.propsType = param.type.getText(sf).replace(/\s+/g, " ")
    if (param && ts.isObjectBindingPattern(param.name)) {
      for (const el of param.name.elements) {
        if (!el.initializer || el.dotDotDotToken) continue
        const prop = el.propertyName ? keyOf(el.propertyName) : ts.isIdentifier(el.name) ? el.name.text : undefined
        const value = literal(el.initializer)
        if (prop === undefined || value === undefined) unresolved.push({ where: at(el), reason: `default of a ${name} prop is not a literal` })
        else api.defaults[prop] = value
      }
    }
    components.push(api)
  }

  for (const stmt of sf.statements) {
    if (ts.isExportDeclaration(stmt) && stmt.exportClause && ts.isNamedExports(stmt.exportClause)) {
      for (const el of stmt.exportClause.elements) exports.add(el.name.text)
    }
    if (ts.isFunctionDeclaration(stmt) && stmt.name) {
      if (isExported(stmt)) exports.add(stmt.name.text)
      if (/^[A-Z]/.test(stmt.name.text)) readComponent(stmt.name.text, stmt)
    }
    if (ts.isVariableStatement(stmt)) {
      for (const decl of stmt.declarationList.declarations) {
        if (!ts.isIdentifier(decl.name)) continue
        if (isExported(stmt)) exports.add(decl.name.text)
        const init = decl.initializer
        if (init && ts.isCallExpression(init) && ts.isIdentifier(init.expression) && init.expression.text === "cva") readCva(decl.name.text, init)
        if (init && (ts.isArrowFunction(init) || ts.isFunctionExpression(init)) && /^[A-Z]/.test(decl.name.text)) readComponent(decl.name.text, init)
      }
    }
    if (ts.isExportAssignment(stmt)) unresolved.push({ where: at(stmt), reason: "default export is not analyzed" })
  }

  const byName = <T extends { name: string }>(a: T, b: T) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0)
  return {
    exports: [...exports].sort(),
    stylingApis: stylingApis.sort(byName),
    components: components.sort(byName),
    unresolved,
  }
}

/** Canonical digest of an extraction result; locations are excluded so formatting moves do not count. */
export function apiDigest(api: FileApi): string {
  const { unresolved, ...rest } = api
  return digest({ ...rest, unresolved: unresolved.map((u) => u.reason) } as unknown as JsonValue)
}

export function canonicalApi(api: FileApi): string {
  return canonicalize(api as unknown as JsonValue)
}

export interface CvaConfig {
  name: string
  base: string
  variants: Record<string, Record<string, string>>
  defaultVariants: Record<string, string>
}

/**
 * The literal class strings of every cva styling API in a file, for static implementation
 * evidence. Returns undefined when any part is not a string literal; nothing is guessed.
 */
export function extractCvaConfigs(fileName: string, text: string): CvaConfig[] | undefined {
  const sf = ts.createSourceFile(fileName, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
  const out: CvaConfig[] = []
  let ok = true
  const objectOf = (n: ts.Expression | undefined) => (n && ts.isObjectLiteralExpression(n) ? n : undefined)
  for (const stmt of sf.statements) {
    if (!ts.isVariableStatement(stmt)) continue
    for (const decl of stmt.declarationList.declarations) {
      const init = decl.initializer
      if (!ts.isIdentifier(decl.name) || !init || !ts.isCallExpression(init) || !ts.isIdentifier(init.expression) || init.expression.text !== "cva") continue
      const [baseNode, optionsNode] = init.arguments
      const base = baseNode ? literal(baseNode) : ""
      const config: CvaConfig = { name: decl.name.text, base: typeof base === "string" ? base : "", variants: {}, defaultVariants: {} }
      if (typeof base !== "string") ok = false
      for (const prop of objectOf(optionsNode)?.properties ?? []) {
        if (!ts.isPropertyAssignment(prop)) { ok = false; continue }
        const key = keyOf(prop.name)
        const obj = objectOf(prop.initializer)
        if (key === "variants") {
          for (const axis of obj?.properties ?? []) {
            const axisName = ts.isPropertyAssignment(axis) ? keyOf(axis.name) : undefined
            const values = ts.isPropertyAssignment(axis) ? objectOf(axis.initializer) : undefined
            if (!axisName || !values) { ok = false; continue }
            config.variants[axisName] = {}
            for (const v of values.properties) {
              const valueName = ts.isPropertyAssignment(v) ? keyOf(v.name) : undefined
              const classes = valueName !== undefined && ts.isPropertyAssignment(v) ? literal(v.initializer) : undefined
              if (valueName === undefined || typeof classes !== "string") ok = false
              else config.variants[axisName]![valueName] = classes
            }
          }
        } else if (key === "defaultVariants") {
          for (const d of obj?.properties ?? []) {
            const axis = ts.isPropertyAssignment(d) ? keyOf(d.name) : undefined
            const value = axis !== undefined && ts.isPropertyAssignment(d) ? literal(d.initializer) : undefined
            if (axis === undefined || typeof value !== "string") ok = false
            else config.defaultVariants[axis] = value
          }
        } else ok = false
      }
      out.push(config)
    }
  }
  return ok ? out : undefined
}
