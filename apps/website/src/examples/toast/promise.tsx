"use client"

import { Button } from "@/components/ui/button"
import { createToastManager, Toaster } from "@/components/ui/toast"

const toast = createToastManager()

const save = () => new Promise<string>((resolve) => setTimeout(() => resolve("report.pdf"), 2000))

export default function ToastPromise() {
  return (
    <Toaster toastManager={toast}>
      <Button
        variant="outline"
        onClick={() =>
          toast.promise(save(), {
            loading: { title: "Saving report" },
            success: (file) => ({ title: "Report saved", description: file }),
            error: { title: "Could not save the report" },
          })
        }
      >
        Save report
      </Button>
    </Toaster>
  )
}
