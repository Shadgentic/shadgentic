"use client"

import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Toaster } from "@/components/ui/sonner"

export default function SonnerBasic() {
  return (
    <>
      <Button variant="outline" onClick={() => toast("Event created", { toasterId: "sonner-basic" })}>
        Show toast
      </Button>
      <Toaster id="sonner-basic" />
    </>
  )
}
