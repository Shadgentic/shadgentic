// Authored guidance for the Terminal pattern. Explanations and recommendations only: specification
// facts come from the contract through the documentation dataset and are never restated here.

export default function TerminalGuidance() {
  return (
    <div className="flex flex-col gap-3 text-muted-foreground">
      <p>Use Terminal to show a command an agent ran and its output. Name the command in the trigger, say whether it is running, ran or exited with an error code, and open the line once output arrives.</p>
      <p>The output is untrusted text. Render it as text, never as HTML, and do not interpret terminal escape sequences unless you sanitize them: this example shows them as they are. Limit the output’s height so long logs scroll inside the block.</p>
    </div>
  )
}
