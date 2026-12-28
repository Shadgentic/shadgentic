// Pagination preview adapter: the installed Pagination with previous, pages, the ellipsis and next.
// Page values and the current page are consumer data.

import type { PreviewAdapter } from "@/components/docs/previews"
import { Pagination, PaginationContent, PaginationEllipsis, PaginationItem, PaginationLink, PaginationNext, PaginationPrevious } from "@/components/ui/pagination"

export const paginationPreview: PreviewAdapter = {
  component: "pagination",
  anatomy: {
    parts: ["part.root", "part.content", "part.previous", "part.link", "part.ellipsis", "part.next"],
    render: () => (
      <Pagination>
        <PaginationContent>
          <PaginationItem>
            <PaginationPrevious href="#" />
          </PaginationItem>
          <PaginationItem>
            <PaginationLink href="#">1</PaginationLink>
          </PaginationItem>
          <PaginationItem>
            <PaginationLink href="#" isActive>
              2
            </PaginationLink>
          </PaginationItem>
          <PaginationItem>
            <PaginationEllipsis />
          </PaginationItem>
          <PaginationItem>
            <PaginationNext href="#" />
          </PaginationItem>
        </PaginationContent>
      </Pagination>
    ),
  },
}
