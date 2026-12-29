// What each pattern and AI Element is for, in one plain sentence: the first thing its page says, for
// everyone. Authored for the website; the contract's own description (precise, for engineers and
// agents) is shown with the specification details further down the page.

export const patternSummaries: Record<string, string> = {
  "ai-chain-of-thought": "Shows the steps a model took to reach an answer, collapsed behind a summary.",
  "ai-chat": "The thread of a conversation with an agent: the turns, the agent's work and the field to write the next prompt.",
  "ai-checkpoint": "Marks a point in a conversation the agent can return to, such as before a set of changes.",
  "ai-confirmation": "Asks a person to approve or deny an action before an agent takes it, such as running a command.",
  "ai-context": "Shows how much of the model's context window a conversation uses, with the details on hover.",
  "ai-file-tree": "Shows files and folders, such as the files an agent changed.",
  "ai-inline-citation": "Cites a source next to the sentence it supports, with the source's details on hover.",
  "ai-message": "One turn of a conversation with an agent: the person's prompt or the agent's reply, with actions on it.",
  "ai-model-selector": "Lets a person choose the model and the reasoning effort for the next prompt, from menus in the prompt field.",
  "ai-plan": "Shows the plan an agent will follow and its progress, collapsed behind the plan's title.",
  "ai-prompt-input": "The field where a person writes a prompt to an agent.",
  "ai-queue": "Shows an agent's to-do list in sections, such as the items to do and the items completed.",
  "ai-reasoning": "Shows a model's reasoning, collapsed behind a line that says whether it is still thinking.",
  "ai-sources": "Lists the sources an answer used, collapsed behind a summary.",
  "ai-stack-trace": "Shows an error and where it happened, collapsed behind the error.",
  "ai-subagent": "Shows the run of a subagent, collapsed behind what it did.",
  "ai-suggestion": "Offers prompts a person can send with one click.",
  "ai-task": "Shows a task an agent is working on and its steps, collapsed behind what the agent is doing.",
  "ai-terminal": "Shows a command an agent ran and its output, collapsed behind the command.",
  "ai-test-results": "Shows the results of a test run, collapsed behind a summary.",
  "ai-tool": "Shows one tool call an agent made, in a single line.",
  "data-table": "Shows data in a table people can sort, filter, page through and select rows in.",
  "date-picker": "Lets a person pick a date or a date range from a calendar in a popover.",
}
