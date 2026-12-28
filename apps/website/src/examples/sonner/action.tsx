"use client"

import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Toaster } from "@/components/ui/sonner"

const id = "sonner-action"

export default function SonnerAction() {
  return (
    <>
      <Button
        variant="outline"
        onClick={() =>
          toast("Message archived", {
            toasterId: id,
            action: { label: "Undo", onClick: () => toast("Message restored", { toasterId: id }) },
          })
        }
      >
        Archive message
      </Button>
      <Toaster id={id} closeButton />
    </>
  )
}
