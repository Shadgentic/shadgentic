// Executable demos of the code block examples, keyed by the contract's example ids. Loaded only by
// the code block documentation route (OI-006); titles, descriptions and files stay in ../index.ts.

import type { ComponentType } from "react"

import CodeBlockBasic from "./basic"
import CodeBlockDestructive from "./destructive"
import CodeBlockFloatingActions from "./floating-actions"
import CodeBlockHeaderExample from "./header"
import CodeBlockHighlighting from "./highlighting"
import CodeBlockLineNumbers from "./line-numbers"
import CodeBlockDiff from "./lines"
import CodeBlockSize from "./sizes"
import CodeBlockWrap from "./wrap"

export const demos: Record<string, ComponentType> = {
  "example.basic": CodeBlockBasic,
  "example.header": CodeBlockHeaderExample,
  "example.line-numbers": CodeBlockLineNumbers,
  "example.lines": CodeBlockDiff,
  "example.highlighting": CodeBlockHighlighting,
  "example.floating-actions": CodeBlockFloatingActions,
  "example.sizes": CodeBlockSize,
  "example.destructive": CodeBlockDestructive,
  "example.wrap": CodeBlockWrap,
}
