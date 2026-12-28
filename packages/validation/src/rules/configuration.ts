// Configuration axes and named configurations.
// Resolution precedence (docs/specs/configuration-resolution.md): a configuration's own
// selection, then the nearest ancestor's selection through `extends`, then the axis
// default. Only implementation and token-mode axes are selected; color-mode is switched
// at runtime and context axes are set per instance.

import { escapePointerToken } from "@shadgentic/contracts"
import { extendsChain, resolveSelection, SELECTABLE_AXIS_KINDS as SELECTABLE } from "@shadgentic/tokens"
import type { RuleContext } from "../context.ts"

export function checkConfiguration(ctx: RuleContext): void {
  // Configuration resolution has one implementation, in @shadgentic/tokens.
  const configurations = new Map([...ctx.configurations].map(([id, c]) => [id, c.value]))
  const axes = new Map([...ctx.axes].map(([id, a]) => [id, a.value]))
  for (const [axisId, { value: axis, path, pointer }] of ctx.axes) {
    if (axis.default !== undefined && ctx.axisOfValue.get(axis.default) !== axisId) {
      ctx.report({
        code: "SG-K001",
        path,
        pointer: `${pointer}/default`,
        entityId: axisId,
        message: `Default "${axis.default}" is not a value of axis "${axisId}".`,
      })
    }
  }

  for (const [configId, { value: config, path, pointer }] of ctx.configurations) {
    for (const [axisId, valueId] of Object.entries(config.select)) {
      const at = `${pointer}/select/${escapePointerToken(axisId)}`
      const axis = ctx.axes.get(axisId)
      if (!axis) {
        ctx.report({ code: "SG-K002", path, pointer: at, entityId: configId, message: `Unknown axis "${axisId}".` })
        continue
      }
      if (!SELECTABLE.has(axis.value.kind)) {
        ctx.report({
          code: "SG-K004",
          path,
          pointer: at,
          entityId: configId,
          message: `Axis "${axisId}" is a ${axis.value.kind} axis and cannot be selected.`,
        })
      }
      if (ctx.axisOfValue.get(valueId!) !== axisId) {
        ctx.report({
          code: "SG-K003",
          path,
          pointer: at,
          entityId: configId,
          message: `"${valueId}" is not a value of axis "${axisId}".`,
        })
      }
    }

    const chain = extendsChain(configurations, configId)
    if (chain.error === "unknown") {
      ctx.report({
        code: "SG-K005",
        path,
        pointer: `${pointer}/extends`,
        entityId: configId,
        message: `Extends unknown configuration "${chain.missing}".`,
      })
      continue
    }
    if (chain.error === "cycle") {
      ctx.report({
        code: "SG-K006",
        path,
        pointer: `${pointer}/extends`,
        entityId: configId,
        message: `Extends chain contains a cycle: ${chain.ids.join(" -> ")}.`,
      })
      continue
    }

    const resolved = resolveSelection(axes, configurations, chain.ids)
    for (const [axisId, { value: axis }] of ctx.axes) {
      if (SELECTABLE.has(axis.kind) && resolved.get(axisId) === undefined) {
        ctx.report({
          code: "SG-K007",
          path,
          pointer,
          entityId: configId,
          message: `Axis "${axisId}" has no selection and no default.`,
        })
      }
    }
  }
}
