// Bubble preview adapter: the installed Bubble for each variant the contract lists, and a composition
// with reactions. The default content is not interactive.

import type { PreviewAdapter } from "@/components/docs/previews"
import { Bubble, BubbleContent, BubbleReactions } from "@/components/ui/bubble"

export const bubblePreview: PreviewAdapter = {
  component: "bubble",
  matrix: {
    rows: "prop.variant",
    render: (v) => (
      <Bubble variant={v["prop.variant"] as never} className="w-56">
        <BubbleContent>Bubble</BubbleContent>
      </Bubble>
    ),
  },
  anatomy: {
    parts: ["part.root", "part.content", "part.reactions"],
    render: () => (
      <div className="w-72 pb-6">
        <Bubble variant="muted">
          <BubbleContent>Alright, let me take a look.</BubbleContent>
          <BubbleReactions role="img" aria-label="Reaction: thumbs up">
            <span>👍</span>
          </BubbleReactions>
        </Bubble>
      </div>
    ),
  },
}
