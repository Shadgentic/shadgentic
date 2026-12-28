import { FileTextIcon } from "lucide-react"

import { Marker, MarkerContent, MarkerIcon } from "@/components/ui/marker"

export default function MarkerLink() {
  return (
    <Marker className="max-w-sm" render={<a href="#notes" />}>
      <MarkerIcon>
        <FileTextIcon />
      </MarkerIcon>
      <MarkerContent>Read the implementation notes</MarkerContent>
    </Marker>
  )
}
