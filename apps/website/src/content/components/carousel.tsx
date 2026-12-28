// Authored guidance for Carousel. Explanations and recommendations only: specification facts come from
// the contract through the documentation dataset and are never restated here.

export default function CarouselGuidance() {
  return (
    <div className="flex flex-col gap-3 text-muted-foreground">
      <p>Use Carousel for a short set of related items people browse in order, such as images or featured cards. Content that everyone must see belongs in the page, not on a later slide.</p>
      <p>Label the carousel region, keep the previous and next buttons, and avoid moving slides automatically; if you add an autoplay plugin, give people a way to pause it.</p>
      <p>Slide width and spacing are classes on the items and the content: set them for your layout.</p>
    </div>
  )
}
