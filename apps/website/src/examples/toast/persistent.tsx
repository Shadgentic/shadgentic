"use client"

import { Button } from "@/components/ui/button"
import { createToastManager, Toaster } from "@/components/ui/toast"

const toast = createToastManager()

export default function ToastPersistent() {
  return (
    <Toaster toastManager={toast}>
      <Button variant="outline" onClick={() => toast.add({ title: "Connection lost", description: "Changes are saved when you are back online.", timeout: 0 })}>
        Show persistent toast
      </Button>
    </Toaster>
  )
}
