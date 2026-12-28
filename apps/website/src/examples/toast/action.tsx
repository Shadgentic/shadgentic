"use client"

import { Button } from "@/components/ui/button"
import { createToastManager, Toaster } from "@/components/ui/toast"

const toast = createToastManager()

export default function ToastWithAction() {
  return (
    <Toaster toastManager={toast}>
      <Button
        variant="outline"
        onClick={() =>
          toast.add({
            title: "Message archived",
            description: "You can find it in the archive.",
            actionProps: { children: "Undo", onClick: () => toast.add({ title: "Message restored" }) },
          })
        }
      >
        Archive message
      </Button>
    </Toaster>
  )
}
