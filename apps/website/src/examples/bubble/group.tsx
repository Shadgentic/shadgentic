import { Bubble, BubbleContent, BubbleGroup } from "@/components/ui/bubble"

export default function BubbleGroupExample() {
  return (
    <BubbleGroup className="w-full max-w-sm">
      <Bubble variant="muted">
        <BubbleContent>It is always a one-line change.</BubbleContent>
      </Bubble>
      <Bubble variant="muted">
        <BubbleContent>Alright, let me take a look.</BubbleContent>
      </Bubble>
    </BubbleGroup>
  )
}
