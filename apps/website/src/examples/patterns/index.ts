// Website-owned pattern examples (Step 6g-0), keyed by pattern slug. Metadata only, as in
// ../index.ts; each pattern's executable demos load from its own demos module on its route only.

import type { Example } from "@/examples"

export const patternExamples: Record<string, Record<string, Example>> = {
  "ai-sources": {
    "example.basic": { title: "Basic", description: "Three sources behind a count, expanded; each opens in a new tab.", file: "src/examples/patterns/ai-sources/basic.tsx" },
  },
  "ai-chain-of-thought": {
    "example.basic": { title: "Basic", description: "Three completed research steps behind a summary, expanded.", file: "src/examples/patterns/ai-chain-of-thought/basic.tsx" },
  },
  "ai-plan": {
    "example.basic": { title: "Basic", description: "A four-step plan with two steps done, one in progress and one pending.", file: "src/examples/patterns/ai-plan/basic.tsx" },
  },
  "ai-queue": {
    "example.basic": { title: "Basic", description: "Two to-do items, one in progress, and a collapsed completed section.", file: "src/examples/patterns/ai-queue/basic.tsx" },
  },
  "ai-reasoning": {
    "example.basic": { title: "Basic", description: "Completed reasoning with its duration, expanded to show the text.", file: "src/examples/patterns/ai-reasoning/basic.tsx" },
  },
  "ai-task": {
    "example.basic": { title: "Basic", description: "A completed task with its two steps, expanded.", file: "src/examples/patterns/ai-task/basic.tsx" },
  },
  "ai-terminal": {
    "example.basic": { title: "Basic", description: "A completed build with its output in a code block.", file: "src/examples/patterns/ai-terminal/basic.tsx" },
  },
  "ai-test-results": {
    "example.basic": { title: "Basic", description: "A run with one failed test, its file and error expanded.", file: "src/examples/patterns/ai-test-results/basic.tsx" },
  },
  "ai-tool": {
    "example.basic": { title: "Basic", description: "A completed command call with its output.", file: "src/examples/patterns/ai-tool/basic.tsx" },
  },
  "ai-subagent": {
    "example.basic": { title: "Basic", description: "A completed subagent run with its three calls and result.", file: "src/examples/patterns/ai-subagent/basic.tsx" },
  },
  "ai-message": {
    "example.basic": { title: "Basic", description: "A user's prompt in a bubble and the assistant's reply with a code block, each with its actions.", file: "src/examples/patterns/ai-message/basic.tsx" },
  },
  "ai-model-selector": {
    "example.basic": { title: "Basic", description: "Model and effort menus in the prompt field, each showing the current choice.", file: "src/examples/patterns/ai-model-selector/basic.tsx" },
  },
  "ai-prompt-input": {
    "example.basic": { title: "Basic", description: "A prompt field with two attached files, each with a remove action.", file: "src/examples/patterns/ai-prompt-input/basic.tsx" },
  },
  "ai-chat": {
    "example.basic": { title: "Basic", description: "A thread with two turns, the agent's work as trace lines, and the prompt field.", file: "src/examples/patterns/ai-chat/basic.tsx" },
    "example.empty": { title: "Empty", description: "A new thread before the first prompt, with a filled prompt field.", file: "src/examples/patterns/ai-chat/empty.tsx" },
  },
  "ai-checkpoint": {
    "example.basic": { title: "Basic", description: "A checkpoint that can be restored and one that cannot.", file: "src/examples/patterns/ai-checkpoint/basic.tsx" },
  },
  "ai-confirmation": {
    "example.basic": { title: "Basic", description: "A request to run a command, with Deny and Approve actions.", file: "src/examples/patterns/ai-confirmation/basic.tsx" },
  },
  "ai-context": {
    "example.basic": { title: "Basic", description: "The share of the context window used, with its breakdown on hover.", file: "src/examples/patterns/ai-context/basic.tsx" },
    "example.details": { title: "Details", description: "The hover card's content on its own: the meter and the usage rows.", file: "src/examples/patterns/ai-context/details.tsx" },
  },
  "ai-inline-citation": {
    "example.basic": { title: "Basic", description: "A source cited after a sentence, with its title, description and link on hover.", file: "src/examples/patterns/ai-inline-citation/basic.tsx" },
  },
  "ai-stack-trace": {
    "example.basic": { title: "Basic", description: "An error with its application frames and its framework frames expanded.", file: "src/examples/patterns/ai-stack-trace/basic.tsx" },
  },
  "ai-suggestion": {
    "example.basic": { title: "Basic", description: "A row of suggestions wider than its container: it scrolls and fades at its edge.", file: "src/examples/patterns/ai-suggestion/basic.tsx" },
  },
  "ai-file-tree": {
    "example.basic": { title: "Basic", description: "Two folders, one nested, with the selected file.", file: "src/examples/patterns/ai-file-tree/basic.tsx" },
  },
  "data-table": {
    "example.basic": { title: "Basic", description: "Payments with filtering, sorting, column visibility, row selection and paging, from a local fixture.", file: "src/examples/patterns/data-table/basic.tsx" },
    "example.tasks": { title: "Tasks", description: "A task list filtered by two statuses, with a toolbar, faceted filters, sortable column headers, row actions and pagination.", file: "src/examples/patterns/data-table/tasks.tsx" },
    "example.filter": { title: "Filter", description: "A faceted filter's popover content on its own: the options with their counts, two selected.", file: "src/examples/patterns/data-table/filter.tsx" },
  },
  "date-picker": {
    "example.basic": { title: "Basic", description: "A single date in an outline trigger, with the calendar in a popover.", file: "src/examples/patterns/date-picker/basic.tsx" },
    "example.range": { title: "Range", description: "A date range over two months, formatted as one range in the trigger.", file: "src/examples/patterns/date-picker/range.tsx" },
    "example.content": { title: "Content", description: "The popover's content on its own: the calendar with the selected date.", file: "src/examples/patterns/date-picker/content.tsx" },
  },
}
