// Authored guidance for the Chain of Thought pattern. Explanations and recommendations only: specification
// facts come from the contract through the documentation dataset and are never restated here.

export default function ChainOfThoughtGuidance() {
  return (
    <div className="flex flex-col gap-3 text-muted-foreground">
      <p>Use Chain of Thought to show the steps a model took before answering, such as the searches and reads behind a research answer. Keep it collapsed once the answer is ready, and open while steps are still running so people can follow progress.</p>
      <p>Summarize in the trigger with a count (“Researched in 3 steps”) and report failures there too. Write each step in the past tense once done, and the present tense while it runs. Step titles come from the model or its tools: treat them as untrusted text.</p>
    </div>
  )
}
