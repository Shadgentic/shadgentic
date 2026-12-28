"use client"

import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Toaster } from "@/components/ui/sonner"

export default function SonnerDescription() {
  return (
    <>
      <Button variant="outline" onClick={() => toast("Event created", { description: "Sunday, December 3 at 9:00 AM", toasterId: "sonner-description" })}>
        Show toast
      </Button>
      <Toaster id="sonner-description" />
    </>
  )
}
