// Authored guidance for Attachment. Explanations and recommendations only: specification facts come
// from the contract through the documentation dataset and are never restated here.

export default function AttachmentGuidance() {
  return (
    <div className="flex flex-col gap-3 text-muted-foreground">
      <p>Use Attachment to show a file the user attached or received: an icon or thumbnail, the file name and a short description such as its type and size. The component only presents the state you give it; uploading, previews, downloads and removal stay in your application.</p>
      <p>Say the state in text as well, for example “Upload failed”, because the border, color and shimmer are not enough on their own. Name every icon-only action after the file it affects, such as “Remove report.pdf”, and give the trigger a name when the attachment opens a preview.</p>
    </div>
  )
}
