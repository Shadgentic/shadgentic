// Authored guidance for the Data Table pattern. Explanations and recommendations only: specification
// facts come from the contract through the documentation dataset and are never restated here.

export default function DataTableGuidance() {
  return (
    <div className="flex flex-col gap-3 text-muted-foreground">
      <p>Use Data Table when people need to sort, filter, select and page through many rows. For a short, fixed list, a plain Table is simpler and easier to read.</p>
      <p>The data and the table state are yours. Keep sorting, filters, column visibility, selection and pagination in your state, computed by TanStack Table, and load or save them from your own application; for large datasets, sort, filter and page on the server. Render cell values as text, and give selection checkboxes and icon-only buttons accessible names.</p>
    </div>
  )
}
