// Authored guidance for the Test Results pattern. Explanations and recommendations only: specification
// facts come from the contract through the documentation dataset and are never restated here.

export default function TestResultsGuidance() {
  return (
    <div className="flex flex-col gap-3 text-muted-foreground">
      <p>Use Test Results to show the outcome of a test run. Summarize the run in the trigger and open it when a test failed, so the failure is visible without a click.</p>
      <p>Group tests by file, open the files with failures, and show each failure’s error in a code block. Test names and errors come from the run: treat them as untrusted text.</p>
    </div>
  )
}
