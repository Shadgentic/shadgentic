// Carousel preview adapter: the installed Carousel (embla-carousel-react) with three slides and the
// previous and next buttons. Slides are consumer content; scrolling is Embla's runtime.

import type { PreviewAdapter } from "@/components/docs/previews"
import { Carousel, CarouselContent, CarouselItem, CarouselNext, CarouselPrevious } from "@/components/ui/carousel"

const slides = (orientation: "horizontal" | "vertical") => (
  <Carousel orientation={orientation} className="mx-14 my-14 w-40">
    <CarouselContent className={orientation === "vertical" ? "h-40" : undefined}>
      {[1, 2, 3].map((n) => (
        <CarouselItem key={n}>
          <div className="flex aspect-square items-center justify-center rounded-lg border text-2xl font-semibold">{n}</div>
        </CarouselItem>
      ))}
    </CarouselContent>
    <CarouselPrevious />
    <CarouselNext />
  </Carousel>
)

export const carouselPreview: PreviewAdapter = {
  component: "carousel",
  matrix: { rows: "prop.orientation", render: (v) => slides(v["prop.orientation"] as "horizontal" | "vertical") },
  anatomy: { parts: ["part.root", "part.viewport", "part.content", "part.item", "part.previous", "part.next"], render: () => slides("horizontal") },
}
