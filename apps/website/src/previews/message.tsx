// Message preview adapter: the installed Message for each alignment the contract lists, and a
// composition with an avatar, a header, a bubble and a footer. The bubble is consumer content.

import type { PreviewAdapter } from "@/components/docs/previews"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Bubble, BubbleContent } from "@/components/ui/bubble"
import { Message, MessageAvatar, MessageContent, MessageFooter, MessageHeader } from "@/components/ui/message"

export const messagePreview: PreviewAdapter = {
  component: "message",
  matrix: {
    rows: "prop.align",
    render: (v) => (
      <Message align={v["prop.align"] as never} className="w-72">
        <MessageAvatar>
          <Avatar>
            <AvatarFallback>OL</AvatarFallback>
          </Avatar>
        </MessageAvatar>
        <MessageContent>
          <Bubble variant="muted">
            <BubbleContent>Message</BubbleContent>
          </Bubble>
        </MessageContent>
      </Message>
    ),
  },
  anatomy: {
    parts: ["part.root", "part.avatar", "part.content", "part.header", "part.footer"],
    render: () => (
      <Message className="w-80">
        <MessageAvatar>
          <Avatar>
            <AvatarFallback>OL</AvatarFallback>
          </Avatar>
        </MessageAvatar>
        <MessageContent>
          <MessageHeader>Olivia</MessageHeader>
          <Bubble variant="muted">
            <BubbleContent>I already checked the logs.</BubbleContent>
          </Bubble>
          <MessageFooter>Delivered</MessageFooter>
        </MessageContent>
      </Message>
    ),
  },
}
