import Image from "next/image"

import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"

export default function CardWithImage() {
  return (
    <Card className="w-80">
      <Image src="/window.svg" alt="" width={320} height={180} className="aspect-video w-full bg-muted object-contain p-8" />
      <CardHeader>
        <CardTitle>Release notes</CardTitle>
        <CardDescription>What changed in this version.</CardDescription>
      </CardHeader>
    </Card>
  )
}
