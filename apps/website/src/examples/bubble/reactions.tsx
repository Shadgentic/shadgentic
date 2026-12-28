import { Bubble, BubbleContent, BubbleReactions } from "@/components/ui/bubble"

export default function BubbleWithReactions() {
  return (
    <div className="flex w-full max-w-sm flex-col gap-12 py-6">
      <Bubble variant="muted">
        <BubbleContent>Fine, I will add some tests.</BubbleContent>
        <BubbleReactions role="img" aria-label="Reactions: eyes, rocket">
          <span>👀</span>
          <span>🚀</span>
        </BubbleReactions>
      </Bubble>
      <Bubble align="end">
        <BubbleContent>All 142 tests passed on the first try.</BubbleContent>
        <BubbleReactions side="top" align="start" role="img" aria-label="Reaction: party popper">
          <span>🎉</span>
        </BubbleReactions>
      </Bubble>
    </div>
  )
}
