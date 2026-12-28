"use client"

import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Toaster } from "@/components/ui/sonner"

const id = "sonner-types"

export default function SonnerTypes() {
  return (
    <>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" onClick={() => toast.success("Changes saved", { toasterId: id })}>
          Success
        </Button>
        <Button variant="outline" onClick={() => toast.info("A new version is available", { toasterId: id })}>
          Info
        </Button>
        <Button variant="outline" onClick={() => toast.warning("Your session expires soon", { toasterId: id })}>
          Warning
        </Button>
        <Button variant="outline" onClick={() => toast.error("Could not save changes", { toasterId: id })}>
          Error
        </Button>
        <Button variant="outline" onClick={() => toast.loading("Uploading file", { toasterId: id })}>
          Loading
        </Button>
      </div>
      <Toaster id={id} />
    </>
  )
}
