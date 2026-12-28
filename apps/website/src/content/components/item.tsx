// Authored guidance for Item. Explanations and recommendations only: specification facts
// come from the contract through the documentation dataset and are never restated here.

export default function ItemGuidance() {
  return (
    <div className="flex flex-col gap-3 text-muted-foreground">
      <p>Use Item for one entry in a list: media, a title, a description and actions. An Item is not interactive; to make the whole item a link, render it as an anchor.</p>
      <p>ItemGroup is a list. Give each item the listitem role, or use a native list, so the list semantics are complete.</p>
    </div>
  )
}
