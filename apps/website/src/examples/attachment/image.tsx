import { Attachment, AttachmentContent, AttachmentDescription, AttachmentMedia, AttachmentTitle } from "@/components/ui/attachment"

// A self-contained sample image (an SVG data URI): previews of real files are the application's.
const SAMPLE = "data:image/svg+xml;utf8," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><rect width="40" height="40" fill="gray" opacity=".5"/><circle cx="14" cy="14" r="5" fill="white"/><path d="M0 34 14 22l10 8 6-5 10 9v6H0z" fill="gray"/></svg>')

export default function AttachmentImage() {
  return (
    <div className="flex w-full max-w-sm flex-col gap-2">
      <Attachment className="w-full">
        <AttachmentMedia variant="image">
          {/* A plain img: the media styles target *:[img]. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={SAMPLE} alt="" />
        </AttachmentMedia>
        <AttachmentContent>
          <AttachmentTitle>landscape.png</AttachmentTitle>
          <AttachmentDescription>PNG · 1.2 MB</AttachmentDescription>
        </AttachmentContent>
      </Attachment>
      <Attachment state="uploading" className="w-full">
        <AttachmentMedia variant="image">
          {/* A plain img: the media styles target *:[img]. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={SAMPLE} alt="" />
        </AttachmentMedia>
        <AttachmentContent>
          <AttachmentTitle>landscape-2.png</AttachmentTitle>
          <AttachmentDescription>Uploading · 30%</AttachmentDescription>
        </AttachmentContent>
      </Attachment>
    </div>
  )
}
