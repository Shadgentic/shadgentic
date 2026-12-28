import { Button } from "@/components/ui/button"
import { Kbd } from "@/components/ui/kbd"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"

export default function KbdInTooltip() {
  // Inside tooltip content the key follows the tooltip's colors.
  return (
    <Tooltip>
      <TooltipTrigger render={<Button variant="outline" />}>Save</TooltipTrigger>
      <TooltipContent>
        Save <Kbd>S</Kbd>
      </TooltipContent>
    </Tooltip>
  )
}
