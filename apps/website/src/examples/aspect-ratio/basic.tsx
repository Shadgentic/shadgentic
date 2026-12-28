import Image from "next/image"

import { AspectRatio } from "@/components/ui/aspect-ratio"

export default function AspectRatioBasic() {
  return (
    <div className="w-72">
      <AspectRatio ratio={16 / 9} className="overflow-hidden rounded-lg bg-muted">
        <Image src="/window.svg" alt="" fill className="object-contain p-8" />
      </AspectRatio>
    </div>
  )
}
