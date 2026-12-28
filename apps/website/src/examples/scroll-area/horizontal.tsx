import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area"

export default function ScrollAreaHorizontal() {
  return (
    <ScrollArea className="w-80 rounded-lg border">
      <div className="flex w-max gap-3 p-3">
        {Array.from({ length: 12 }, (_, i) => (
          <div key={i} className="flex size-24 shrink-0 items-center justify-center rounded-md bg-muted text-sm">
            Card {i + 1}
          </div>
        ))}
      </div>
      <ScrollBar orientation="horizontal" />
    </ScrollArea>
  )
}
