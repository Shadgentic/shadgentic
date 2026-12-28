import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"

const sorts = [
  { value: "newest", label: "Newest" },
  { value: "oldest", label: "Oldest" },
  { value: "name", label: "Name" },
]

export default function SelectSmall() {
  return (
    <Select items={sorts} defaultValue="newest">
      <SelectTrigger size="sm" aria-label="Sort by">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {sorts.map((s) => (
          <SelectItem key={s.value} value={s.value}>
            {s.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
