"use client"

// The Direction preview's regions: a left-to-right and a right-to-left region, each with its own
// provider and a matching dir attribute, showing the direction useDirection reads and a Slider (a Base
// UI consumer) laid out and operated in that direction. useDirection is a client hook, so the regions
// are composed in this client module and rendered by the server preview adapter.

import { DirectionProvider, useDirection } from "@/components/ui/direction"
import { Slider } from "@/components/ui/slider"

function Readout() {
  const direction = useDirection()
  return <p className="text-sm text-muted-foreground">useDirection: {direction}</p>
}

export function DirectionPreviewRegions() {
  return (
    <div className="flex flex-wrap gap-8">
      {(["ltr", "rtl"] as const).map((direction) => (
        <div key={direction} dir={direction} className="flex w-56 flex-col gap-3">
          <DirectionProvider direction={direction}>
            <Readout />
            <Slider aria-label={`Volume (${direction})`} defaultValue={[30]} />
          </DirectionProvider>
        </div>
      ))}
    </div>
  )
}
