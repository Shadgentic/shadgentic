"use client"

import { Button } from "@/components/ui/button"
import { createToastManager, Toaster } from "@/components/ui/toast"

const toast = createToastManager()

const types = [
  { type: "success", label: "Success", title: "Changes saved" },
  { type: "info", label: "Info", title: "A new version is available" },
  { type: "warning", label: "Warning", title: "Your session expires soon" },
  { type: "error", label: "Error", title: "Could not save changes" },
  { type: "loading", label: "Loading", title: "Uploading file" },
]

export default function ToastTypes() {
  return (
    <Toaster toastManager={toast}>
      <div className="flex flex-wrap gap-2">
        {types.map(({ type, label, title }) => (
          <Button key={type} variant="outline" onClick={() => toast.add({ type, title })}>
            {label}
          </Button>
        ))}
      </div>
    </Toaster>
  )
}
