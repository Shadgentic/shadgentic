// Minimal RFC 6902 JSON Patch (add, remove, replace, test) over RFC 6901 pointers.
// Test infrastructure only: used to materialize fixture cases from shared bases.
// Never imported by package source.

import { isDeepStrictEqual } from "node:util"
import type { JsonValue } from "@shadgentic/contracts"

export type PatchOperation =
  | { op: "add" | "replace" | "test"; path: string; value: JsonValue }
  | { op: "remove"; path: string }

export class PatchError extends Error {}

// Keys that could reach Object.prototype through assignment or lookup.
const FORBIDDEN_SEGMENTS = new Set(["__proto__", "constructor", "prototype"])
const ARRAY_INDEX = /^(0|[1-9]\d*)$/

export function parsePointer(pointer: string): string[] {
  if (pointer === "") return []
  if (!pointer.startsWith("/")) throw new PatchError(`Invalid JSON Pointer "${pointer}": must be empty or start with "/".`)
  return pointer
    .slice(1)
    .split("/")
    .map((raw) => {
      if (/~(?![01])/.test(raw)) throw new PatchError(`Invalid escape in JSON Pointer "${pointer}".`)
      const segment = raw.replace(/~1/g, "/").replace(/~0/g, "~")
      if (FORBIDDEN_SEGMENTS.has(segment)) throw new PatchError(`Forbidden segment "${segment}" in "${pointer}".`)
      return segment
    })
}

type Container = JsonValue[] | { [key: string]: JsonValue }

function isContainer(v: JsonValue | undefined): v is Container {
  return typeof v === "object" && v !== null
}

/** Resolves the parent container of `path`; throws on any missing or non-container step. */
function parentOf(doc: JsonValue, segments: string[], pointer: string): Container {
  let node: JsonValue = doc
  for (const s of segments.slice(0, -1)) {
    const next: JsonValue | undefined = Array.isArray(node)
      ? ARRAY_INDEX.test(s) ? node[Number(s)] : undefined
      : isContainer(node) && Object.hasOwn(node, s) ? (node as Record<string, JsonValue>)[s] : undefined
    if (!isContainer(next)) throw new PatchError(`Path "${pointer}" does not resolve.`)
    node = next
  }
  if (!isContainer(node)) throw new PatchError(`Path "${pointer}" does not resolve.`)
  return node
}

function getAt(doc: JsonValue, segments: string[], pointer: string): JsonValue {
  if (segments.length === 0) return doc
  const parent = parentOf(doc, segments, pointer)
  const last = segments[segments.length - 1]!
  if (Array.isArray(parent)) {
    if (!ARRAY_INDEX.test(last) || Number(last) >= parent.length) throw new PatchError(`Path "${pointer}" does not resolve.`)
    return parent[Number(last)]!
  }
  if (!Object.hasOwn(parent, last)) throw new PatchError(`Path "${pointer}" does not resolve.`)
  return parent[last]!
}

/** Applies operations to a deep copy of `doc`. Any failing operation aborts the whole patch. */
export function applyPatch(doc: JsonValue, operations: readonly PatchOperation[]): JsonValue {
  let result: JsonValue = structuredClone(doc)
  for (const operation of operations) {
    const segments = parsePointer(operation.path)
    const value = "value" in operation ? structuredClone(operation.value) : undefined
    if (operation.op === "test") {
      if (!isDeepStrictEqual(getAt(result, segments, operation.path), value)) throw new PatchError(`Test failed at "${operation.path}".`)
      continue
    }
    if (segments.length === 0) {
      if (operation.op === "remove") throw new PatchError("Cannot remove the document root.")
      result = value!
      continue
    }
    const parent = parentOf(result, segments, operation.path)
    const last = segments[segments.length - 1]!
    if (Array.isArray(parent)) {
      const index = last === "-" && operation.op === "add" ? parent.length : ARRAY_INDEX.test(last) ? Number(last) : NaN
      const limit = operation.op === "add" ? parent.length : parent.length - 1
      if (!Number.isInteger(index) || index > limit) throw new PatchError(`Array index "${last}" is out of range at "${operation.path}".`)
      if (operation.op === "add") parent.splice(index, 0, value!)
      else if (operation.op === "remove") parent.splice(index, 1)
      else parent[index] = value!
    } else {
      const exists = Object.hasOwn(parent, last)
      if ((operation.op === "remove" || operation.op === "replace") && !exists) {
        throw new PatchError(`Path "${operation.path}" does not resolve.`)
      }
      if (operation.op === "remove") delete parent[last]
      // defineProperty creates an own data property and never invokes inherited setters.
      else Object.defineProperty(parent, last, { value, enumerable: true, writable: true, configurable: true })
    }
  }
  return result
}
