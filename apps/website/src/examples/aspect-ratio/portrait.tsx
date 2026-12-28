import { AspectRatio } from "@/components/ui/aspect-ratio"

export default function AspectRatioPortrait() {
  return (
    <div className="w-32">
      <AspectRatio ratio={2 / 3} className="rounded-lg bg-muted" />
    </div>
  )
}
