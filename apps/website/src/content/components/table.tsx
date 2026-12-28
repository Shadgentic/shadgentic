// Authored guidance for Table. Explanations and recommendations only: specification facts come from
// the contract through the documentation dataset and are never restated here.

export default function TableGuidance() {
  return (
    <div className="flex flex-col gap-3 text-muted-foreground">
      <p>Use Table for tabular data people compare across rows and columns. Give it a caption or another accessible name, and use header cells for column labels.</p>
      <p>For sorting, filtering and row selection, build on Table with your own state (the Data Table pattern), not inside it.</p>
    </div>
  )
}
