"use client"

import { Button } from "@/components/ui/button"
import { createToastManager, Toaster } from "@/components/ui/toast"

const toast = createToastManager()

export default function ToastBasic() {
  return (
    <Toaster toastManager={toast}>
      <Button variant="outline" onClick={() => toast.add({ title: "Event created", description: "Sunday, December 3 at 9:00 AM" })}>
        Show toast
      </Button>
    </Toaster>
  )
}
