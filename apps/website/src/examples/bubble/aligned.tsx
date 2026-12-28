import { Bubble, BubbleContent } from "@/components/ui/bubble"

export default function BubbleAligned() {
  return (
    <div className="flex w-full max-w-sm flex-col gap-4">
      <Bubble variant="muted">
        <BubbleContent>Aligned to the start.</BubbleContent>
      </Bubble>
      <Bubble align="end">
        <BubbleContent>Aligned to the end.</BubbleContent>
      </Bubble>
    </div>
  )
}
