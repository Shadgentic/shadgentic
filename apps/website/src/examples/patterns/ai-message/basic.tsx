import type * as React from "react"
import { CopyIcon, PencilIcon, RefreshCcwIcon, ThumbsDownIcon, ThumbsUpIcon } from "lucide-react"

import { Bubble, BubbleContent } from "@/components/ui/bubble"
import { Button } from "@/components/ui/button"
import { CodeBlock, CodeBlockContent } from "@/components/ui/code-block"
import { Message, MessageContent, MessageFooter } from "@/components/ui/message"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"

// The reply is untrusted model output: rendered as text, never as HTML.
const prompt = "How do I add a settings dialog? It should open from the gear icon in the header."
const reply = ["Install Dialog, then open it from the gear button in site-header.tsx.", "Wrap the button in a DialogTrigger and put the settings form in DialogContent. Focus moves into the dialog when it opens."]

function Action({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <Tooltip>
      <TooltipTrigger render={<Button variant="ghost" size="icon-sm" aria-label={label} />}>{children}</TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  )
}

export default function MessageBasic() {
  return (
    <div className="flex w-full max-w-md flex-col gap-8">
      <Message align="end">
        <MessageContent>
          <Bubble variant="muted">
            <BubbleContent>{prompt}</BubbleContent>
          </Bubble>
          <MessageFooter>
            <Action label="Copy">
              <CopyIcon />
            </Action>
            <Action label="Edit">
              <PencilIcon />
            </Action>
          </MessageFooter>
        </MessageContent>
      </Message>
      <Message>
        <MessageContent>
          <p>{reply[0]}</p>
          <CodeBlock size="sm">
            <CodeBlockContent>npx shadcn@latest add dialog</CodeBlockContent>
          </CodeBlock>
          <p>{reply[1]}</p>
          <MessageFooter>
            <Action label="Copy">
              <CopyIcon />
            </Action>
            <Action label="Good response">
              <ThumbsUpIcon />
            </Action>
            <Action label="Bad response">
              <ThumbsDownIcon />
            </Action>
            <Action label="Retry">
              <RefreshCcwIcon />
            </Action>
          </MessageFooter>
        </MessageContent>
      </Message>
    </div>
  )
}
