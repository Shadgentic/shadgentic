"use client"

import { ArrowUpIcon, FileSearchIcon, PlusIcon, RotateCwIcon } from "lucide-react"

import { Bubble, BubbleContent } from "@/components/ui/bubble"
import { Button } from "@/components/ui/button"
import { CardDescription, CardTitle } from "@/components/ui/card"
import { CodeBlock, CodeBlockContent } from "@/components/ui/code-block"
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupTextarea } from "@/components/ui/input-group"
import { Message, MessageContent } from "@/components/ui/message"
import { MessageScroller, MessageScrollerContent, MessageScrollerItem, MessageScrollerProvider, MessageScrollerViewport } from "@/components/ui/message-scroller"
import { Trace, TraceIcon, TraceLine, TraceTitle } from "@/components/ui/trace"

// Local fixtures. Replies are untrusted model output: rendered as text, never as HTML.
const turns = [
  { id: "turn-1", prompt: "Add a dark mode toggle to the settings page.", read: "Read settings-page.tsx", reply: "next-themes is already set up, so I added a ModeToggle.", code: "<ModeToggle />" },
  { id: "turn-2", prompt: "Put it next to the language select.", read: "Read settings-form.tsx", reply: "Done: the toggle now sits beside the language select.", code: null },
]

export default function ChatBasic() {
  return (
    <div className="flex h-[32rem] w-full max-w-md flex-col gap-4 bg-background">
      <div className="flex items-start gap-2">
        <div className="flex flex-1 flex-col gap-1">
          <CardTitle>New Thread</CardTitle>
          <CardDescription>Ask the agent to change your code.</CardDescription>
        </div>
        <Button variant="outline" size="icon" aria-label="Start over">
          <RotateCwIcon />
        </Button>
      </div>
      <MessageScrollerProvider>
        <MessageScroller>
          <MessageScrollerViewport>
            <MessageScrollerContent className="gap-4">
              {turns.map((t) => [
                <MessageScrollerItem key={`${t.id}-user`} messageId={`${t.id}-user`} scrollAnchor>
                  <Message align="end">
                    <MessageContent>
                      <Bubble variant="muted">
                        <BubbleContent>{t.prompt}</BubbleContent>
                      </Bubble>
                    </MessageContent>
                  </Message>
                </MessageScrollerItem>,
                <MessageScrollerItem key={`${t.id}-assistant`} messageId={`${t.id}-assistant`}>
                  <Message>
                    <MessageContent>
                      <Trace>
                        <TraceLine>
                          <TraceIcon>
                            <FileSearchIcon />
                          </TraceIcon>
                          <TraceTitle>{t.read}</TraceTitle>
                        </TraceLine>
                      </Trace>
                      <p>{t.reply}</p>
                      {t.code && (
                        <CodeBlock size="sm">
                          <CodeBlockContent>{t.code}</CodeBlockContent>
                        </CodeBlock>
                      )}
                    </MessageContent>
                  </Message>
                </MessageScrollerItem>,
              ])}
            </MessageScrollerContent>
          </MessageScrollerViewport>
        </MessageScroller>
      </MessageScrollerProvider>
      <InputGroup>
        <InputGroupTextarea aria-label="Prompt" placeholder="Ask the agent..." />
        <InputGroupAddon align="block-end">
          <InputGroupButton variant="outline" size="icon-sm" aria-label="Add context">
            <PlusIcon />
          </InputGroupButton>
          <InputGroupButton variant="default" size="icon-sm" aria-label="Send" className="ml-auto" disabled>
            <ArrowUpIcon />
          </InputGroupButton>
        </InputGroupAddon>
      </InputGroup>
    </div>
  )
}
