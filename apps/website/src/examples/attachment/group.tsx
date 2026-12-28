import { FileTextIcon, ImageIcon, SheetIcon } from "lucide-react"

import { Attachment, AttachmentContent, AttachmentDescription, AttachmentGroup, AttachmentMedia, AttachmentTitle } from "@/components/ui/attachment"

export default function AttachmentGroupExample() {
  return (
    <AttachmentGroup className="w-full max-w-sm">
      {[
        { Icon: FileTextIcon, name: "brief.pdf", meta: "PDF · 320 KB" },
        { Icon: SheetIcon, name: "budget.xlsx", meta: "Sheet · 88 KB" },
        { Icon: ImageIcon, name: "mockup.png", meta: "PNG · 1.1 MB" },
      ].map(({ Icon, name, meta }) => (
        <Attachment key={name}>
          <AttachmentMedia>
            <Icon />
          </AttachmentMedia>
          <AttachmentContent>
            <AttachmentTitle>{name}</AttachmentTitle>
            <AttachmentDescription>{meta}</AttachmentDescription>
          </AttachmentContent>
        </Attachment>
      ))}
    </AttachmentGroup>
  )
}
