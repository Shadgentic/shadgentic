import { FileTextIcon } from "lucide-react"

import { Attachment, AttachmentContent, AttachmentDescription, AttachmentMedia, AttachmentTitle } from "@/components/ui/attachment"

export default function AttachmentSizes() {
  return (
    <div className="flex w-full max-w-sm flex-col gap-2">
      {(["default", "sm", "xs"] as const).map((size) => (
        <Attachment key={size} size={size}>
          <AttachmentMedia>
            <FileTextIcon />
          </AttachmentMedia>
          <AttachmentContent>
            <AttachmentTitle>notes-{size}.md</AttachmentTitle>
            <AttachmentDescription>Markdown · 4 KB</AttachmentDescription>
          </AttachmentContent>
        </Attachment>
      ))}
    </div>
  )
}
