// Attachment preview adapter: the installed Attachment for each state the contract lists, and a
// composition with media, content and an action. The state is presentation only: uploading and
// processing are the application's.

import { FileTextIcon, XIcon } from "lucide-react"

import type { PreviewAdapter } from "@/components/docs/previews"
import { Attachment, AttachmentAction, AttachmentActions, AttachmentContent, AttachmentDescription, AttachmentMedia, AttachmentTitle } from "@/components/ui/attachment"

export const attachmentPreview: PreviewAdapter = {
  component: "attachment",
  matrix: {
    rows: "prop.state",
    render: (v) => (
      <Attachment state={v["prop.state"] as never} className="w-64">
        <AttachmentMedia>
          <FileTextIcon />
        </AttachmentMedia>
        <AttachmentContent>
          <AttachmentTitle>report.pdf</AttachmentTitle>
          <AttachmentDescription>{v["prop.state"]}</AttachmentDescription>
        </AttachmentContent>
      </Attachment>
    ),
  },
  anatomy: {
    parts: ["part.root", "part.media", "part.icon", "part.content", "part.title", "part.description", "part.actions", "part.action"],
    render: () => (
      <Attachment className="w-72">
        <AttachmentMedia>
          <FileTextIcon />
        </AttachmentMedia>
        <AttachmentContent>
          <AttachmentTitle>report-2025.pdf</AttachmentTitle>
          <AttachmentDescription>PDF · 2.4 MB</AttachmentDescription>
        </AttachmentContent>
        <AttachmentActions>
          <AttachmentAction aria-label="Remove report-2025.pdf">
            <XIcon />
          </AttachmentAction>
        </AttachmentActions>
      </Attachment>
    ),
  },
}
