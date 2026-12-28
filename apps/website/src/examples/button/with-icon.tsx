import { ArrowRightIcon, DownloadIcon } from "lucide-react"

import { Button } from "@/components/ui/button"

export default function ButtonWithIcon() {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button variant="outline">
        <DownloadIcon data-icon="inline-start" />
        Download
      </Button>
      <Button>
        Next step
        <ArrowRightIcon data-icon="inline-end" />
      </Button>
    </div>
  )
}
