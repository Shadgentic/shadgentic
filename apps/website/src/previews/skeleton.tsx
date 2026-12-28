// Skeleton preview adapter: the installed Skeleton, sized by the preview (dimensions are the consumer's).

import type { PreviewAdapter } from "@/components/docs/previews"
import { Skeleton } from "@/components/ui/skeleton"

export const skeletonPreview: PreviewAdapter = {
  component: "skeleton",
  anatomy: { parts: ["part.root"], render: () => <Skeleton className="h-4 w-48" /> },
}
