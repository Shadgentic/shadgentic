import { EyeOffIcon, LockIcon } from "lucide-react"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"

/** Persistent on every internal page: the data shown is unpublished. */
export function InternalBanner() {
  return (
    <div role="status" className="sticky top-14 z-40 border-b border-destructive/30 bg-destructive/10 px-4 py-2 text-center text-sm font-medium text-destructive md:px-16">
      <LockIcon className="mr-2 inline size-4 align-text-bottom" />
      Internal preview with unpublished specification data. Local development only; never deploy or share.
    </div>
  )
}

/** Shown instead of any specification data when the component is not published. */
export function UnpublishedNotice({ title }: { title: string }) {
  return (
    <Alert>
      <EyeOffIcon />
      <AlertTitle>{title} documentation is not yet published</AlertTitle>
      <AlertDescription>
        The specification exists but is not approved for publication yet. This page shows no specification data
        until it is.
      </AlertDescription>
    </Alert>
  )
}
