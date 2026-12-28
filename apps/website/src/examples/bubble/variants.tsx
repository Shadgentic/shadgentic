import { Bubble, BubbleContent } from "@/components/ui/bubble"

export default function BubbleVariants() {
  return (
    <div className="flex w-full max-w-sm flex-col gap-4">
      <Bubble>
        <BubbleContent>The default primary bubble.</BubbleContent>
      </Bubble>
      <Bubble variant="secondary">
        <BubbleContent>The secondary variant.</BubbleContent>
      </Bubble>
      <Bubble variant="muted">
        <BubbleContent>A muted bubble, with lower emphasis.</BubbleContent>
      </Bubble>
      <Bubble variant="tinted">
        <BubbleContent>A tinted bubble, a soft color derived from the primary.</BubbleContent>
      </Bubble>
      <Bubble variant="outline">
        <BubbleContent>An outlined bubble.</BubbleContent>
      </Bubble>
      <Bubble variant="destructive">
        <BubbleContent>A destructive bubble for errors.</BubbleContent>
      </Bubble>
      <Bubble variant="ghost">
        <BubbleContent>A ghost bubble has no frame and takes the full width, for assistant text.</BubbleContent>
      </Bubble>
    </div>
  )
}
