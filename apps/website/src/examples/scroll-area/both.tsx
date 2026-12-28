import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area"

export default function ScrollAreaBoth() {
  return (
    <ScrollArea className="h-48 w-72 rounded-lg border">
      <div className="w-[36rem] p-3 text-sm">
        {Array.from({ length: 30 }, (_, i) => (
          <p key={i} className="whitespace-nowrap">Line {i + 1}: a long row of text that overflows the area horizontally.</p>
        ))}
      </div>
      <ScrollBar orientation="horizontal" />
    </ScrollArea>
  )
}
