import { ArrowUpIcon, FileTextIcon, ImageIcon, PaperclipIcon, XIcon } from "lucide-react"

import { Attachment, AttachmentAction, AttachmentActions, AttachmentContent, AttachmentMedia, AttachmentTitle } from "@/components/ui/attachment"
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupTextarea } from "@/components/ui/input-group"

// Local fixtures: attached files are untrusted input; only their names are shown, as text.
const files = [
  { Icon: FileTextIcon, name: "report-2025.pdf" },
  { Icon: ImageIcon, name: "screenshot.png" },
]

export default function PromptInputBasic() {
  return (
    <InputGroup className="w-full max-w-md">
      <InputGroupAddon align="block-start" className="flex-wrap">
        {files.map(({ Icon, name }) => (
          <Attachment key={name} size="sm">
            <AttachmentMedia>
              <Icon />
            </AttachmentMedia>
            <AttachmentContent>
              <AttachmentTitle>{name}</AttachmentTitle>
            </AttachmentContent>
            <AttachmentActions>
              <AttachmentAction aria-label={`Remove ${name}`}>
                <XIcon />
              </AttachmentAction>
            </AttachmentActions>
          </Attachment>
        ))}
      </InputGroupAddon>
      <InputGroupTextarea aria-label="Prompt" placeholder="Ask the agent to change your code..." />
      <InputGroupAddon align="block-end">
        <InputGroupButton variant="outline" size="icon-sm" aria-label="Attach files">
          <PaperclipIcon />
        </InputGroupButton>
        <InputGroupButton variant="default" size="icon-sm" aria-label="Send" className="ml-auto" disabled>
          <ArrowUpIcon />
        </InputGroupButton>
      </InputGroupAddon>
    </InputGroup>
  )
}
