// Patterns with a documentation page (Step 6g-0), their contract path and authored guidance. A
// pattern's slug is its route segment under /docs/patterns; its id is built from `path`
// (patternIdOf), never written as a literal that would ship in the public build.

import type { ComponentType } from "react"

import ChainOfThoughtGuidance from "./ai-chain-of-thought"
import ChatGuidance from "./ai-chat"
import CheckpointGuidance from "./ai-checkpoint"
import ConfirmationGuidance from "./ai-confirmation"
import ContextGuidance from "./ai-context"
import DataTableGuidance from "./data-table"
import DatePickerGuidance from "./date-picker"
import FileTreeGuidance from "./ai-file-tree"
import InlineCitationGuidance from "./ai-inline-citation"
import MessageGuidance from "./ai-message"
import ModelSelectorGuidance from "./ai-model-selector"
import PlanGuidance from "./ai-plan"
import PromptInputGuidance from "./ai-prompt-input"
import QueueGuidance from "./ai-queue"
import ReasoningGuidance from "./ai-reasoning"
import SourcesGuidance from "./ai-sources"
import StackTraceGuidance from "./ai-stack-trace"
import SubagentGuidance from "./ai-subagent"
import SuggestionGuidance from "./ai-suggestion"
import TaskGuidance from "./ai-task"
import TerminalGuidance from "./ai-terminal"
import TestResultsGuidance from "./ai-test-results"
import ToolGuidance from "./ai-tool"

export const documentedPatterns: Record<string, { path: readonly string[]; title: string; Guidance: ComponentType }> = {
  "ai-chain-of-thought": { path: ["ai", "chain-of-thought"], title: "Chain of Thought", Guidance: ChainOfThoughtGuidance },
  "ai-chat": { path: ["ai", "chat"], title: "Chat", Guidance: ChatGuidance },
  "ai-checkpoint": { path: ["ai", "checkpoint"], title: "Checkpoint", Guidance: CheckpointGuidance },
  "ai-confirmation": { path: ["ai", "confirmation"], title: "Confirmation", Guidance: ConfirmationGuidance },
  "ai-context": { path: ["ai", "context"], title: "Context", Guidance: ContextGuidance },
  "ai-file-tree": { path: ["ai", "file-tree"], title: "File Tree", Guidance: FileTreeGuidance },
  "ai-inline-citation": { path: ["ai", "inline-citation"], title: "Inline Citation", Guidance: InlineCitationGuidance },
  "ai-message": { path: ["ai", "message"], title: "Message", Guidance: MessageGuidance },
  "ai-model-selector": { path: ["ai", "model-selector"], title: "Model Selector", Guidance: ModelSelectorGuidance },
  "ai-plan": { path: ["ai", "plan"], title: "Plan", Guidance: PlanGuidance },
  "ai-prompt-input": { path: ["ai", "prompt-input"], title: "Prompt Input", Guidance: PromptInputGuidance },
  "ai-queue": { path: ["ai", "queue"], title: "Queue", Guidance: QueueGuidance },
  "ai-reasoning": { path: ["ai", "reasoning"], title: "Reasoning", Guidance: ReasoningGuidance },
  "ai-sources": { path: ["ai", "sources"], title: "Sources", Guidance: SourcesGuidance },
  "ai-stack-trace": { path: ["ai", "stack-trace"], title: "Stack Trace", Guidance: StackTraceGuidance },
  "ai-subagent": { path: ["ai", "subagent"], title: "Subagent", Guidance: SubagentGuidance },
  "ai-suggestion": { path: ["ai", "suggestion"], title: "Suggestion", Guidance: SuggestionGuidance },
  "ai-task": { path: ["ai", "task"], title: "Task", Guidance: TaskGuidance },
  "ai-terminal": { path: ["ai", "terminal"], title: "Terminal", Guidance: TerminalGuidance },
  "ai-test-results": { path: ["ai", "test-results"], title: "Test Results", Guidance: TestResultsGuidance },
  "ai-tool": { path: ["ai", "tool"], title: "Tool", Guidance: ToolGuidance },
  "data-table": { path: ["data-table"], title: "Data Table", Guidance: DataTableGuidance },
  "date-picker": { path: ["date-picker"], title: "Date Picker", Guidance: DatePickerGuidance },
}
