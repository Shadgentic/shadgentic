"use client"

import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Toaster } from "@/components/ui/sonner"

const id = "sonner-promise"
const save = () => new Promise<string>((resolve) => setTimeout(() => resolve("report.pdf"), 2000))

export default function SonnerPromise() {
  return (
    <>
      <Button variant="outline" onClick={() => toast.promise(save(), { toasterId: id, loading: "Saving report", success: (file) => `Saved ${file}`, error: "Could not save the report" })}>
        Save report
      </Button>
      <Toaster id={id} />
    </>
  )
}
