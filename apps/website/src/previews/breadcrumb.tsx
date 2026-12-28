// Breadcrumb preview adapter: the installed Breadcrumb with a representative trail. The hierarchy
// is consumer data; link hover is live only.

import type { PreviewAdapter } from "@/components/docs/previews"
import { Breadcrumb, BreadcrumbEllipsis, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from "@/components/ui/breadcrumb"

export const breadcrumbPreview: PreviewAdapter = {
  component: "breadcrumb",
  anatomy: {
    parts: ["part.root", "part.list", "part.item", "part.link", "part.separator", "part.ellipsis", "part.page"],
    render: () => (
      <Breadcrumb>
        <BreadcrumbList>
          <BreadcrumbItem>
            <BreadcrumbLink href="#">Home</BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbEllipsis />
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbPage>Settings</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>
    ),
  },
}
