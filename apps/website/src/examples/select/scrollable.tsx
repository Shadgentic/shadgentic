import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"

const hours = Array.from({ length: 24 }, (_, h) => {
  const value = `${String(h).padStart(2, "0")}:00`
  return { value, label: value }
})

export default function SelectScrollable() {
  return (
    <Select items={hours} defaultValue="09:00">
      <SelectTrigger aria-label="Start time">
        <SelectValue />
      </SelectTrigger>
      {/* A list taller than the available height scrolls; the scroll buttons mount while it can scroll. */}
      <SelectContent className="max-h-56">
        {hours.map((h) => (
          <SelectItem key={h.value} value={h.value}>
            {h.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
