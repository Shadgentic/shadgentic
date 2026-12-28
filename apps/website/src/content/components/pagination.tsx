// Authored guidance for Pagination. Explanations and recommendations only: specification facts come from
// the contract through the documentation dataset and are never restated here.

export default function PaginationGuidance() {
  return (
    <div className="flex flex-col gap-3 text-muted-foreground">
      <p>Use Pagination to move between pages of a long list or set of results. Show the current page, its neighbors, and the first and last pages when the range is large.</p>
      <p>Pagination renders Button links: compute the page range, the hrefs and the current page in your application.</p>
    </div>
  )
}
