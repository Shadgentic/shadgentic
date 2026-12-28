import { Bubble, BubbleContent } from "@/components/ui/bubble"
import { Message, MessageContent, MessageFooter, MessageHeader } from "@/components/ui/message"

export default function MessageGhost() {
  return (
    <Message className="max-w-sm">
      <MessageContent>
        <MessageHeader>Assistant</MessageHeader>
        <Bubble variant="ghost">
          <BubbleContent>A ghost bubble has no frame, so the header and footer drop their inset and line up with the text.</BubbleContent>
        </Bubble>
        <MessageFooter>Generated in 2 s</MessageFooter>
      </MessageContent>
    </Message>
  )
}
