import { Bubble, BubbleContent } from "@/components/ui/bubble"
import { Message, MessageContent, MessageFooter, MessageHeader } from "@/components/ui/message"

export default function MessageHeaderFooter() {
  return (
    <div className="flex w-full max-w-sm flex-col gap-8">
      <Message>
        <MessageContent>
          <MessageHeader>Olivia</MessageHeader>
          <Bubble variant="muted">
            <BubbleContent>I already checked the logs.</BubbleContent>
          </Bubble>
        </MessageContent>
      </Message>
      <Message align="end">
        <MessageContent>
          <Bubble>
            <BubbleContent>Send the report to the team.</BubbleContent>
          </Bubble>
          <MessageFooter>Read yesterday</MessageFooter>
        </MessageContent>
      </Message>
    </div>
  )
}
