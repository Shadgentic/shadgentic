import { AspectRatio } from "@/components/ui/aspect-ratio"

export default function AspectRatioSquare() {
  return (
    <div className="w-40">
      <AspectRatio ratio={1} className="rounded-lg bg-muted" />
    </div>
  )
}
