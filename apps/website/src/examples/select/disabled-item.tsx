import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"

const plans = [
  { value: "free", label: "Free" },
  { value: "pro", label: "Pro" },
  { value: "enterprise", label: "Enterprise (contact sales)" },
]

export default function SelectDisabledItem() {
  return (
    <Select items={plans} defaultValue="free">
      <SelectTrigger aria-label="Plan">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {plans.map((p) => (
          <SelectItem key={p.value} value={p.value} disabled={p.value === "enterprise"}>
            {p.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
