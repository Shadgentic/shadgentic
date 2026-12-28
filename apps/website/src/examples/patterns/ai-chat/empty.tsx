import { ArrowUpIcon, MessageCircleDashedIcon, PlusIcon, RotateCwIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { CardDescription, CardTitle } from "@/components/ui/card"
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupTextarea } from "@/components/ui/input-group"

export default function ChatEmpty() {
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
      <Empty className="flex-1">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <MessageCircleDashedIcon aria-hidden />
          </EmptyMedia>
          <EmptyTitle>What should we build?</EmptyTitle>
          <EmptyDescription>The agent can read your code, run commands and make changes. Press send to start.</EmptyDescription>
        </EmptyHeader>
      </Empty>
      <InputGroup>
        <InputGroupTextarea aria-label="Prompt" defaultValue="Add a dark mode toggle to the settings page." />
        <InputGroupAddon align="block-end">
          <InputGroupButton variant="outline" size="icon-sm" aria-label="Add context">
            <PlusIcon />
          </InputGroupButton>
          <InputGroupButton variant="default" size="icon-sm" aria-label="Send" className="ml-auto">
            <ArrowUpIcon />
          </InputGroupButton>
        </InputGroupAddon>
      </InputGroup>
    </div>
  )
}
