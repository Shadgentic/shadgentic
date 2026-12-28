// Message parity adapters: the pinned upstream message.tsx (plain divs: Message with data-align,
// MessageAvatar, MessageContent, MessageHeader and MessageFooter, one static class list each) and
// the read-only Figma Message sets. The header and footer read the message through group/message:
// their inset drops when the message holds a ghost Bubble (group-has-data-[variant=ghost]), a
// composition checked in representative scenarios. MessageGroup is composition (a column with a
// gap). The body (bubbles, attachments) is consumer content, not part of the enumeration.

import { readFileSync } from "node:fs"
import { join } from "node:path"
import type { CodeState } from "../code/cascade.ts"
import { componentCode, type ComponentCode, type ElementSpec } from "../code/component-code.ts"
import type { CanonicalAssignment } from "../parity/enumeration.ts"
import type { FigmaParityAdapter } from "../parity/figma/figma-parity.ts"
import { figmaValue } from "../parity/figma/values.ts"
import { codeParityReport, cvaOf, figmaParityReport, slotLiterals, type ComponentInputs } from "./shared.ts"

export const MESSAGE_SOURCE = "apps/website/src/components/ui/message.tsx"
export const BUBBLE_SOURCE = "apps/website/src/components/ui/bubble.tsx"
/** Upstream sources the Message evidence reads besides message.tsx (its cache key): the ghost Bubble of the composition scenario. */
export const MESSAGE_SOURCES = [BUBBLE_SOURCE]

const pairs = (part: string, ...properties: string[]) => properties.map((p) => [part, p] as [string, string])
const TEXT = ["padding-inline-start", "padding-inline-end", "font-size", "line-height", "font-weight", "foreground-color"]
export const MESSAGE_PROPERTIES: [string, string][] = [
  ...pairs("part.root", "gap", "font-size", "line-height"),
  ...pairs("part.avatar", "background-color", "radius"),
  ...pairs("part.content", "gap"),
  ...pairs("part.header", ...TEXT),
  ...pairs("part.footer", ...TEXT),
]

export type MessageCode = ComponentCode & { root: string[]; group: string[]; avatar: string[]; content: string[]; header: string[]; footer: string[]; bubble: (variant: string) => string[] }

export async function loadMessageCode(repo: string): Promise<MessageCode> {
  const text = readFileSync(join(repo, MESSAGE_SOURCE), "utf8")
  const s = (slot: string) => slotLiterals(text, MESSAGE_SOURCE, slot)
  const lists = { root: s("message"), group: s("message-group"), avatar: s("message-avatar"), content: s("message-content"), header: s("message-header"), footer: s("message-footer") }
  const bubble = cvaOf(repo, BUBBLE_SOURCE, "bubbleVariants")
  const code = await componentCode(repo, [...Object.values(lists), bubble.build({ variant: "ghost" }), bubble.build({ variant: "default" })], undefined, { composition: true })
  return { ...code, ...lists, bubble: (variant) => bubble.build({ variant }) }
}

export interface MessageShape {
  align: string
  avatar: boolean
  header: boolean
  footer: boolean
  /** Composition scenarios: a Bubble of this variant in the content (none in the enumeration). */
  bubble?: string
}

/** message > (avatar, content > (header, [bubble], footer)): one message row. */
export function messageTree(code: MessageCode, s: MessageShape): ElementSpec {
  const body: ElementSpec[] = s.bubble ? [{ tag: "div", classes: code.bubble(s.bubble), attrs: { "data-slot": "bubble", "data-variant": s.bubble, "data-align": s.align } }] : []
  const content: ElementSpec = {
    part: "part.content", tag: "div", classes: code.content, attrs: { "data-slot": "message-content" },
    children: [
      ...(s.header ? [{ part: "part.header", tag: "div", classes: code.header, attrs: { "data-slot": "message-header" } }] : []),
      ...body,
      ...(s.footer ? [{ part: "part.footer", tag: "div", classes: code.footer, attrs: { "data-slot": "message-footer" } }] : []),
    ],
  }
  return {
    part: "part.root", tag: "div", classes: code.root, attrs: { "data-slot": "message", "data-align": s.align },
    children: [...(s.avatar ? [{ part: "part.avatar", tag: "div", classes: code.avatar, attrs: { "data-slot": "message-avatar" } }] : []), content],
  }
}

const present = (a: CanonicalAssignment, p: string) => a.variables.get(`part:${p}`) === true
export const messageShapeOf = (a: CanonicalAssignment): MessageShape => ({ align: a.props.get("prop.align")!, avatar: present(a, "part.avatar"), header: present(a, "part.header"), footer: present(a, "part.footer") })

