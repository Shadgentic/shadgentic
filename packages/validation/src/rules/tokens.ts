// Token semantics: references, cycles, types, axis coverage and expression typing.
// Coverage is checked per token over the token's own axes only, never over the full
// configuration Cartesian product.

import type { RuleContext, Token } from "../context.ts"
import { ExpressionTyper } from "./expressions.ts"

const TOKEN_AXIS_KINDS = new Set(["token-mode", "color-mode"])

type Value = NonNullable<Token["value"]>

export function checkTokens(ctx: RuleContext): void {
  const typer = new ExpressionTyper(ctx)

  for (const [id, { value: token, path, pointer }] of ctx.tokens) {
    const axes = token.axes ?? []

    if (token.value) {
      if (axes.length > 0) {
        ctx.report({
          code: "SG-T012",
          path,
          pointer: `${pointer}/axes`,
          entityId: id,
          message: "A token with a single value must not declare axes; use `values` instead.",
        })
      }
      checkValue(ctx, typer, token, token.value, path, `${pointer}/value`)
      continue
    }

    const values = token.values ?? []
    values.forEach((v, i) => checkValue(ctx, typer, token, v.value, path, `${pointer}/values/${i}/value`))

    let axesUsable = true
    axes.forEach((axisId, i) => {
      const axis = ctx.axes.get(axisId)
      if (!axis) {
        axesUsable = false
        ctx.report({ code: "SG-T004", path, pointer: `${pointer}/axes/${i}`, entityId: id, message: `Unknown axis "${axisId}".` })
      } else if (!TOKEN_AXIS_KINDS.has(axis.value.kind)) {
        axesUsable = false
        ctx.report({
          code: "SG-T005",
          path,
          pointer: `${pointer}/axes/${i}`,
          entityId: id,
          message: `Axis "${axisId}" is a ${axis.value.kind} axis; tokens vary only over token-mode or color-mode axes.`,
        })
      }
    })
    if (axes.length > 1) {
      ctx.report({
        code: "SG-T009",
        path,
        pointer: `${pointer}/axes`,
        entityId: id,
        message: "The contract model allows several axes, but validator 0.1 resolves only one.",
      })
      continue
    }
    if (!axesUsable || axes.length === 0) {
      if (axes.length === 0) {
        ctx.report({
          code: "SG-T006",
          path,
          pointer: `${pointer}/axes`,
          entityId: id,
          message: "A token with `values` must declare the axis it varies over.",
        })
      }
      continue
    }

    const axisId = axes[0]!
    const seen = new Map<string, number>()
    values.forEach((v, i) => {
      const keys = Object.keys(v.select)
      const selected = v.select[axisId]
      if (keys.length !== 1 || selected === undefined) {
        ctx.report({
          code: "SG-T006",
          path,
          pointer: `${pointer}/values/${i}/select`,
          entityId: id,
          expected: axisId,
          observed: keys.join(", "),
          message: `Selection must name exactly the token's axis "${axisId}".`,
        })
        return
      }
      if (ctx.axisOfValue.get(selected) !== axisId) {
        ctx.report({
          code: "SG-T006",
          path,
          pointer: `${pointer}/values/${i}/select`,
          entityId: id,
          message: `"${selected}" is not a value of axis "${axisId}".`,
        })
        return
      }
      if (seen.has(selected)) {
        ctx.report({
          code: "SG-T008",
          path,
          pointer: `${pointer}/values/${i}/select`,
          entityId: id,
          message: `"${selected}" is already covered by values/${seen.get(selected)}.`,
        })
      } else seen.set(selected, i)
    })
    for (const axisValue of ctx.axes.get(axisId)!.value.values) {
      if (!seen.has(axisValue.id)) {
        ctx.report({
          code: "SG-T007",
          path,
          pointer: `${pointer}/values`,
          entityId: id,
          message: `No value for "${axisValue.id}".`,
        })
      }
    }
  }

  reportCycles(ctx)
}

