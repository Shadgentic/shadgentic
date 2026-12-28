"use client"

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"

export interface ChoiceOption {
  value: string
  label: string
  disabled?: boolean
}

/** A labelled select built on the house Select. */
export function Choice({ label, value, options, onChange }: { label: string; value: string; options: ChoiceOption[]; onChange: (v: string) => void }) {
  return (
    <label className="flex min-w-0 flex-col gap-1 text-xs font-medium text-muted-foreground">
      {label}
      <Select value={value} onValueChange={(v) => onChange(String(v))} items={options.map((o) => ({ value: o.value, label: o.label }))}>
        <SelectTrigger className="w-full min-w-40">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map((o) => (
            <SelectItem key={o.value} value={o.value} disabled={o.disabled}>
              {o.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </label>
  )
}