const applies = (a: CanonicalAssignment, part: string) => a.variables.get(`part:${part}`) !== false

const json = (m: Map<string, { value?: unknown } | undefined>, k: string) => JSON.stringify(m.get(k)?.value ?? null)

/** Representative: MessageGroup's gap, and the header's and footer's inset with a Bubble of each surface kind in the content. */
export function messageScenarios(code: MessageCode) {
  const values: Record<string, unknown>[] = []
  const state = { dark: false, dir: "ltr" } as CodeState
  const group = code.elements({ part: "part.group", tag: "div", classes: code.group, attrs: { "data-slot": "message-group" }, children: [messageTree(code, { align: "start", avatar: true, header: false, footer: false }), messageTree(code, { align: "start", avatar: true, header: false, footer: false })] }, state)
  values.push({ scenario: "MessageGroup stacks messages", gap: group.get("part.group|gap")?.value ?? null })
  for (const bubble of ["default", "ghost"]) {
    for (const align of ["start", "end"]) {
      const m = code.elements(messageTree(code, { align, avatar: false, header: true, footer: true, bubble }), state)
      values.push({ scenario: `header and footer beside a ${bubble} Bubble (${align})`, header: { start: JSON.parse(json(m, "part.header|padding-inline-start")), end: JSON.parse(json(m, "part.header|padding-inline-end")) }, footer: { start: JSON.parse(json(m, "part.footer|padding-inline-start")), end: JSON.parse(json(m, "part.footer|padding-inline-end")) } })
    }
  }
  return { coverage: "representative", values }
}

export function messageCodeReport(input: Pick<ComponentInputs, "configuration" | "tokenSets" | "component" | "codeBinding">, code: MessageCode, options: { memoize?: boolean } = {}) {
  return codeParityReport(input, code, { properties: MESSAGE_PROPERTIES, labels: { noParts: "content", noStates: "rest" }, classes: () => [], tree: (a) => messageTree(code, messageShapeOf(a)), applies, expectedFlags: ["dark"] }, {
    scope: "Static code parity (Tailwind compilation of the pinned upstream message.tsx) of one message row, as an element tree over both alignments and every combination of the optional avatar, header and footer, in both color modes and directions, at the canonical configuration. The body (bubbles, attachments, any component) is consumer content; its effect on the header and footer (a ghost Bubble) and MessageGroup are representative scenarios. Layout (row reversal, self alignment, the avatar's lift) is not compared. Not browser-rendered conformance and not accessibility conformance.",
    assumptions: ["Canonical configuration; 16 px root font size.", "The header and footer are children of the content, as upstream composes them."],
    deferred: [
      { context: "conversation", note: "Sending, delivery, persistence, streaming, history, roles and announcements of new messages are the application's; reading order, wrapping, selection and bidirectional text are verified in the browser (Step 7)." },
    ],
    notes: [
      "Layout is not compared: the end alignment's row reversal (flex-row-reverse), the content's children and the footer moved to the end (self-end, justify-end), the avatar's bottom alignment, minimum width (min-w-8) and its 32 px lift when the message has a footer (-translate-y-8), and the content's word wrapping.",
      "The avatar's size comes from what it holds (an Avatar, 32 px by default).",
    ],
    expectedScope: { fixedContexts: [], assumedPresent: [] },
    representative: messageScenarios(code),
  }, options)
}

// Figma: the parts each set draws. Message holds the avatar and a MessageContent instance; the
// header and footer are their own sets.
const SET_PARTS: Record<string, readonly string[]> = {
  Message: ["part.root"],
  MessageAvatar: ["part.avatar"],
  MessageContent: ["part.content"],
  MessageHeader: ["part.header"],
  MessageFooter: ["part.footer"],
}

export const messageFigmaAdapter: FigmaParityAdapter = {
  properties: MESSAGE_PROPERTIES,
  unsupported: {
    "font-size": "Not observed for the message row: Figma text belongs to the content it holds.",
    "line-height": "Not observed for the message row: Figma text belongs to the content it holds.",
  },
  labels: { noParts: "content", noStates: "rest" },
  observe: (o, part, property) => (part === "part.root" && (property === "font-size" || property === "line-height") ? undefined : figmaValue(o, part, property, { framePadding: true })),
  applicability: (o, part) => (SET_PARTS[o.set]?.includes(part) && applies(o.assignment, part) ? "compare" : "skip"),
}

export const messageFigmaReport = (input: ComponentInputs) => figmaParityReport(input, messageFigmaAdapter)
