import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Bubble, BubbleContent } from "@/components/ui/bubble"
import { Message, MessageAvatar, MessageContent, MessageGroup } from "@/components/ui/message"

export default function MessageGroupExample() {
  return (
    <MessageGroup className="w-full max-w-sm">
      <Message>
        {/* An empty avatar keeps earlier messages of the group aligned. */}
        <MessageAvatar />
        <MessageContent>
          <Bubble variant="muted">
            <BubbleContent>The build is green.</BubbleContent>
          </Bubble>
        </MessageContent>
      </Message>
      <Message>
        <MessageAvatar>
          <Avatar>
            <AvatarFallback>OL</AvatarFallback>
          </Avatar>
        </MessageAvatar>
        <MessageContent>
          <Bubble variant="muted">
            <BubbleContent>Shipping it after lunch.</BubbleContent>
          </Bubble>
        </MessageContent>
      </Message>
    </MessageGroup>
  )
}
