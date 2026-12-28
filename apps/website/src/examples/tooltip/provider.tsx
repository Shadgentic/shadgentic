import { Button } from "@/components/ui/button"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"

export default function TooltipProviderGroup() {
  // One provider for a toolbar: after the first tooltip opens, moving to the next one opens it at once.
  return (
    <TooltipProvider delay={300}>
      <div className="flex gap-2">
        {["Bold", "Italic", "Underline"].map((label) => (
          <Tooltip key={label}>
            <TooltipTrigger render={<Button variant="outline" size="sm" />}>{label[0]}</TooltipTrigger>
            <TooltipContent>{label}</TooltipContent>
          </Tooltip>
        ))}
      </div>
    </TooltipProvider>
  )
}
