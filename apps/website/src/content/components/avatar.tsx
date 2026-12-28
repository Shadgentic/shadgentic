// Authored guidance for Avatar. Explanations and recommendations only: specification facts
// come from the contract through the documentation dataset and are never restated here.

export default function AvatarGuidance() {
  return (
    <div className="flex flex-col gap-3 text-muted-foreground">
      <p>Use Avatar to represent a person or entity. Always provide a fallback: it shows while the image loads and when it fails.</p>
      <p>Give an informative image a text alternative; use an empty alt when a visible name sits next to it. A status badge needs its status in text as well.</p>
    </div>
  )
}
