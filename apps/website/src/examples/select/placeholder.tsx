import { Field, FieldLabel } from "@/components/ui/field"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"

const timezones = [
  { value: "utc", label: "UTC" },
  { value: "cet", label: "Central European Time" },
  { value: "pst", label: "Pacific Time" },
]

export default function SelectPlaceholder() {
  return (
    <Field className="w-64">
      <FieldLabel htmlFor="timezone">Time zone</FieldLabel>
      <Select items={timezones} name="timezone">
        <SelectTrigger id="timezone" className="w-full">
          <SelectValue placeholder="Select a time zone" />
        </SelectTrigger>
        <SelectContent>
          {timezones.map((t) => (
            <SelectItem key={t.value} value={t.value}>
              {t.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </Field>
  )
}
