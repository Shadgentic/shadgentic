"use client"

import { DirectionProvider, useDirection } from "@/components/ui/direction"

function CurrentDirection() {
  const direction = useDirection()
  return <p className="text-sm text-muted-foreground">Current direction: {direction}</p>
}

export default function DirectionUseDirection() {
  return (
    <div dir="rtl">
      <DirectionProvider direction="rtl">
        <CurrentDirection />
      </DirectionProvider>
    </div>
  )
}
