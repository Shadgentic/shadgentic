import { Button } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"

export default function PopoverSide() {
  // The requested side and alignment; Base UI flips them at runtime when there is no room.
  return (
    <div className="flex flex-wrap gap-2">
      {(["top", "right", "bottom", "left"] as const).map((side) => (
        <Popover key={side}>
          <PopoverTrigger render={<Button variant="outline" />}>{side}</PopoverTrigger>
          <PopoverContent side={side} align="start" className="w-48">
            Opens on the {side}, aligned to the start.
          </PopoverContent>
        </Popover>
      ))}
    </div>
  )
}
