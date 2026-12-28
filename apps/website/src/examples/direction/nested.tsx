"use client"

import { DirectionProvider, useDirection } from "@/components/ui/direction"
import { Slider } from "@/components/ui/slider"

function Region({ label }: { label: string }) {
  const direction = useDirection()
  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm text-muted-foreground">
        {label}: {direction}
      </p>
      <Slider aria-label={`${label} volume`} defaultValue={[30]} />
    </div>
  )
}

export default function DirectionNested() {
  return (
    <div dir="ltr" className="flex w-64 flex-col gap-6">
      <DirectionProvider direction="ltr">
        <Region label="Page" />
        <section dir="rtl">
          <DirectionProvider direction="rtl">
            <Region label="Section" />
          </DirectionProvider>
        </section>
      </DirectionProvider>
    </div>
  )
}
