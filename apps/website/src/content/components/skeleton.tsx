// Authored guidance for Skeleton. Explanations and recommendations only: specification facts
// come from the contract through the documentation dataset and are never restated here.

export default function SkeletonGuidance() {
  return (
    <div className="flex flex-col gap-3 text-muted-foreground">
      <p>Size and arrange skeletons like the content they stand in for, so the layout does not shift when it loads.</p>
      <p>Mark the loading region (for example with aria-busy) rather than the skeletons, and prefer a static placeholder when users ask for reduced motion.</p>
    </div>
  )
}