function checkValue(ctx: RuleContext, typer: ExpressionTyper, token: Token, value: Value, path: string, pointer: string) {
  if ("alias" in value) {
    const target = ctx.tokens.get(value.alias)
    if (!target) {
      ctx.report({ code: "SG-T001", path, pointer: `${pointer}/alias`, entityId: token.id, message: `Unknown token "${value.alias}".` })
    } else if (target.value.type !== token.type) {
      ctx.report({
        code: "SG-T003",
        path,
        pointer: `${pointer}/alias`,
        entityId: token.id,
        expected: token.type,
        observed: target.value.type,
        message: `Alias target "${value.alias}" has type ${target.value.type}.`,
      })
    }
    return
  }
  if ("literal" in value) {
    const t = typer.typeOf(value.literal, undefined, path, pointer)
    if (t && t.type !== token.type) {
      ctx.report({
        code: "SG-T010",
        path,
        pointer: `${pointer}/literal`,
        entityId: token.id,
        expected: token.type,
        observed: t.type,
        message: `Literal of kind ${t.type} on a ${token.type} token.`,
      })
    }
    if ("color" in value.literal) checkColor(ctx, token, value.literal.color, path, `${pointer}/literal/color`)
    return
  }
  const t = typer.typeOf(value.derive, (d) => ctx.report({ ...d, entityId: token.id }), path, `${pointer}/derive`)
  if (t && t.type !== token.type) {
    ctx.report({
      code: "SG-X003",
      path,
      pointer: `${pointer}/derive`,
      entityId: token.id,
      expected: token.type,
      observed: t.type,
      message: `Expression yields ${t.type} on a ${token.type} token.`,
    })
  }
}

function checkColor(
  ctx: RuleContext,
  token: Token,
  color: { space: "srgb" | "oklch"; components: number[] },
  path: string,
  pointer: string,
) {
  const [a, , c] = color.components as [number, number, number]
  const bad =
    color.space === "srgb"
      ? color.components.findIndex((n) => n > 1)
      : a > 1
        ? 0
        : c >= 360
          ? 2
          : -1
  if (bad >= 0) {
    ctx.report({
      code: "SG-T011",
      path,
      pointer: `${pointer}/components/${bad}`,
      entityId: token.id,
      observed: String(color.components[bad]),
      message:
        color.space === "srgb" ? "sRGB components must be within [0, 1]." : "OKLCH lightness must be ≤ 1 and hue < 360.",
    })
  }
}

/** Reference graph over aliases and expression refs, all values combined (conservative). */
function referencesOf(token: Token): string[] {
  const out: string[] = []
  const visit = (node: unknown): void => {
    if (Array.isArray(node)) node.forEach(visit)
    else if (node && typeof node === "object") {
      for (const [k, v] of Object.entries(node)) {
        if ((k === "alias" || k === "ref") && typeof v === "string") out.push(v)
        else visit(v)
      }
    }
  }
  visit(token.value ?? token.values)
  return out
}

/** Tarjan's SCC, iterated in id order for deterministic output. */
function reportCycles(ctx: RuleContext): void {
  const ids = [...ctx.tokens.keys()].sort()
  const edges = new Map(ids.map((id) => [id, [...new Set(referencesOf(ctx.tokens.get(id)!.value))].filter((t) => ctx.tokens.has(t)).sort()]))
  const index = new Map<string, number>()
  const low = new Map<string, number>()
  const stack: string[] = []
  const onStack = new Set<string>()
  let counter = 0

  const strong = (v: string): void => {
    index.set(v, counter)
    low.set(v, counter++)
    stack.push(v)
    onStack.add(v)
    for (const w of edges.get(v)!) {
      if (!index.has(w)) {
        strong(w)
        low.set(v, Math.min(low.get(v)!, low.get(w)!))
      } else if (onStack.has(w)) low.set(v, Math.min(low.get(v)!, index.get(w)!))
    }
    if (low.get(v) === index.get(v)) {
      const scc: string[] = []
      let w: string
      do {
        w = stack.pop()!
        onStack.delete(w)
        scc.push(w)
      } while (w !== v)
      if (scc.length > 1 || edges.get(v)!.includes(v)) {
        const members = scc.sort()
        const first = ctx.tokens.get(members[0]!)!
        ctx.report({
          code: "SG-T002",
          path: first.path,
          pointer: first.pointer,
          entityId: members[0],
          message: `Reference cycle: ${members.join(", ")}.`,
        })
      }
    }
  }
  for (const id of ids) if (!index.has(id)) strong(id)
}
