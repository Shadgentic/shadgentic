// Message Scroller preview adapter: a short transcript of Message and Bubble items in a fixed-height
// scroller with its scroll-to-end button. The opening position is the start so the server renders the
// viewport visible (with the default end, the primitive hides it until the client scrolls). The
// button's activity comes from the scroll state, so it is shown live only.

import type { PreviewAdapter } from "@/components/docs/previews"
import { Bubble, BubbleContent } from "@/components/ui/bubble"
import { Message, MessageContent } from "@/components/ui/message"
import {
  MessageScroller,
  MessageScrollerButton,
  MessageScrollerContent,
  MessageScrollerItem,
  MessageScrollerProvider,
  MessageScrollerViewport,
} from "@/components/ui/message-scroller"

const MESSAGES = [
  { id: "1", align: "start", text: "Can you summarize the failing tests?" },
  { id: "2", align: "end", text: "Three tests fail in the parser: two on escaped commas and one on an empty list." },
  { id: "3", align: "start", text: "Which one should we fix first?" },
  { id: "4", align: "end", text: "The empty list: the other two depend on it." },
  { id: "5", align: "start", text: "Go ahead." },
] as const

export const messageScrollerPreview: PreviewAdapter = {
  component: "message-scroller",
  anatomy: {
    parts: ["part.root", "part.viewport", "part.content", "part.item", "part.button", "part.icon"],
    render: () => (
      <div className="h-64 w-80">
        <MessageScrollerProvider defaultScrollPosition="start">
          <MessageScroller>
            <MessageScrollerViewport>
              <MessageScrollerContent className="p-4">
                {MESSAGES.map((m) => (
                  <MessageScrollerItem key={m.id} messageId={m.id}>
                    <Message align={m.align}>
                      <MessageContent>
                        <Bubble>
                          <BubbleContent>{m.text}</BubbleContent>
                        </Bubble>
                      </MessageContent>
                    </Message>
                  </MessageScrollerItem>
                ))}
              </MessageScrollerContent>
            </MessageScrollerViewport>
            <MessageScrollerButton />
          </MessageScroller>
        </MessageScrollerProvider>
      </div>
    ),
  },
}
