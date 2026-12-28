// Strict JSON parser (RFC 8259) that reports duplicate object keys, which JSON.parse
// silently resolves by keeping the last one. Pure TypeScript, so it runs unchanged in
// Node, browsers, Studio and the Figma plugin sandbox.

export type JsonValue = null | boolean | number | string | JsonValue[] | { [key: string]: JsonValue }

export interface JsonIssue {
  code: "SG-J001" | "SG-J002" | "SG-J003" | "SG-J004"
  message: string
  /** RFC 6901 pointer of the object holding the problem (SG-J002) or "" otherwise. */
  pointer: string
  /** UTF-16 offset into the source text. */
  offset: number
}

export type ParseResult = { ok: true; value: JsonValue } | { ok: false; issues: JsonIssue[] }

const MAX_DEPTH = 256

export function escapePointerToken(token: string): string {
  return token.replace(/~/g, "~0").replace(/\//g, "~1")
}

/**
 * Parses `text` strictly. Rejects a byte-order mark (SG-J003), lone UTF-16 surrogates
 * (SG-J004), duplicate keys (SG-J002) and any syntax error (SG-J001). Duplicate keys are
 * collected across the whole document; syntax errors stop parsing.
 */
export function parseStrictJson(text: string): ParseResult {
  if (text.charCodeAt(0) === 0xfeff) {
    return fail("SG-J003", "Byte-order mark is not allowed; files must be UTF-8 without BOM.", 0)
  }
  const issues: JsonIssue[] = []
  let i = 0

  function fail(code: JsonIssue["code"], message: string, offset: number): ParseResult {
    return { ok: false, issues: [{ code, message, pointer: "", offset }] }
  }
  class SyntaxFailure extends Error {
    code: JsonIssue["code"]
    offset: number
    constructor(code: JsonIssue["code"], message: string, offset: number) {
      super(message)
      this.code = code
      this.offset = offset
    }
  }
  const syntax = (message: string): never => {
    throw new SyntaxFailure("SG-J001", message, i)
  }

  const ws = () => {
    while (i < text.length) {
      const c = text.charCodeAt(i)
      if (c === 0x20 || c === 0x09 || c === 0x0a || c === 0x0d) i++
      else break
    }
  }

  const parseString = (): string => {
    const start = i
    i++ // opening quote
    let out = ""
    while (true) {
      if (i >= text.length) syntax("Unterminated string.")
      const c = text.charCodeAt(i)
      if (c === 0x22) {
        i++
        break
      }
      if (c < 0x20) syntax("Control character in string.")
      if (c === 0x5c) {
        const e = text[i + 1]
        i += 2
        switch (e) {
          case '"': out += '"'; break
          case "\\": out += "\\"; break
          case "/": out += "/"; break
          case "b": out += "\b"; break
          case "f": out += "\f"; break
          case "n": out += "\n"; break
          case "r": out += "\r"; break
          case "t": out += "\t"; break
          case "u": {
            const hex = text.slice(i, i + 4)
            if (!/^[0-9a-fA-F]{4}$/.test(hex)) syntax("Invalid unicode escape.")
            out += String.fromCharCode(parseInt(hex, 16))
            i += 4
            break
          }
          default:
            syntax("Invalid escape sequence.")
        }
        continue
      }
      out += text[i]
      i++
    }
    if (hasLoneSurrogate(out)) {
      throw new SyntaxFailure("SG-J004", "String contains a lone UTF-16 surrogate.", start)
    }
    return out
  }

  const parseNumber = (): number => {
    const m = /^-?(0|[1-9]\d*)(\.\d+)?([eE][+-]?\d+)?/.exec(text.slice(i))
    if (!m) syntax("Invalid number.")
    i += m![0].length
    const n = Number(m![0])
    if (!Number.isFinite(n)) syntax("Number is not finite.")
    return n
  }

  const parseValue = (pointer: string, depth: number): JsonValue => {
    if (depth > MAX_DEPTH) syntax("Maximum nesting depth exceeded.")
    ws()
    const c = text[i]
    if (c === "{") {
      i++
      const obj: { [key: string]: JsonValue } = {}
      const seen = new Set<string>()
      ws()
      if (text[i] === "}") {
        i++
        return obj
      }
      while (true) {
        ws()
        if (text[i] !== '"') syntax("Expected object key.")
        const keyOffset = i
        const key = parseString()
        if (seen.has(key)) {
          issues.push({
            code: "SG-J002",
            message: `Duplicate object key "${key}".`,
            pointer: `${pointer}/${escapePointerToken(key)}`,
            offset: keyOffset,
          })
        }
        seen.add(key)
        ws()
        if (text[i] !== ":") syntax("Expected ':'.")
        i++
        const value = parseValue(`${pointer}/${escapePointerToken(key)}`, depth + 1)
        // defineProperty keeps "__proto__" as an ordinary own key.
        Object.defineProperty(obj, key, { value, enumerable: true, writable: true, configurable: true })
        ws()
        if (text[i] === ",") {
          i++
          continue
        }
        if (text[i] === "}") {
          i++
          return obj
        }
        syntax("Expected ',' or '}'.")
      }
    }
    if (c === "[") {
      i++
      const arr: JsonValue[] = []
      ws()
      if (text[i] === "]") {
        i++
        return arr
      }
      while (true) {
        arr.push(parseValue(`${pointer}/${arr.length}`, depth + 1))
        ws()
        if (text[i] === ",") {
          i++
          continue
        }
        if (text[i] === "]") {
          i++
          return arr
        }
        syntax("Expected ',' or ']'.")
      }
    }
    if (c === '"') return parseString()
    if (c === "-" || (c !== undefined && c >= "0" && c <= "9")) return parseNumber()
    for (const [lit, val] of [["true", true], ["false", false], ["null", null]] as const) {
      if (text.startsWith(lit, i)) {
        i += lit.length
        return val
      }
    }
    return syntax("Unexpected token.")
  }

  try {
    const value = parseValue("", 0)
    ws()
    if (i !== text.length) syntax("Unexpected trailing content.")
    return issues.length ? { ok: false, issues } : { ok: true, value }
  } catch (error) {
    if (error instanceof SyntaxFailure) return fail(error.code, error.message, error.offset)
    throw error
  }
}

export function hasLoneSurrogate(s: string): boolean {
  for (let k = 0; k < s.length; k++) {
    const c = s.charCodeAt(k)
    if (c >= 0xd800 && c <= 0xdbff) {
      const next = s.charCodeAt(k + 1)
      if (next >= 0xdc00 && next <= 0xdfff) k++
      else return true
    } else if (c >= 0xdc00 && c <= 0xdfff) return true
  }
  return false
}
